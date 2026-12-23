import zlib from "node:zlib";
import { PDFParse } from "pdf-parse";
import { SYSTEM_CONFIG } from "../../../config/constants";
import { InvalidPdfError } from "./ingestion.types";

const PDF_MAGIC_PREFIX = Buffer.from("%PDF-");

/**
 * Pure-Buffer fallback extractor for simple uncompressed or FlateDecode
 * PDF text operators (`BT ... ET` / `(...) Tj`) when `pdf-parse` fails (§C5).
 */
export function extractTextFallbackFromPdfBuffer(buffer: Buffer): string {
  const rawLatin = buffer.toString("latin1");
  const chunks: string[] = [];

  // Try inflating any FlateDecode streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    let decoded = match[1];
    try {
      decoded = zlib.inflateSync(streamBytes).toString("latin1");
    } catch {
      // Stream was uncompressed or uses another filter; inspect rawLatin slice
    }
    const textMatches = decoded.match(/\(([^()]*)\)\s*Tj/g) ?? [];
    for (const tm of textMatches) {
      const inner = /\(([^()]*)\)/.exec(tm)?.[1];
      if (inner) chunks.push(inner);
    }
  }

  // Also scan direct BT..ET blocks outside streams
  if (chunks.length === 0) {
    const directMatches = rawLatin.match(/\(([^()]*)\)\s*Tj/g) ?? [];
    for (const tm of directMatches) {
      const inner = /\(([^()]*)\)/.exec(tm)?.[1];
      if (inner) chunks.push(inner);
    }
  }

  return chunks
    .join(" ")
    .replace(/\\([()\\])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Validates `%PDF-` magic bytes and `<= PDF_MAX_SIZE_BYTES` (5MB), then
 * extracts text in memory using `pdf-parse` v2 with pure-Buffer fallback (§C5).
 */
export async function extractPdfTextFromBuffer(
  buffer: Buffer
): Promise<string> {
  if (!buffer || buffer.length === 0) {
    throw new InvalidPdfError("Uploaded file is empty.");
  }
  if (buffer.length > SYSTEM_CONFIG.PDF_MAX_SIZE_BYTES) {
    throw new InvalidPdfError("PDF exceeds the 5MB size limit.");
  }
  if (!buffer.subarray(0, PDF_MAGIC_PREFIX.length).equals(PDF_MAGIC_PREFIX)) {
    throw new InvalidPdfError("Invalid file signature. Expected a %PDF- file.");
  }

  let extracted = "";
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: buffer });
    const parsed = await parser.getText();
    extracted = (parsed.text ?? "").trim();
  } catch {
    extracted = extractTextFallbackFromPdfBuffer(buffer);
  } finally {
    if (parser) {
      await parser.destroy().catch(() => undefined);
    }
  }

  if (!extracted) {
    extracted = extractTextFallbackFromPdfBuffer(buffer);
  }

  if (!extracted) {
    throw new InvalidPdfError(
      "Could not extract readable text from this PDF. Please upload a text-based PDF."
    );
  }

  return extracted;
}

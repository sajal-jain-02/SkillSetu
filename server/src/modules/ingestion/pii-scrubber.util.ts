const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_REGEX = /(?:https?:\/\/|www\.)\S+/gi;
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{10}\b)/g;
const ADDRESS_LINE_REGEX =
  /\b(?:\d{1,5}\s+[A-Za-z0-9.\s]{2,30}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Sector|Phase|Block|Nagar|Colony)|PIN\s*:?\s*\d{6}|\b\d{5}(?:-\d{4})?\b)\b/gi;

function looksLikeSectionHeading(line: string): boolean {
  const lower = line.toLowerCase();
  return /^(skills|experience|work experience|education|projects|summary|profile|certifications|technical skills)\b/.test(
    lower
  );
}

/**
 * Best-effort PII scrubber (`§C5`, Invariant 5):
 * Strips emails, phone numbers, URLs, street/PIN addresses, and likely
 * top-of-resume header name/contact lines before sending text to AI.
 * Never logs any resume text.
 */
export function scrubResumePii(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");

  const scrubbedLines = lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return "";

    // Strip likely top-2 header name/contact lines if not a section heading
    if (
      index < 2 &&
      trimmed.length <= 120 &&
      !looksLikeSectionHeading(trimmed) &&
      (trimmed.split(/\s+/).length <= 5 ||
        EMAIL_REGEX.test(trimmed) ||
        PHONE_REGEX.test(trimmed) ||
        URL_REGEX.test(trimmed))
    ) {
      EMAIL_REGEX.lastIndex = 0;
      PHONE_REGEX.lastIndex = 0;
      URL_REGEX.lastIndex = 0;
      return "[REDACTED_HEADER]";
    }

    EMAIL_REGEX.lastIndex = 0;
    PHONE_REGEX.lastIndex = 0;
    URL_REGEX.lastIndex = 0;

    return trimmed
      .replace(EMAIL_REGEX, "[REDACTED_EMAIL]")
      .replace(URL_REGEX, "[REDACTED_URL]")
      .replace(PHONE_REGEX, "[REDACTED_PHONE]")
      .replace(ADDRESS_LINE_REGEX, "[REDACTED_ADDRESS]");
  });

  return scrubbedLines
    .filter((line) => line.length > 0)
    .join("\n")
    .trim();
}

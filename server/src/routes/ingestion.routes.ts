import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { SYSTEM_CONFIG } from "../../config/constants";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { createAuthRateLimiter } from "../middleware/rate-limit.middleware";
import { IngestionError } from "../modules/ingestion/ingestion.types";
import { analyzeResumeBuffer } from "../modules/ingestion/resume-analyzer.service";

export const ingestionRouter = Router();

const resumeLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: SYSTEM_CONFIG.PDF_MAX_SIZE_BYTES,
    files: 1,
  },
});

function handleUploadMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  upload.single("resume")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(400).json({ error: "PDF exceeds the 5MB size limit." });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

ingestionRouter.post(
  "/resume/analyze",
  requireAuth,
  resumeLimiter,
  handleUploadMiddleware,
  async (req, res, next) => {
    if (!req.file?.buffer) {
      res.status(400).json({ error: "Resume PDF file is required." });
      return;
    }

    const pdfBuffer = req.file.buffer;
    try {
      const analysis = await analyzeResumeBuffer({
        store: prisma,
        pdfBuffer,
      });
      res.status(200).json({ analysis });
    } catch (err) {
      if (err instanceof IngestionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    } finally {
      // Zero and discard uploaded buffer immediately (§C5)
      req.file.buffer.fill(0);
      req.file.buffer = Buffer.alloc(0);
    }
  }
);

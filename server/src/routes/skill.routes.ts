import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { getCachedSkillsCatalog } from "../modules/quiz/assessment.service";

export const skillsRouter = Router();

skillsRouter.get("/", requireAuth, async (_req, res, next) => {
  try {
    const skills = await getCachedSkillsCatalog(prisma);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.status(200).json({ skills });
  } catch (err) {
    next(err);
  }
});

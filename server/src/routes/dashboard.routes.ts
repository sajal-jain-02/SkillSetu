import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { getDashboardSummary } from "../modules/dashboard/dashboard.service";

export const dashboardRouter = Router();

dashboardRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const summary = await getDashboardSummary(prisma, req.user!.id);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
});

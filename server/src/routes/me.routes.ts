import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { listUserReports } from "../modules/moderation/report.service";

export const meRouter = Router();

meRouter.get("/", requireAuth, (req, res) => {
  const user = req.user!;
  res.status(200).json({
    user: {
      id: user.id,
      authId: user.authId,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
  });
});

meRouter.get("/reports", requireAuth, async (req, res, next) => {
  try {
    const reports = await listUserReports(prisma, req.user!.id);
    res.status(200).json({ reports });
  } catch (err) {
    next(err);
  }
});

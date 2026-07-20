import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

// GET /api/goals/:year — the goal for a given year, plus a computed pace
// status (ahead/behind/on-pace, expressed in days) so the frontend doesn't
// need to duplicate this math.
router.get("/:year", async (req, res) => {
  const year = Number(req.params.year);
  if (!Number.isInteger(year)) return res.status(400).json({ error: "Invalid year" });

  const goal = await prisma.readingGoal.findUnique({
    where: { userId_year: { userId: req.userId, year } },
  });

  const booksCompleted = await prisma.userBook.count({
    where: {
      userId: req.userId,
      status: "READ",
      finishedAt: { gte: new Date(`${year}-01-01`), lt: new Date(`${year + 1}-01-01`) },
    },
  });

  if (!goal) {
    return res.json({ goal: null, booksCompleted, pace: null });
  }

  res.json({ goal, booksCompleted, pace: computePace(goal.targetBooks, booksCompleted, year) });
});

// PUT /api/goals/:year — create or update the target for a year (upsert).
router.put("/:year", async (req, res) => {
  const year = Number(req.params.year);
  const { targetBooks } = req.body;

  if (!Number.isInteger(year)) return res.status(400).json({ error: "Invalid year" });
  if (!Number.isInteger(targetBooks) || targetBooks < 1) {
    return res.status(400).json({ error: "targetBooks must be a positive integer" });
  }

  const goal = await prisma.readingGoal.upsert({
    where: { userId_year: { userId: req.userId, year } },
    update: { targetBooks },
    create: { userId: req.userId, year, targetBooks },
  });

  res.json({ goal });
});

// Computes how many days ahead/behind pace the reader is, given a linear
// "target books evenly spread across the year" model. Positive = ahead.
function computePace(targetBooks, booksCompleted, year) {
  const startOfYear = new Date(`${year}-01-01T00:00:00Z`);
  const startOfNextYear = new Date(`${year + 1}-01-01T00:00:00Z`);
  const now = new Date();
  const daysInYear = Math.round((startOfNextYear - startOfYear) / 86400000);

  const clampedNow = now < startOfYear ? startOfYear : now > startOfNextYear ? startOfNextYear : now;
  const dayOfYear = Math.max(1, Math.round((clampedNow - startOfYear) / 86400000));

  const idealBooksToDate = targetBooks * (dayOfYear / daysInYear);
  const daysPerBook = daysInYear / targetBooks;
  const daysAheadBehind = Math.round((booksCompleted - idealBooksToDate) * daysPerBook);

  return {
    idealBooksToDate: Math.round(idealBooksToDate * 10) / 10,
    daysAheadBehind,
    status: daysAheadBehind > 1 ? "ahead" : daysAheadBehind < -1 ? "behind" : "on-pace",
  };
}

export default router;

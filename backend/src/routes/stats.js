import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

function yearRange(year) {
  return {
    gte: new Date(`${year}-01-01T00:00:00Z`),
    lt: new Date(`${year + 1}-01-01T00:00:00Z`),
  };
}

function monthRange(year, month) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { gte: start, lt: end };
}

// GET /api/stats/summary?year=2026&month=7 (month is optional)
// The stat cards: books read, avg rating, genre/rating breakdowns,
// fastest read, longest book, most-read author, and a short list of top
// books (for the Wrapped card, which shows real covers/titles).
router.get("/summary", async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = req.query.month ? Number(req.query.month) : null; // 1-12
  const finishedRange = month ? monthRange(year, month) : yearRange(year);

  const readBooks = await prisma.userBook.findMany({
    where: { userId: req.userId, status: "READ", finishedAt: finishedRange },
    include: { book: true },
  });

  const totalPagesRead = await prisma.readingLog.aggregate({
    where: { userId: req.userId, date: finishedRange },
    _sum: { pagesRead: true },
  });

  const genreCounts = {};
  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const authorCounts = {};
  let fastestRead = null;
  let longestBook = null;

  for (const ub of readBooks) {
    const genre = ub.book.genre ?? "Uncategorized";
    genreCounts[genre] = (genreCounts[genre] ?? 0) + 1;

    if (ub.rating)
      ratingDistribution[ub.rating] = (ratingDistribution[ub.rating] ?? 0) + 1;

    authorCounts[ub.book.author] = (authorCounts[ub.book.author] ?? 0) + 1;

    if (ub.startedAt && ub.finishedAt) {
      const days = Math.max(
        1,
        Math.round((ub.finishedAt - ub.startedAt) / 86400000),
      );
      if (!fastestRead || days < fastestRead.days) {
        fastestRead = { title: ub.book.title, author: ub.book.author, days };
      }
    }

    if (
      ub.book.pageCount &&
      (!longestBook || ub.book.pageCount > longestBook.pageCount)
    ) {
      longestBook = {
        title: ub.book.title,
        author: ub.book.author,
        pageCount: ub.book.pageCount,
      };
    }
  }

  const ratings = readBooks
    .filter((ub) => ub.rating != null)
    .map((ub) => ub.rating);
  const avgRating = ratings.length
    ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) /
      10
    : null;

  const mostReadAuthor = Object.entries(authorCounts).sort(
    (a, b) => b[1] - a[1],
  )[0];

  // Top 3 books this period, by rating then most-recently-finished — used
  // by the Wrapped card to show real titles/covers instead of just numbers.
  const topBooks = [...readBooks]
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) || b.finishedAt - a.finishedAt,
    )
    .slice(0, 3)
    .map((ub) => ({
      title: ub.book.title,
      author: ub.book.author,
      isbn: ub.book.isbn,
      coverUrl: ub.book.coverUrl,
      rating: ub.rating,
    }));

  res.json({
    year,
    month,
    booksRead: readBooks.length,
    totalPagesRead: totalPagesRead._sum.pagesRead ?? 0,
    avgRating,
    genreCounts,
    ratingDistribution,
    fastestRead,
    longestBook,
    mostReadAuthor: mostReadAuthor
      ? { author: mostReadAuthor[0], count: mostReadAuthor[1] }
      : null,
    topBooks,
  });
});

// GET /api/stats/heatmap?year=2026
// Sparse list of {date, pagesRead} — one entry per day that has activity.
// The frontend fills in the empty grid cells itself (this keeps the
// payload small instead of sending 365 mostly-zero rows).
router.get("/heatmap", async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();

  const logs = await prisma.readingLog.groupBy({
    by: ["date"],
    where: { userId: req.userId, date: yearRange(year) },
    _sum: { pagesRead: true },
    orderBy: { date: "asc" },
  });

  res.json({
    year,
    days: logs.map((l) => ({
      date: l.date.toISOString().slice(0, 10),
      pagesRead: l._sum.pagesRead ?? 0,
    })),
  });
});

// GET /api/stats/pace?year=2026
// Monthly cumulative books-completed vs. an even "ideal" pace line,
// for the pace-vs-goal chart.
router.get("/pace", async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();

  const goal = await prisma.readingGoal.findUnique({
    where: { userId_year: { userId: req.userId, year } },
  });

  const readBooks = await prisma.userBook.findMany({
    where: { userId: req.userId, status: "READ", finishedAt: yearRange(year) },
    select: { finishedAt: true },
  });

  const targetBooks = goal?.targetBooks ?? 0;
  const months = [];
  let cumulative = 0;

  for (let m = 0; m < 12; m++) {
    const endOfMonth = new Date(Date.UTC(year, m + 1, 1));
    cumulative += readBooks.filter(
      (b) =>
        b.finishedAt >= new Date(Date.UTC(year, m, 1)) &&
        b.finishedAt < endOfMonth,
    ).length;

    months.push({
      month: m + 1,
      cumulativeCompleted: cumulative,
      idealCumulative: Math.round(((targetBooks * (m + 1)) / 12) * 10) / 10,
    });
  }

  res.json({ year, targetBooks, months });
});

// GET /api/stats/streak
// Current consecutive-day reading streak. Counts from today backward if
// today already has activity; otherwise from yesterday backward (so the
// streak doesn't appear "broken" just because today isn't over yet).
router.get("/streak", async (req, res) => {
  const logs = await prisma.readingLog.findMany({
    where: { userId: req.userId, pagesRead: { gt: 0 } },
    select: { date: true },
    distinct: ["date"],
  });

  const activeDates = new Set(
    logs.map((l) => l.date.toISOString().slice(0, 10)),
  );

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  let cursor = new Date(today);
  if (!activeDates.has(toDateKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1); // fall back to yesterday
  }

  let streak = 0;
  while (activeDates.has(toDateKey(cursor))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  res.json({ currentStreak: streak });
});

function toDateKey(date) {
  return date.toISOString().slice(0, 10);
}

export default router;

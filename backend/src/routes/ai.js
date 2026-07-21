import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { generateJson, generateText } from "../lib/gemini.js";

const router = Router();
router.use(requireAuth);

// GET /api/ai/recommendations
// "Because you read X" — 3 recommendations based on the user's
// highest-rated finished books, excluding anything already in their library.
router.get("/recommendations", async (req, res) => {
  const readBooks = await prisma.userBook.findMany({
    where: { userId: req.userId, status: "READ" },
    include: { book: true },
    orderBy: [{ rating: "desc" }, { finishedAt: "desc" }],
    take: 5,
  });

  if (readBooks.length === 0) {
    return res.json({
      recommendations: [],
      message:
        "Finish and rate a few books to get personalized recommendations.",
    });
  }

  const allLibraryBooks = await prisma.userBook.findMany({
    where: { userId: req.userId },
    include: { book: { select: { title: true, author: true } } },
  });
  const excludeList = allLibraryBooks.map(
    (ub) => `${ub.book.title} by ${ub.book.author}`,
  );

  const favoritesDescription = readBooks
    .map(
      (ub) =>
        `- "${ub.book.title}" by ${ub.book.author} (${ub.book.genre ?? "genre unknown"})${ub.rating ? `, rated ${ub.rating}/5` : ""}`,
    )
    .join("\n");

  const prompt = `You are a thoughtful librarian recommending books to a reader based on their taste.

Books they've read and enjoyed:
${favoritesDescription}

Do NOT recommend any of these books they already have in their library:
${excludeList.join(", ")}

Recommend exactly 3 real, published books that this reader would likely enjoy, based on genre, tone, and themes similar to their favorites above. For each, give a one-sentence reason connecting it to their specific taste (reference a book they liked by name in the reason).`;

  const schema = {
    type: "object",
    properties: {
      recommendations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            author: { type: "string" },
            reason: { type: "string" },
          },
          required: ["title", "author", "reason"],
        },
      },
    },
    required: ["recommendations"],
  };

  try {
    const result = await generateJson(prompt, schema);
    res.json(result);
  } catch (err) {
    console.error("Recommendations failed:", err);
    res
      .status(502)
      .json({ error: "Couldn't generate recommendations right now" });
  }
});

// GET /api/ai/insights
// A short "reading personality" reflection built from the user's actual
// stats — not raw notes/text, just aggregated numbers, so nothing
// sensitive gets sent to Gemini.
router.get("/insights", async (req, res) => {
  const userId = req.userId;
  const year = req.query.year
    ? Number(req.query.year)
    : new Date().getFullYear();

  const [readBooks, goal, allUserBooks] = await Promise.all([
    prisma.userBook.findMany({
      where: {
        userId,
        status: "READ",
        finishedAt: { gte: new Date(`${year}-01-01`) },
      },
      include: { book: true },
    }),
    prisma.readingGoal.findUnique({ where: { userId_year: { userId, year } } }),
    prisma.userBook.findMany({ where: { userId }, include: { book: true } }),
  ]);

  if (readBooks.length === 0) {
    return res.json({
      insight:
        "Finish a few books this year and check back here for a personalized reading insight.",
    });
  }

  const genreCounts = {};
  for (const ub of readBooks) {
    const g = ub.book.genre ?? "Uncategorized";
    genreCounts[g] = (genreCounts[g] ?? 0) + 1;
  }

  const ratings = readBooks
    .filter((ub) => ub.rating != null)
    .map((ub) => ub.rating);
  const avgRating = ratings.length
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
    : null;

  const abandoned = allUserBooks.filter(
    (ub) => ub.status === "DID_NOT_FINISH",
  ).length;

  const stats = `
- Books finished this year: ${readBooks.length}${goal ? ` (goal: ${goal.targetBooks})` : ""}
- Genre breakdown: ${Object.entries(genreCounts)
    .map(([g, c]) => `${g}: ${c}`)
    .join(", ")}
- Average rating given: ${avgRating ?? "no ratings yet"}
- Books abandoned (marked did-not-finish): ${abandoned}
`.trim();

  const prompt = `You are a perceptive, warm reading companion. Based ONLY on the stats below (don't invent details not present here), write a short 3-4 sentence "reading personality" reflection for this reader. Be specific and reference the actual numbers/genres given. Avoid generic filler — make it feel personally observed. Do not use the words "journey" or "tapestry".

Reader's stats:
${stats}`;

  try {
    const insight = await generateText(prompt);
    res.json({
      insight,
      stats: {
        booksFinished: readBooks.length,
        genreCounts,
        avgRating,
        abandoned,
      },
    });
  } catch (err) {
    console.error("Insight generation failed:", err);
    res.status(502).json({ error: "Couldn't generate an insight right now" });
  }
});

// GET /api/ai/similar-books?title=...&author=...&genre=...
// "Books like this" — for a single book (typically a search result the
// user hasn't added yet), not tied to their reading history the way
// /recommendations is. Lets Discover suggest similar titles right at the
// point of searching.
router.get("/similar-books", async (req, res) => {
  const { title, author, genre } = req.query;
  if (!title) return res.status(400).json({ error: "title is required" });

  const prompt = `You are a knowledgeable librarian. A reader is looking at this book:

Title: ${title}
Author: ${author || "unknown"}
${genre ? `Genre: ${genre}` : ""}

Recommend exactly 3 other real, published books that are genuinely similar in tone, theme, or style — NOT other books by the same author unless it's a direct sequel. Do not recommend "${title}" itself. For each, give a one-sentence reason connecting it to this specific book.`;

  const schema = {
    type: "object",
    properties: {
      recommendations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            author: { type: "string" },
            reason: { type: "string" },
          },
          required: ["title", "author", "reason"],
        },
      },
    },
    required: ["recommendations"],
  };

  try {
    const result = await generateJson(prompt, schema);
    res.json(result);
  } catch (err) {
    console.error("Similar-books failed:", err);
    res.status(502).json({ error: "Couldn't find similar books right now" });
  }
});

export default router;

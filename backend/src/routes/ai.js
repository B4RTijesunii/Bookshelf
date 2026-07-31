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

  const prompt = `You are a perceptive, warm reading companion writing a short reflection for a reader's year-in-review. You have access to their stats below, but a separate stats card on the same page already displays the raw numbers (book count, genre breakdown, average rating) — so your job is NOT to restate those figures. Instead, interpret what the pattern behind the numbers says about them as a reader: their taste, their commitment, what they gravitate toward, how they engage with books. Write 3-4 sentences of genuine observation, not a numbers recap. Do not repeat specific counts or percentages verbatim. Avoid generic filler — make it feel personally observed. Do not use the words "journey" or "tapestry".

Reader's stats (for your interpretation only, do not quote these numbers back):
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

  const prompt = `You are a widely-read librarian with deep knowledge of fiction and nonfiction across genres. A reader is looking at this book:

Title: ${title}
Author: ${author || "unknown"}
${genre ? `Genre: ${genre}` : ""}

Recommend exactly 3 other real, published books a fan of this specific book would love next. Prioritize books that share its distinctive qualities — tone, pacing, structural devices, central themes, or emotional register — not just the same broad genre category. Avoid the most obvious/overexposed pairings if a more specific match exists. Do not recommend other books by the same author unless it's a direct sequel. Do not recommend "${title}" itself. For each, write one specific sentence explaining the connection — name the actual quality being echoed, not a generic "fans of X will enjoy Y."`;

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

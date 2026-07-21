import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { isValidReadingStatus, STATUS_TO_SHELF_NAME } from "../constants.js";

const router = Router();
router.use(requireAuth);

// GET /api/library?status=READ&sort=title
// A flat list of every book in the user's library, regardless of shelf —
// used by the Library page. Optional status filter and sort order.
router.get("/", async (req, res) => {
  const { status, sort = "recent" } = req.query;

  if (status && !isValidReadingStatus(status)) {
    return res.status(400).json({ error: "Invalid status filter" });
  }

  const orderBy =
    sort === "title"
      ? { book: { title: "asc" } }
      : sort === "author"
        ? { book: { author: "asc" } }
        : sort === "rating"
          ? { rating: "desc" }
          : { createdAt: "desc" }; // "recent" (default)

  const userBooks = await prisma.userBook.findMany({
    where: { userId: req.userId, ...(status && { status }) },
    include: { book: true },
    orderBy,
  });

  res.json({ userBooks });
});

// POST /api/library — add a book to the user's library.
// Places it on the matching system shelf based on initial status
// (defaults to Want to Read).
router.post("/", async (req, res) => {
  const { bookId, status = "WANT_TO_READ" } = req.body;

  if (!bookId) return res.status(400).json({ error: "bookId is required" });
  if (!isValidReadingStatus(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) return res.status(404).json({ error: "Book not found" });

  const existing = await prisma.userBook.findUnique({
    where: { userId_bookId: { userId: req.userId, bookId } },
  });
  if (existing) {
    return res
      .status(409)
      .json({ error: "That book is already in your library" });
  }

  const shelf = await prisma.shelf.findFirst({
    where: {
      userId: req.userId,
      name: STATUS_TO_SHELF_NAME[status],
      isSystem: true,
    },
  });

  const userBook = await prisma.userBook.create({
    data: {
      userId: req.userId,
      bookId,
      status,
      startedAt: status !== "WANT_TO_READ" ? new Date() : null,
      finishedAt: status === "READ" ? new Date() : null,
    },
    include: { book: true },
  });

  if (shelf) {
    await prisma.shelfAssignment.create({
      data: { shelfId: shelf.id, userBookId: userBook.id },
    });
  }

  res.status(201).json({ userBook });
});

// GET /api/library/:id — a single entry with full book detail + shelves.
// Used by the book detail page (notes, rating, progress).
router.get("/:id", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId, {
    book: true,
    shelfAssignments: { include: { shelf: true } },
  });
  if (!userBook) return res.status(404).json({ error: "Not found" });

  res.json({
    ...userBook,
    shelves: userBook.shelfAssignments.map((a) => a.shelf),
  });
});

// PATCH /api/library/:id — update status, progress, rating, or notes.
// This is the workhorse endpoint: drag-and-drop between system shelves
// (status change) and the progress slider both go through here.
router.patch("/:id", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId, {
    book: true,
  });
  if (!userBook) return res.status(404).json({ error: "Not found" });

  const { status, currentPage, rating, notes } = req.body;
  const data = {};

  if (status !== undefined) {
    if (!isValidReadingStatus(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    data.status = status;
    if (status !== "WANT_TO_READ" && !userBook.startedAt)
      data.startedAt = new Date();
    if (status === "READ" && !userBook.finishedAt) data.finishedAt = new Date();
    if (status === "CURRENTLY_READING") data.finishedAt = null;
  }

  if (currentPage !== undefined) {
    if (
      currentPage < 0 ||
      (userBook.book.pageCount && currentPage > userBook.book.pageCount)
    ) {
      return res.status(400).json({ error: "currentPage out of range" });
    }
    data.currentPage = currentPage;
  }

  if (rating !== undefined) {
    if (rating !== null && (rating < 1 || rating > 5)) {
      return res.status(400).json({ error: "rating must be 1-5" });
    }
    data.rating = rating;
  }

  if (notes !== undefined) data.notes = notes;

  const updated = await prisma.userBook.update({
    where: { id: userBook.id },
    data,
    include: { book: true },
  });

  // Moving status also moves the book to the matching system shelf,
  // so drag-and-drop on the frontend and a PATCH here stay consistent.
  if (status !== undefined) {
    await moveToSystemShelf(req.userId, userBook.id, status);
  }

  // Log today's reading activity if progress moved forward — powers the
  // heatmap and weekly pages stat. Only logs the positive delta.
  if (currentPage !== undefined && currentPage > userBook.currentPage) {
    const pagesRead = currentPage - userBook.currentPage;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    await prisma.readingLog.upsert({
      where: {
        userId_userBookId_date: {
          userId: req.userId,
          userBookId: userBook.id,
          date: today,
        },
      },
      update: { pagesRead: { increment: pagesRead } },
      create: {
        userId: req.userId,
        userBookId: userBook.id,
        date: today,
        pagesRead,
      },
    });
  }

  res.json({ userBook: updated });
});

// POST /api/library/:id/shelves — tag onto an additional custom shelf
// (books can live on multiple non-system shelves at once).
router.post("/:id/shelves", async (req, res) => {
  const { shelfId } = req.body;
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  const shelf = await prisma.shelf.findUnique({ where: { id: shelfId } });
  if (!shelf || shelf.userId !== req.userId) {
    return res.status(404).json({ error: "Shelf not found" });
  }

  try {
    const assignment = await prisma.shelfAssignment.create({
      data: { shelfId, userBookId: userBook.id },
    });
    res.status(201).json({ assignment });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Already on that shelf" });
    }
    throw err;
  }
});

// DELETE /api/library/:id/shelves/:shelfId — remove from one shelf without
// removing the book from the library entirely.
router.delete("/:id/shelves/:shelfId", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  await prisma.shelfAssignment.deleteMany({
    where: { userBookId: userBook.id, shelfId: req.params.shelfId },
  });
  res.status(204).send();
});

// DELETE /api/library/:id — remove the book from the library entirely
// (cascades to shelf assignments and reading logs via schema onDelete).
router.delete("/:id", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  await prisma.userBook.delete({ where: { id: userBook.id } });
  res.status(204).send();
});

// GET /api/library/:id/highlights — all saved quotes for this book
router.get("/:id/highlights", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  const highlights = await prisma.highlight.findMany({
    where: { userBookId: userBook.id },
    orderBy: { createdAt: "desc" },
  });
  res.json({ highlights });
});

// POST /api/library/:id/highlights — save a new quote
router.post("/:id/highlights", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  const { quote, pageNumber } = req.body;
  if (!quote?.trim())
    return res.status(400).json({ error: "quote is required" });

  const highlight = await prisma.highlight.create({
    data: {
      userId: req.userId,
      userBookId: userBook.id,
      quote: quote.trim(),
      pageNumber: pageNumber ?? null,
    },
  });
  res.status(201).json({ highlight });
});

// DELETE /api/library/:id/highlights/:highlightId
router.delete("/:id/highlights/:highlightId", async (req, res) => {
  const userBook = await findOwnedUserBook(req.params.id, req.userId);
  if (!userBook) return res.status(404).json({ error: "Not found" });

  await prisma.highlight.deleteMany({
    where: { id: req.params.highlightId, userBookId: userBook.id },
  });
  res.status(204).send();
});

// --- helpers ---------------------------------------------------------------

async function findOwnedUserBook(id, userId, include) {
  const userBook = await prisma.userBook.findUnique({ where: { id }, include });
  if (!userBook || userBook.userId !== userId) return null;
  return userBook;
}

async function moveToSystemShelf(userId, userBookId, status) {
  const systemShelves = await prisma.shelf.findMany({
    where: { userId, isSystem: true },
  });
  const targetShelf = systemShelves.find(
    (s) => s.name === STATUS_TO_SHELF_NAME[status],
  );
  const systemShelfIds = systemShelves.map((s) => s.id);

  // Remove from whichever system shelf it was on before...
  await prisma.shelfAssignment.deleteMany({
    where: { userBookId, shelfId: { in: systemShelfIds } },
  });
  // ...and place it on the new one. Custom shelf assignments are untouched.
  if (targetShelf) {
    await prisma.shelfAssignment.create({
      data: { shelfId: targetShelf.id, userBookId },
    });
  }
}

export default router;

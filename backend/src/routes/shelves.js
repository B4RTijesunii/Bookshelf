import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

// GET /api/shelves — every shelf for this user, with the books on it.
// This is the main endpoint the dashboard/shelf view loads on entry.
router.get("/", async (req, res) => {
  const shelves = await prisma.shelf.findMany({
    where: { userId: req.userId },
    orderBy: { sortOrder: "asc" },
    include: {
      assignments: {
        include: {
          userBook: { include: { book: true } },
        },
        orderBy: { addedAt: "desc" },
      },
    },
  });

  // Flatten assignments -> books for an easier frontend shape
  const shaped = shelves.map((shelf) => ({
    id: shelf.id,
    name: shelf.name,
    isSystem: shelf.isSystem,
    sortOrder: shelf.sortOrder,
    books: shelf.assignments.map((a) => ({
      userBookId: a.userBook.id,
      book: a.userBook.book,
      status: a.userBook.status,
      currentPage: a.userBook.currentPage,
      rating: a.userBook.rating,
      addedAt: a.addedAt,
    })),
  }));

  res.json({ shelves: shaped });
});

// POST /api/shelves — create a custom shelf (e.g. "Book club picks")
router.post("/", async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: "name is required" });
  }

  const maxOrder = await prisma.shelf.aggregate({
    where: { userId: req.userId },
    _max: { sortOrder: true },
  });

  try {
    const shelf = await prisma.shelf.create({
      data: {
        userId: req.userId,
        name: name.trim(),
        isSystem: false,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });
    res.status(201).json({ shelf });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "You already have a shelf with that name" });
    }
    throw err;
  }
});

// PATCH /api/shelves/:id — rename a custom shelf or change its sort order.
// System shelves (Want to Read / Currently Reading / Read) can't be renamed.
router.patch("/:id", async (req, res) => {
  const shelf = await prisma.shelf.findUnique({ where: { id: req.params.id } });
  if (!shelf || shelf.userId !== req.userId) {
    return res.status(404).json({ error: "Shelf not found" });
  }
  if (shelf.isSystem && req.body.name) {
    return res.status(400).json({ error: "Default shelves can't be renamed" });
  }

  const updated = await prisma.shelf.update({
    where: { id: shelf.id },
    data: {
      ...(req.body.name && { name: req.body.name.trim() }),
      ...(req.body.sortOrder != null && { sortOrder: req.body.sortOrder }),
    },
  });

  res.json({ shelf: updated });
});

// DELETE /api/shelves/:id — remove a custom shelf. System shelves can't be
// deleted since status tracking depends on them existing.
router.delete("/:id", async (req, res) => {
  const shelf = await prisma.shelf.findUnique({ where: { id: req.params.id } });
  if (!shelf || shelf.userId !== req.userId) {
    return res.status(404).json({ error: "Shelf not found" });
  }
  if (shelf.isSystem) {
    return res.status(400).json({ error: "Default shelves can't be deleted" });
  }

  await prisma.shelf.delete({ where: { id: shelf.id } });
  res.status(204).send();
});

export default router;

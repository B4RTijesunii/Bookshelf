import { prisma } from "./prisma.js";
import { STATUS_TO_SHELF_NAME } from "../constants.js";

// A curated slice of the 45-book set, arranged to look like a real,
// lived-in library rather than a random sample — a few books mid-read
// with varying progress, a few finished with ratings, a few queued up.
const GUEST_LIBRARY = [
  { isbn: "9781635575637", status: "CURRENTLY_READING", progressPct: 0.4 }, // Piranesi
  { isbn: "9780241979466", status: "CURRENTLY_READING", progressPct: 0.62 }, // The Salt Path
  { isbn: "9781571313560", status: "CURRENTLY_READING", progressPct: 0.81 }, // Braiding Sweetgrass
  {
    isbn: "9780743273565",
    status: "READ",
    rating: 4,
    finishedDaysAgo: 150,
    readDurationDays: 9,
  }, // The Great Gatsby
  {
    isbn: "9781524763138",
    status: "READ",
    rating: 5,
    finishedDaysAgo: 60,
    readDurationDays: 12,
  }, // Educated
  {
    isbn: "9780307474278",
    status: "READ",
    rating: 4,
    finishedDaysAgo: 10,
    readDurationDays: 6,
  }, // Gone Girl
  { isbn: "9780441172719", status: "WANT_TO_READ" }, // Dune
  { isbn: "9780062316097", status: "WANT_TO_READ" }, // Sapiens
  { isbn: "9780593230572", status: "WANT_TO_READ" }, // Atomic Habits
  { isbn: "9780345544934", status: "WANT_TO_READ" }, // The Silent Patient
];

export async function seedGuestLibrary(userId) {
  const shelves = await prisma.shelf.findMany({
    where: { userId, isSystem: true },
  });
  const shelfByName = Object.fromEntries(shelves.map((s) => [s.name, s]));

  for (const entry of GUEST_LIBRARY) {
    const book = await prisma.book.findUnique({ where: { isbn: entry.isbn } });
    if (!book) continue; // seed-data.json wasn't loaded yet — skip gracefully

    const currentPage =
      entry.progressPct != null && book.pageCount
        ? Math.round(book.pageCount * entry.progressPct)
        : entry.status === "READ"
          ? (book.pageCount ?? 0)
          : 0;

    const userBook = await prisma.userBook.create({
      data: {
        userId,
        bookId: book.id,
        status: entry.status,
        currentPage,
        rating: entry.rating ?? null,
        startedAt:
          entry.status === "READ"
            ? daysAgo(entry.finishedDaysAgo + entry.readDurationDays)
            : entry.status === "CURRENTLY_READING"
              ? daysAgo(14)
              : null,
        finishedAt:
          entry.status === "READ" ? daysAgo(entry.finishedDaysAgo) : null,
      },
    });

    const shelf = shelfByName[STATUS_TO_SHELF_NAME[entry.status]];
    if (shelf) {
      await prisma.shelfAssignment.create({
        data: { shelfId: shelf.id, userBookId: userBook.id },
      });
    }

    // A few reading log entries for currently-reading books, so the
    // heatmap and "this week" stats have something to show immediately.
    if (entry.status === "CURRENTLY_READING") {
      for (let i = 0; i < 5; i++) {
        await prisma.readingLog.create({
          data: {
            userId,
            userBookId: userBook.id,
            date: daysAgo(i),
            pagesRead: 15 + Math.floor(Math.random() * 20),
          },
        });
      }
    }
  }

  await prisma.readingGoal.create({
    data: { userId, year: new Date().getFullYear(), targetBooks: 5 },
  });
}

function daysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

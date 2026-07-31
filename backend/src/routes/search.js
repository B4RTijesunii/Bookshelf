import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const ISBN_RE = /^[0-9]{9}[0-9Xx]$|^[0-9]{13}$/;

// GET /api/search?q=... — searches by title/author, or by ISBN if the
// query looks like one. Results are cached into the books table on the
// way out, so "add to library" always links to a real bookId already in
// our own database rather than re-fetching from Open Library.
router.get("/", async (req, res) => {
  const q = (req.query.q || "").toString().trim();
  if (!q) return res.status(400).json({ error: "q query param is required" });

  const cleanedForIsbn = q.replace(/[-\s]/g, "");
  const isIsbn = ISBN_RE.test(cleanedForIsbn);

  try {
    const results = isIsbn
      ? await searchByIsbn(cleanedForIsbn)
      : await searchByKeyword(q);

    // Persist/dedupe each result, returning our own DB records (with real
    // ids and rating/shelf-ready shape, including any description found)
    // instead of raw Open Library data.
    const saved = await Promise.all(results.map(upsertBook));
    res.json({ results: saved.filter(Boolean) });
  } catch (err) {
    console.error("Search failed:", err);
    res.status(502).json({ error: "Book search is temporarily unavailable" });
  }
});

export default router;

// --- Open Library calls ----------------------------------------------------

async function searchByKeyword(q) {
  // Open Library's default `q` search matches loosely across contributors,
  // subjects, and other metadata — not just titles — which lets unrelated
  // results sneak in. Searching as a quoted phrase is much more precise.
  // We only fall back to the loose search if the phrase search comes up
  // thin (e.g. a single common word, or a query with a typo).
  let docs = await fetchSearchDocs(`"${q}"`);
  if (docs.length < 3) {
    docs = await fetchSearchDocs(q);
  }

  const qLower = q.toLowerCase().trim();

  let mapped = docs
    .filter((doc) => doc.title && !JUNK_TITLE_RE.test(doc.title))
    .map((doc) => ({
      title: doc.title,
      author: doc.author_name?.[0] ?? "Unknown author",
      isbn: doc.isbn?.[0] ?? null,
      openLibraryId: doc.key ?? null,
      coverUrl: doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : null,
      pageCount: doc.number_of_pages_median ?? null,
      publishedYear: doc.first_publish_year ?? null,
      genre: null,
      description: null,
      descriptionSource: null,
    }));

  // Re-sort: exact title matches first, then results that have real cover
  // art (a decent proxy for "this is a real, well-catalogued edition").
  mapped.sort((a, b) => {
    const aExact = a.title.toLowerCase() === qLower ? 0 : 1;
    const bExact = b.title.toLowerCase() === qLower ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aCover = a.coverUrl ? 0 : 1;
    const bCover = b.coverUrl ? 0 : 1;
    return aCover - bCover;
  });

  mapped = mapped.slice(0, 20);

  // Fetch a short, attributed description for the top few results only
  // (not all 20 — keeps this fast and avoids hammering Google Books).
  // We deliberately show a truncated excerpt with clear source attribution
  // rather than full jacket copy, since these descriptions are usually
  // publisher text, not something either API generates themselves.
  await Promise.all(mapped.slice(0, 8).map(attachDescription));

  return mapped;
}

async function attachDescription(book) {
  if (!book.isbn) return;
  try {
    const data = await fetchJson(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${book.isbn}`,
    );
    const info = data.items?.[0]?.volumeInfo;
    if (info?.description) {
      book.description = truncateDescription(info.description);
      book.descriptionSource = "Google Books";
    }
    // Fill in genre/pageCount from Google Books too if Open Library didn't have them
    if (!book.genre && info?.categories?.[0]) book.genre = info.categories[0];
    if (!book.pageCount && info?.pageCount) book.pageCount = info.pageCount;
  } catch {
    // Description is a nice-to-have — a failed lookup shouldn't break search.
  }
}

function truncateDescription(text, maxLength = 220) {
  const stripped = text.replace(/<[^>]+>/g, ""); // Google Books descriptions sometimes contain basic HTML
  if (stripped.length <= maxLength) return stripped;
  return stripped.slice(0, maxLength).replace(/\s+\S*$/, "") + "…";
}

async function fetchSearchDocs(queryString) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(queryString)}&limit=40&language=eng&fields=key,title,author_name,isbn,cover_i,first_publish_year,number_of_pages_median`;
  const data = await fetchJson(url);
  return data.docs || [];
}

// Filters out study guides, summaries, and workbooks that clutter Open
// Library's search results but aren't the actual book someone searched for.
const JUNK_TITLE_RE =
  /\b(summary|study guide|workbook|cliffs?notes|analysis of|book club kit)\b/i;

async function searchByIsbn(isbn) {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`;
  const data = await fetchJson(url);
  const entry = data[`ISBN:${isbn}`];
  if (!entry) return [];

  const publishYearMatch = entry.publish_date?.match(/\d{4}/);

  const book = {
    title: entry.title,
    author: entry.authors?.[0]?.name ?? "Unknown author",
    isbn,
    openLibraryId: entry.key ?? null,
    coverUrl: entry.cover?.medium ?? null,
    pageCount: entry.number_of_pages ?? null,
    publishedYear: publishYearMatch ? Number(publishYearMatch[0]) : null,
    genre: null,
    description: null,
    descriptionSource: null,
  };

  await attachDescription(book);
  return [book];
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

// --- caching ---------------------------------------------------------------

async function upsertBook(result) {
  if (!result.title) return null;

  if (result.isbn) {
    let saved = await prisma.book.upsert({
      where: { isbn: result.isbn },
      update: {}, // keep existing cached data as-is if we already had this ISBN
      create: result,
    });

    // If the cached row has no description yet but this search turned one
    // up, backfill it (with attribution) — but never overwrite a
    // description we already have (protects original seed descriptions).
    if (result.description && !saved.description) {
      saved = await prisma.book.update({
        where: { id: saved.id },
        data: {
          description: result.description,
          descriptionSource: result.descriptionSource,
        },
      });
    }
    return saved;
  }

  // No ISBN available (uncommon, but happens for some Open Library
  // records) — fall back to matching on title+author to avoid duplicate
  // rows, otherwise create fresh.
  const existing = await prisma.book.findFirst({
    where: { title: result.title, author: result.author },
  });
  return existing ?? prisma.book.create({ data: result });
}

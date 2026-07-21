import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { getCoverStyle } from "../lib/coverColor.js";

// Cover resolution order: (1) a real coverUrl already stored on the book,
// (2) Open Library's cover-by-ISBN endpoint, (3) Google Books as a
// secondary source if Open Library has nothing, (4) a deterministic color
// block as the final fallback. Open Library and Google Books are tried
// directly from the browser (no backend involvement) since both support
// anonymous, keyless, CORS-friendly requests for this use case.
const MIN_PLAUSIBLE_COVER_DIMENSION = 20;
const googleBooksCoverCache = new Map(); // avoid re-querying the same ISBN twice in one session

export default function BookCover({ book, currentPage, status, size = "md" }) {
  const [openLibraryFailed, setOpenLibraryFailed] = useState(false);
  const [googleBooksUrl, setGoogleBooksUrl] = useState(undefined); // undefined = not checked yet, null = checked, nothing found
  const { colorClass, tiltDeg } = getCoverStyle(book.title);

  const primaryUrl =
    book.coverUrl ||
    (book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg`
      : null);

  // Once Open Library's cover is confirmed missing/bad, try Google Books.
  useEffect(() => {
    if (!openLibraryFailed || !book.isbn || googleBooksUrl !== undefined)
      return;

    if (googleBooksCoverCache.has(book.isbn)) {
      setGoogleBooksUrl(googleBooksCoverCache.get(book.isbn));
      return;
    }

    let cancelled = false;
    fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${book.isbn}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        // Google often returns http:// thumbnail URLs, which get blocked as
        // mixed content on an https page — upgrade to https.
        const thumb = data.items?.[0]?.volumeInfo?.imageLinks?.thumbnail;
        const secureThumb = thumb
          ? thumb.replace(/^http:\/\//, "https://")
          : null;
        googleBooksCoverCache.set(book.isbn, secureThumb);
        setGoogleBooksUrl(secureThumb);
      })
      .catch(() => {
        if (!cancelled) setGoogleBooksUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [openLibraryFailed, book.isbn, googleBooksUrl]);

  const imageUrl = !openLibraryFailed ? primaryUrl : googleBooksUrl || null;
  const showImage = !!imageUrl;

  const progressPct =
    status === "CURRENTLY_READING" && book.pageCount
      ? Math.min(100, Math.round((currentPage / book.pageCount) * 100))
      : null;

  const dims =
    size === "sm" ? "w-20 h-28" : size === "lg" ? "w-40 h-60" : "w-24 h-36";

  function handleImageLoad(e) {
    if (e.target.naturalWidth < MIN_PLAUSIBLE_COVER_DIMENSION) {
      setOpenLibraryFailed(true); // Open Library's "no cover" placeholder — try Google Books next
    }
  }

  return (
    <motion.div
      className={`${dims} rounded-r-md rounded-l-sm shadow-md overflow-hidden relative shrink-0 ${
        showImage ? "bg-surface" : colorClass
      }`}
      initial={{ rotate: tiltDeg }}
      whileHover={{ rotate: 0, scale: 1.06, y: -4 }}
      transition={{ type: "spring", stiffness: 350, damping: 20 }}
      style={{ transformOrigin: "bottom center" }}
    >
      {showImage && (
        <img
          src={imageUrl}
          alt=""
          className="w-full h-full object-cover"
          draggable={false}
          onLoad={!openLibraryFailed ? handleImageLoad : undefined}
          onError={() => {
            if (!openLibraryFailed) setOpenLibraryFailed(true);
            else setGoogleBooksUrl(null); // Google Books link was also bad — give up, fall back to color
          }}
        />
      )}

      {!showImage && (
        <div className="absolute inset-0 flex items-center justify-center p-2">
          <p className="text-white/90 text-[10px] font-medium text-center leading-tight line-clamp-4">
            {book.title}
          </p>
        </div>
      )}

      {progressPct != null && (
        <div
          className="absolute bottom-0 inset-x-0 bg-white/20"
          style={{ height: `${progressPct}%` }}
          aria-hidden="true"
        />
      )}
    </motion.div>
  );
}

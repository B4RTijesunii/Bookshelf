import { useState } from "react";
import { motion } from "framer-motion";
import { getCoverStyle } from "../lib/coverColor.js";

// Open Library returns a tiny 1x1 placeholder (with a *successful* HTTP
// status, not a 404) when it has no real cover for an ISBN — so a plain
// onError handler misses it. We also check the loaded image's actual
// pixel dimensions and treat anything implausibly small as "no cover."
const MIN_PLAUSIBLE_COVER_DIMENSION = 20;

export default function BookCover({ book, currentPage, status, size = "md" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { colorClass, tiltDeg } = getCoverStyle(book.title);

  const imageUrl =
    book.coverUrl ||
    (book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg`
      : null);
  const showImage = imageUrl && !imageFailed;

  const progressPct =
    status === "CURRENTLY_READING" && book.pageCount
      ? Math.min(100, Math.round((currentPage / book.pageCount) * 100))
      : null;

  const dims =
    size === "sm" ? "w-20 h-28" : size === "lg" ? "w-40 h-60" : "w-24 h-36";

  function handleImageLoad(e) {
    if (e.target.naturalWidth < MIN_PLAUSIBLE_COVER_DIMENSION) {
      setImageFailed(true); // Open Library's "no cover" placeholder — fall back to color block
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
          onLoad={handleImageLoad}
          onError={() => setImageFailed(true)}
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

import { motion } from "framer-motion";
import { getCoverStyle } from "../lib/coverColor.js";

// Renders a single book cover: real cover art if available, otherwise a
// deterministic color block. Rests at a slight tilt (books leaning on a
// shelf); straightens and lifts on hover. Currently-reading books show a
// subtle bottom fill indicating progress, instead of a separate progress bar.
export default function BookCover({ book, currentPage, status, size = "md" }) {
  const { colorClass, tiltDeg } = getCoverStyle(book.title);
  const progressPct =
    status === "CURRENTLY_READING" && book.pageCount
      ? Math.min(100, Math.round((currentPage / book.pageCount) * 100))
      : null;

  const dims = size === "sm" ? "w-20 h-28" : "w-24 h-36";

  return (
    <motion.div
      className={`${dims} rounded-r-md rounded-l-sm shadow-md overflow-hidden relative shrink-0 ${
        book.coverUrl ? "bg-surface" : colorClass
      }`}
      initial={{ rotate: tiltDeg }}
      whileHover={{ rotate: 0, scale: 1.06, y: -4 }}
      transition={{ type: "spring", stiffness: 350, damping: 20 }}
      style={{ transformOrigin: "bottom center" }}
    >
      {book.coverUrl && (
        <img
          src={book.coverUrl}
          alt=""
          className="w-full h-full object-cover"
          draggable={false}
        />
      )}

      {!book.coverUrl && (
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

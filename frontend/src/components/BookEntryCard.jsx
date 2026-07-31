import BookCover from "./BookCover.jsx";

// Shared presentational card used by both the grouped Shelves view
// (wrapped in drag listeners) and the flat "All books" list (wrapped in a
// plain Link) — keeps the two views visually consistent. Shows cover,
// title, author, genre badge, a short description, and a status-dependent
// footer: progress bar for Currently Reading, stars for Read, nothing
// extra for Want to Read / Did Not Finish.
export default function BookEntryCard({ entry }) {
  const { book, status, currentPage, rating } = entry;
  const progressPct = book.pageCount
    ? Math.min(100, Math.round((currentPage / book.pageCount) * 100))
    : null;

  return (
    <div className="flex gap-4 bg-background border border-border rounded-xl p-4 h-full hover:shadow-md transition-shadow">
      <BookCover
        book={book}
        currentPage={currentPage}
        status={status}
        size="sm"
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <p className="font-display font-semibold text-sm leading-tight">
          {book.title}
        </p>
        <p className="text-xs text-muted mt-0.5">{book.author}</p>

        {book.genre && (
          <span className="text-[10px] text-muted bg-surface rounded-full px-2 py-0.5 mt-2 self-start">
            {book.genre}
          </span>
        )}

        {book.description && (
          <p className="text-[11px] text-muted-2 leading-relaxed mt-2 line-clamp-2">
            {book.description}
          </p>
        )}

        <div className="mt-auto pt-2">
          {status === "CURRENTLY_READING" && progressPct != null && (
            <>
              <div className="flex items-center justify-between text-[10px] text-muted-2 mb-1">
                <span>Progress</span>
                <span className="text-accent font-medium">{progressPct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-border-2 overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </>
          )}

          {status === "READ" && rating && (
            <p className="text-xs text-accent">{"★".repeat(rating)}</p>
          )}
        </div>
      </div>
    </div>
  );
}

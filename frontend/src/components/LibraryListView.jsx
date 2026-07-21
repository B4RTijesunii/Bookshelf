import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import BookCover from "./BookCover.jsx";

const STATUS_FILTERS = [
  { value: null, label: "All" },
  { value: "WANT_TO_READ", label: "Want to Read" },
  { value: "CURRENTLY_READING", label: "Currently Reading" },
  { value: "READ", label: "Read" },
  { value: "DID_NOT_FINISH", label: "Did Not Finish" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently added" },
  { value: "title", label: "Title" },
  { value: "author", label: "Author" },
  { value: "rating", label: "Rating" },
];

// The flat, filterable/sortable "all books" view — a toggle inside the
// Shelves page, alongside the grouped drag-and-drop view. This is also the
// only place "Did Not Finish" books are visible, since that status has no
// corresponding system shelf.
export default function LibraryListView() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState(null);
  const [sort, setSort] = useState("recent");
  const [userBooks, setUserBooks] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.library.list(statusFilter, sort);
      setUserBooks(res.userBooks);
    } catch (err) {
      setError(err.message);
    }
  }, [statusFilter, sort]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex gap-2 flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => setStatusFilter(f.value)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                statusFilter === f.value
                  ? "bg-accent text-white border-accent"
                  : "border-border text-muted hover:border-accent/50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              Sort: {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="text-sm text-red-600">
          Couldn't load your library: {error}
        </p>
      )}
      {!userBooks && !error && <p className="text-sm text-muted">Loading...</p>}

      {userBooks && userBooks.length === 0 && (
        <p className="text-sm text-muted-2">
          {statusFilter
            ? "No books match this filter yet."
            : "Your library is empty — head to Discover to add your first book."}
        </p>
      )}

      {userBooks && userBooks.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
          {userBooks.map((entry) => (
            <button
              key={entry.id}
              onClick={() => navigate(`/app/book/${entry.id}`)}
              className="flex flex-col gap-2.5 text-left"
            >
              <BookCover
                book={entry.book}
                currentPage={entry.currentPage}
                status={entry.status}
              />
              <p className="text-sm font-medium leading-tight line-clamp-2">
                {entry.book.title}
              </p>
              <p className="text-xs text-muted-2 -mt-1.5">
                {entry.book.author}
              </p>
              {entry.status === "READ" && entry.rating && (
                <p className="text-xs text-accent -mt-1">
                  {"★".repeat(entry.rating)}
                </p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

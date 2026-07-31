import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Star, Trash2, Quote } from "lucide-react";
import { api } from "../lib/api.js";
import BookCover from "../components/BookCover.jsx";

const STATUS_OPTIONS = [
  { value: "WANT_TO_READ", label: "Want to Read" },
  { value: "CURRENTLY_READING", label: "Currently Reading" },
  { value: "READ", label: "Read" },
];

export default function BookDetail() {
  const { userBookId } = useParams();
  const navigate = useNavigate();

  const [entry, setEntry] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [error, setError] = useState(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [newQuote, setNewQuote] = useState("");
  const [newQuotePage, setNewQuotePage] = useState("");
  const [pageDraft, setPageDraft] = useState("");

  const load = useCallback(async () => {
    try {
      const [entryRes, highlightsRes] = await Promise.all([
        api.library.get(userBookId),
        api.library.highlights.list(userBookId),
      ]);
      setEntry(entryRes);
      setNotesDraft(entryRes.notes || "");
      setPageDraft(String(entryRes.currentPage ?? 0));
      setHighlights(highlightsRes.highlights);
    } catch (err) {
      setError(err.message);
    }
  }, [userBookId]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateEntry(updates) {
    const updated = await api.library.update(userBookId, updates);
    setEntry((prev) => ({ ...prev, ...updated.userBook }));
  }

  async function handleStatusChange(status) {
    await updateEntry({ status });
  }

  async function handleProgressChange(currentPage) {
    const clamped = Math.max(
      0,
      Math.min(currentPage, entry.book.pageCount ?? currentPage),
    );
    setPageDraft(String(clamped));
    await updateEntry({ currentPage: clamped });
  }

  function handlePageDraftSubmit(e) {
    e.preventDefault();
    const parsed = parseInt(pageDraft, 10);
    if (!Number.isNaN(parsed)) handleProgressChange(parsed);
    else setPageDraft(String(entry.currentPage)); // invalid input — snap back to the real value
  }

  async function handleRating(rating) {
    await updateEntry({ rating: entry.rating === rating ? null : rating }); // click same star again to clear
  }

  async function handleNotesBlur() {
    if (notesDraft === (entry.notes || "")) return;
    await updateEntry({ notes: notesDraft });
    setNotesSaved(true);
  }

  async function handleAddQuote(e) {
    e.preventDefault();
    if (!newQuote.trim()) return;
    const res = await api.library.highlights.add(
      userBookId,
      newQuote.trim(),
      newQuotePage ? Number(newQuotePage) : null,
    );
    setHighlights((prev) => [res.highlight, ...prev]);
    setNewQuote("");
    setNewQuotePage("");
  }

  async function handleDeleteQuote(highlightId) {
    setHighlights((prev) => prev.filter((h) => h.id !== highlightId)); // optimistic
    await api.library.highlights.remove(userBookId, highlightId);
  }

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm text-red-600">Couldn't load this book: {error}</p>
        <Link
          to="/app"
          className="text-sm text-accent underline mt-2 inline-block"
        >
          Back to shelves
        </Link>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted">Loading...</p>
      </div>
    );
  }

  const { book } = entry;

  return (
    <div className="p-8 max-w-3xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-muted mb-6 hover:text-ink"
      >
        <ArrowLeft size={15} /> Back
      </button>

      <div className="flex gap-6 mb-8">
        <BookCover
          book={book}
          currentPage={entry.currentPage}
          status={entry.status}
          size="lg"
        />

        <div className="flex-1 min-w-0">
          <h1 className="font-display text-2xl font-bold leading-tight">
            {book.title}
          </h1>
          <p className="text-muted mt-1">{book.author}</p>
          <div className="flex gap-3 text-xs text-muted-2 mt-2">
            {book.genre && <span>{book.genre}</span>}
            {book.pageCount && <span>{book.pageCount} pages</span>}
            {book.publishedYear && <span>{book.publishedYear}</span>}
          </div>

          {book.description && (
            <p className="text-sm text-muted mt-4 leading-relaxed">
              {book.description}
              {book.descriptionSource && (
                <span className="text-muted-2">
                  {" "}
                  — via {book.descriptionSource}
                </span>
              )}
            </p>
          )}

          {/* Status selector */}
          <div className="flex gap-2 mt-5">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleStatusChange(opt.value)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  entry.status === opt.value
                    ? "bg-accent text-white border-accent"
                    : "border-border text-muted hover:border-accent/50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Rating */}
          <div className="flex items-center gap-1 mt-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => handleRating(n)}
                aria-label={`Rate ${n} stars`}
              >
                <Star
                  size={20}
                  className={
                    n <= (entry.rating || 0)
                      ? "fill-accent text-accent"
                      : "text-border"
                  }
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress */}
      {book.pageCount && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium">Progress</h2>
            <span className="text-xs text-muted">
              {entry.currentPage > 0 &&
                `${Math.round((entry.currentPage / book.pageCount) * 100)}% done`}
            </span>
          </div>

          <form
            onSubmit={handlePageDraftSubmit}
            className="flex items-center gap-2 mb-3"
          >
            <input
              type="number"
              min={0}
              max={book.pageCount}
              value={pageDraft}
              onChange={(e) => setPageDraft(e.target.value)}
              className="w-20 border border-border rounded-lg px-2.5 py-1.5 text-sm"
            />
            <span className="text-xs text-muted-2">
              / {book.pageCount} pages
            </span>
            <button
              type="submit"
              className="text-xs px-3 py-1.5 rounded-md bg-accent text-white font-medium ml-auto"
            >
              Update
            </button>
          </form>

          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => handleProgressChange(entry.currentPage + 10)}
              className="text-xs px-2.5 py-1 rounded-md border border-border text-muted hover:border-accent/50"
            >
              +10 pages
            </button>
            <button
              onClick={() => handleProgressChange(entry.currentPage + 25)}
              className="text-xs px-2.5 py-1 rounded-md border border-border text-muted hover:border-accent/50"
            >
              +25 pages
            </button>
            <button
              onClick={() => handleProgressChange(entry.currentPage + 50)}
              className="text-xs px-2.5 py-1 rounded-md border border-border text-muted hover:border-accent/50"
            >
              +50 pages
            </button>
            <button
              onClick={() => handleProgressChange(book.pageCount)}
              className="text-xs px-2.5 py-1 rounded-md border border-border text-muted hover:border-accent/50"
            >
              Mark finished
            </button>
          </div>
        </div>
      )}

      {/* Notes */}
      <div className="mb-8">
        <h2 className="text-sm font-medium mb-2">Your notes</h2>
        <textarea
          value={notesDraft}
          onChange={(e) => {
            setNotesDraft(e.target.value);
            setNotesSaved(false);
          }}
          onBlur={handleNotesBlur}
          placeholder="Your thoughts on this book..."
          rows={4}
          className="w-full border border-border rounded-lg px-3 py-2.5 text-sm resize-none"
        />
        <p className="text-[10px] text-muted-2 mt-1">
          {notesSaved ? "Saved" : "Saving on blur..."}
        </p>
      </div>

      {/* Highlights */}
      <div>
        <h2 className="text-sm font-medium mb-3">Highlights</h2>

        <form onSubmit={handleAddQuote} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
            placeholder="Save a passage you loved..."
            className="flex-1 border border-border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={newQuotePage}
            onChange={(e) => setNewQuotePage(e.target.value)}
            placeholder="p."
            className="w-16 border border-border rounded-lg px-2 py-2 text-sm"
          />
          <button
            type="submit"
            className="bg-accent text-white text-sm px-4 py-2 rounded-lg font-medium shrink-0"
          >
            Save
          </button>
        </form>

        {highlights.length === 0 && (
          <p className="text-sm text-muted-2">No highlights saved yet.</p>
        )}

        <div className="flex flex-col gap-3">
          {highlights.map((h) => (
            <div key={h.id} className="flex gap-3 bg-surface rounded-lg p-4">
              <Quote size={16} className="text-accent shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm italic">{h.quote}</p>
                {h.pageNumber && (
                  <p className="text-[10px] text-muted-2 mt-1">
                    Page {h.pageNumber}
                  </p>
                )}
              </div>
              <button
                onClick={() => handleDeleteQuote(h.id)}
                className="text-muted-2 hover:text-red-500 shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

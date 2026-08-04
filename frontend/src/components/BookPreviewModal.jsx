import { useState, useEffect } from "react";
import { X, Plus, Check, Wand2 } from "lucide-react";
import { api } from "../lib/api.js";
import BookCover from "./BookCover.jsx";

const STATUS_OPTIONS = [
  { value: "WANT_TO_READ", label: "Want to Read" },
  { value: "CURRENTLY_READING", label: "Currently Reading" },
  { value: "READ", label: "Read" },
];

export default function BookPreviewModal({
  book,
  initialStatus,
  onClose,
  onAdded,
}) {
  const [addStatus, setAddStatus] = useState(initialStatus || null);
  const [chosenStatus, setChosenStatus] = useState("WANT_TO_READ");
  const [similar, setSimilar] = useState({ loading: true, recs: null });

  useEffect(() => {
    api.ai
      .similarBooks(book.title, book.author, book.genre)
      .then((res) => setSimilar({ loading: false, recs: res.recommendations }))
      .catch(() => setSimilar({ loading: false, recs: null }));
  }, [book.id]);

  async function handleAdd() {
    if (addStatus === "adding") return;
    setAddStatus("adding");
    try {
      const { userBook } = await api.library.add(book.id, chosenStatus);
      setAddStatus("added");
      onAdded?.(book.id, userBook.id);
    } catch (err) {
      setAddStatus(err.message.includes("already") ? "exists" : "error");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-background rounded-2xl p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-muted hover:text-ink"
        >
          <X size={20} />
        </button>

        <div className="flex gap-4 mb-4">
          <BookCover book={book} size="lg" />
          <div className="min-w-0 pt-1">
            <p className="font-display font-bold text-lg leading-tight">
              {book.title}
            </p>
            <p className="text-sm text-muted mt-1">{book.author}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-2 mt-2">
              {book.genre && <span>{book.genre}</span>}
              {book.pageCount && <span>{book.pageCount} pages</span>}
              {book.publishedYear && <span>{book.publishedYear}</span>}
            </div>
          </div>
        </div>

        {book.description && (
          <p className="text-sm text-muted leading-relaxed mb-5">
            {book.description}
            {book.descriptionSource && (
              <span className="text-muted-2">
                {" "}
                — via {book.descriptionSource}
              </span>
            )}
          </p>
        )}

        {addStatus !== "added" && addStatus !== "exists" && (
          <div className="flex gap-1.5 mb-3 flex-wrap">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setChosenStatus(opt.value)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  chosenStatus === opt.value
                    ? "bg-accent text-white border-accent"
                    : "border-border text-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={handleAdd}
          disabled={addStatus === "adding"}
          className="flex items-center gap-1.5 text-sm font-medium mb-6 disabled:opacity-60"
        >
          {addStatus === "added" && (
            <span className="flex items-center gap-1.5 text-accent">
              <Check size={15} /> Added to your library
            </span>
          )}
          {addStatus === "exists" && (
            <span className="text-muted-2">Already in your library</span>
          )}
          {(!addStatus || addStatus === "adding" || addStatus === "error") && (
            <span className="flex items-center gap-1.5 bg-accent text-white px-4 py-2 rounded-lg">
              <Plus size={14} />
              {addStatus === "adding"
                ? "Adding..."
                : addStatus === "error"
                  ? "Try again"
                  : "Add to library"}
            </span>
          )}
        </button>

        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Wand2 size={13} className="text-accent" />
            <p className="text-xs font-medium text-muted">Books like this</p>
          </div>
          {similar.loading && (
            <p className="text-xs text-muted">Finding similar books...</p>
          )}
          {!similar.loading && similar.recs === null && (
            <p className="text-xs text-red-600">
              Couldn't fetch recommendations.
            </p>
          )}
          {!similar.loading && similar.recs?.length > 0 && (
            <div className="flex flex-col gap-3">
              {similar.recs.map((rec, i) => (
                <div key={i}>
                  <p className="text-xs font-medium leading-tight">
                    {rec.title}
                  </p>
                  <p className="text-[10px] text-muted-2">{rec.author}</p>
                  <p className="text-[10px] text-muted leading-relaxed mt-0.5">
                    {rec.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

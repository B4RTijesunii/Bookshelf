import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Sparkles, Check, Plus, Wand2 } from "lucide-react";
import { api } from "../lib/api.js";
import { useSessionState } from "../lib/useSessionState.js";
import BookCover from "../components/BookCover.jsx";

const STATUS_OPTIONS = [
  { value: "WANT_TO_READ", label: "Want to Read" },
  { value: "CURRENTLY_READING", label: "Currently Reading" },
  { value: "READ", label: "Read" },
];

export default function Discover() {
  const navigate = useNavigate();

  const [recs, setRecs] = useState(null);
  const [recMessage, setRecMessage] = useState(null);
  const [recError, setRecError] = useState(null);

  // Search state persists across navigation (e.g. clicking into a result's
  // detail page and pressing Back) via sessionStorage, so it isn't lost.
  const [query, setQuery] = useSessionState("discover:query", "");
  const [searchResults, setSearchResults] = useSessionState(
    "discover:results",
    null,
  );
  const [searching, setSearching] = useState(false);
  const [searchStatus, setSearchStatus] = useSessionState(
    "discover:searchStatus",
    {},
  );
  const [addStatusChoice, setAddStatusChoice] = useState({}); // { [bookId]: selected status before adding }
  const [similarPanels, setSimilarPanels] = useSessionState(
    "discover:similarPanels",
    {},
  );

  const loadRecommendations = useCallback(async () => {
    try {
      const res = await api.ai.recommendations();
      if (res.message) {
        setRecMessage(res.message);
        setRecs([]);
        return;
      }
      const resolved = await Promise.all(
        res.recommendations.map(async (rec) => {
          try {
            const { results } = await api.search.query(
              `${rec.title} ${rec.author}`,
            );
            return {
              ...rec,
              book: results[0] || null,
              status: "idle",
              userBookId: null,
            };
          } catch {
            return { ...rec, book: null, status: "idle", userBookId: null };
          }
        }),
      );
      setRecs(resolved);
    } catch (err) {
      setRecError(err.message);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  function updateRec(index, updates) {
    setRecs((current) =>
      current.map((r, i) => (i === index ? { ...r, ...updates } : r)),
    );
  }

  async function handleRecClick(rec, index) {
    if (rec.status === "added") {
      navigate(`/app/book/${rec.userBookId}`);
      return;
    }
    if (rec.status === "adding" || rec.status === "exists") return;
    if (!rec.book) {
      updateRec(index, { status: "error" });
      return;
    }

    updateRec(index, { status: "adding" });
    try {
      const { userBook } = await api.library.add(rec.book.id, "WANT_TO_READ");
      updateRec(index, { status: "added", userBookId: userBook.id });
    } catch (err) {
      updateRec(index, {
        status: err.message.includes("already") ? "exists" : "error",
      });
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.search.query(query);
      setSearchResults(res.results);
      setSearchStatus({});
      setSimilarPanels({});

      // Auto-fetch "books like this" for the top few results, so it's
      // visible without an extra click. Fires in the background — the
      // search results render immediately, panels fill in as they resolve.
      res.results.slice(0, 4).forEach((book) => loadSimilar(book));
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }

  async function loadSimilar(book) {
    setSimilarPanels((p) => ({
      ...p,
      [book.id]: { open: true, loading: true, recs: [], addStatus: {} },
    }));
    try {
      const res = await api.ai.similarBooks(
        book.title,
        book.author,
        book.genre,
      );
      setSimilarPanels((p) => ({
        ...p,
        [book.id]: {
          open: true,
          loading: false,
          recs: res.recommendations,
          addStatus: {},
        },
      }));
    } catch {
      setSimilarPanels((p) => ({
        ...p,
        [book.id]: { open: true, loading: false, recs: null, addStatus: {} },
      }));
    }
  }

  function toggleSimilar(book) {
    const existing = similarPanels[book.id];
    if (existing) {
      setSimilarPanels((p) => ({
        ...p,
        [book.id]: { ...existing, open: !existing.open },
      }));
    } else {
      loadSimilar(book);
    }
  }

  async function handleAddSearchResult(book) {
    const current = searchStatus[book.id];
    if (current?.status === "added") {
      navigate(`/app/book/${current.userBookId}`);
      return;
    }
    if (current?.status === "adding" || current?.status === "exists") return;

    const chosenStatus = addStatusChoice[book.id] || "WANT_TO_READ";
    setSearchStatus((s) => ({ ...s, [book.id]: { status: "adding" } }));
    try {
      const { userBook } = await api.library.add(book.id, chosenStatus);
      setSearchStatus((s) => ({
        ...s,
        [book.id]: { status: "added", userBookId: userBook.id },
      }));
    } catch (err) {
      setSearchStatus((s) => ({
        ...s,
        [book.id]: {
          status: err.message.includes("already") ? "exists" : "error",
        },
      }));
    }
  }

  async function handleAddSimilar(sourceBookId, rec, recIndex) {
    setSimilarPanels((p) => ({
      ...p,
      [sourceBookId]: {
        ...p[sourceBookId],
        addStatus: { ...p[sourceBookId].addStatus, [recIndex]: "adding" },
      },
    }));
    try {
      const { results } = await api.search.query(`${rec.title} ${rec.author}`);
      const match = results[0];
      if (!match) throw new Error("No match found");
      await api.library.add(match.id, "WANT_TO_READ");
      setSimilarPanels((p) => ({
        ...p,
        [sourceBookId]: {
          ...p[sourceBookId],
          addStatus: { ...p[sourceBookId].addStatus, [recIndex]: "added" },
        },
      }));
    } catch (err) {
      setSimilarPanels((p) => ({
        ...p,
        [sourceBookId]: {
          ...p[sourceBookId],
          addStatus: {
            ...p[sourceBookId].addStatus,
            [recIndex]: err.message.includes("already") ? "exists" : "error",
          },
        },
      }));
    }
  }

  return (
    <div className="p-8 max-w-4xl">
      <h1 className="font-display text-2xl font-bold mb-8">Discover</h1>

      {/* AI recommendations */}
      <section className="mb-12">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={16} className="text-accent" />
          <h2 className="text-sm font-medium">Because you've been reading</h2>
        </div>

        {recError && (
          <p className="text-sm text-red-600">
            Couldn't load recommendations: {recError}
          </p>
        )}
        {recMessage && <p className="text-sm text-muted-2">{recMessage}</p>}
        {!recs && !recError && (
          <p className="text-sm text-muted">
            Thinking about what you'd like...
          </p>
        )}

        {recs && recs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recs.map((rec, i) => (
              <button
                key={i}
                onClick={() => handleRecClick(rec, i)}
                disabled={rec.status === "adding"}
                className="bg-surface rounded-xl p-4 flex gap-3 text-left hover:ring-2 hover:ring-accent/30 transition-shadow disabled:opacity-70"
              >
                <BookCover book={rec.book || { title: rec.title }} size="sm" />
                <div className="flex flex-col min-w-0">
                  <p className="font-display font-semibold text-sm leading-tight">
                    {rec.title}
                  </p>
                  <p className="text-xs text-muted mb-1.5">{rec.author}</p>
                  <p className="text-xs text-muted leading-relaxed line-clamp-3">
                    {rec.reason}
                  </p>
                  <StatusLabel status={rec.status} />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Manual search */}
      <section>
        <h2 className="text-sm font-medium mb-4">
          Search for a book or author
        </h2>
        <form onSubmit={handleSearch} className="flex gap-2 mb-6">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-2"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title, author, or ISBN"
              className="w-full border border-border rounded-lg pl-9 pr-3 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="bg-accent text-white text-sm px-5 py-2.5 rounded-lg font-medium"
          >
            Search
          </button>
        </form>

        {searching && <p className="text-sm text-muted">Searching...</p>}
        {searchResults && searchResults.length === 0 && !searching && (
          <p className="text-sm text-muted-2">No results found.</p>
        )}

        {searchResults && searchResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {searchResults.map((book) => {
              const panel = similarPanels[book.id];
              const status = searchStatus[book.id];
              const isAdded = status?.status === "added";

              return (
                <div
                  key={book.id}
                  className="flex gap-4 bg-surface rounded-xl p-4"
                >
                  <BookCover book={book} />
                  <div className="flex-1 min-w-0 flex flex-col">
                    <p className="text-sm font-semibold leading-tight">
                      {book.title}
                    </p>
                    <p className="text-xs text-muted-2 mb-1.5">{book.author}</p>

                    {book.description && (
                      <p className="text-[11px] text-muted leading-relaxed mb-2">
                        {book.description}
                        {book.descriptionSource && (
                          <span className="text-muted-2">
                            {" "}
                            — via {book.descriptionSource}
                          </span>
                        )}
                      </p>
                    )}

                    {!isAdded && (
                      <div className="flex gap-1 mb-2 flex-wrap">
                        {STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() =>
                              setAddStatusChoice((s) => ({
                                ...s,
                                [book.id]: opt.value,
                              }))
                            }
                            className={`text-[10px] px-2 py-1 rounded-full border transition-colors ${
                              (addStatusChoice[book.id] || "WANT_TO_READ") ===
                              opt.value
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
                      onClick={() => handleAddSearchResult(book)}
                      disabled={status?.status === "adding"}
                      className="self-start"
                    >
                      <StatusLabel status={status?.status} />
                    </button>

                    <button
                      onClick={() => toggleSimilar(book)}
                      className="flex items-center gap-1 text-[11px] text-muted hover:text-accent mt-2 self-start"
                    >
                      <Wand2 size={11} />
                      {panel?.open ? "Hide similar" : "Books like this"}
                    </button>

                    {panel?.open && (
                      <div className="bg-background rounded-lg p-3 mt-2 flex flex-col gap-2.5">
                        {panel.loading && (
                          <p className="text-xs text-muted">
                            Finding similar books...
                          </p>
                        )}
                        {!panel.loading && panel.recs === null && (
                          <p className="text-xs text-red-600">
                            Couldn't fetch recommendations.
                          </p>
                        )}
                        {!panel.loading &&
                          panel.recs?.map((rec, i) => (
                            <div key={i} className="flex flex-col gap-1">
                              <p className="text-xs font-medium leading-tight">
                                {rec.title}
                              </p>
                              <p className="text-[10px] text-muted-2">
                                {rec.author}
                              </p>
                              <p className="text-[10px] text-muted leading-relaxed">
                                {rec.reason}
                              </p>
                              <button
                                onClick={() =>
                                  handleAddSimilar(book.id, rec, i)
                                }
                                disabled={panel.addStatus[i] === "adding"}
                                className="self-start"
                              >
                                <StatusLabel
                                  status={panel.addStatus[i]}
                                  compact
                                />
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function StatusLabel({ status, compact }) {
  const base = compact ? "text-[10px] mt-0.5" : "text-xs";

  if (status === "added") {
    return (
      <span className={`flex items-center gap-1 text-accent ${base}`}>
        <Check size={compact ? 11 : 13} /> Added — view book
      </span>
    );
  }
  if (status === "exists") {
    return <span className={`text-muted-2 ${base}`}>Already in library</span>;
  }
  if (status === "adding") {
    return <span className={`text-muted-2 ${base}`}>Adding...</span>;
  }
  if (status === "error") {
    return (
      <span className={`text-red-600 ${base}`}>Couldn't add — try again</span>
    );
  }
  return (
    <span className={`flex items-center gap-1 text-muted font-medium ${base}`}>
      <Plus size={compact ? 11 : 13} /> Add to library
    </span>
  );
}

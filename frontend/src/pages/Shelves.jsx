import { useState, useEffect, useCallback } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import { api } from "../lib/api.js";
import ShelfSection from "../components/ShelfSection.jsx";
import LibraryListView from "../components/LibraryListView.jsx";

// Maps a system shelf's name to the status value that keeps them in sync —
// mirrors STATUS_TO_SHELF_NAME on the backend (constants.js).
const SHELF_NAME_TO_STATUS = {
  "Want to Read": "WANT_TO_READ",
  "Currently Reading": "CURRENTLY_READING",
  Read: "READ",
};

export default function Shelves() {
  const [shelves, setShelves] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState("shelves"); // 'shelves' | 'library'

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), // small drag threshold avoids hijacking clicks
    useSensor(KeyboardSensor), // lets keyboard users pick up/move/drop with Space + arrow keys
  );

  const loadShelves = useCallback(async () => {
    try {
      const res = await api.shelves.list();
      setShelves(res.shelves);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadShelves();
  }, [loadShelves]);

  async function handleDragEnd(event) {
    const { active, over } = event;
    if (!over) return;

    const userBookId = active.id;
    const sourceStatus = active.data.current?.sourceStatus;
    const targetShelf = over.data.current?.shelf;
    if (!targetShelf) return;

    // Dropped back on a shelf that already matches the book's status — no-op
    if (
      targetShelf.isSystem &&
      SHELF_NAME_TO_STATUS[targetShelf.name] === sourceStatus
    )
      return;

    // Optimistic update: move the card immediately, reconcile with the
    // server in the background, and roll back on failure.
    const previousShelves = shelves;
    setShelves((current) =>
      moveCardOptimistically(current, userBookId, targetShelf.id),
    );

    try {
      if (targetShelf.isSystem) {
        await api.library.update(userBookId, {
          status: SHELF_NAME_TO_STATUS[targetShelf.name],
        });
      } else {
        await api.library.addToShelf(userBookId, targetShelf.id);
      }
      loadShelves(); // reconcile with the server's actual state (progress, counts, etc.)
    } catch (err) {
      setShelves(previousShelves); // roll back on failure
      setError(err.message);
    }
  }

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <h1 className="font-display text-2xl font-bold">Your library</h1>

        <div className="flex gap-1 bg-surface rounded-lg p-1">
          <button
            onClick={() => setView("shelves")}
            className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
              view === "shelves" ? "bg-background shadow-sm" : "text-muted"
            }`}
          >
            Shelves
          </button>
          <button
            onClick={() => setView("library")}
            className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
              view === "library" ? "bg-background shadow-sm" : "text-muted"
            }`}
          >
            All books
          </button>
        </div>
      </div>

      {view === "library" && <LibraryListView />}

      {view === "shelves" && (
        <>
          {error && (
            <p className="text-sm text-red-600">
              Couldn't load your shelves: {error}
            </p>
          )}
          {!error && !shelves && (
            <p className="text-sm text-muted">Loading your shelves...</p>
          )}
          {shelves && (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <div className="flex flex-col gap-10">
                {shelves.map((shelf) => (
                  <ShelfSection key={shelf.id} shelf={shelf} />
                ))}
              </div>
            </DndContext>
          )}
        </>
      )}
    </div>
  );
}

// For a system-shelf drop, move the card to the shelf matching the new
// status. For a custom-shelf drop, add the card there without removing it
// from its current shelf (since custom shelves are additive tags).
function moveCardOptimistically(shelves, userBookId, targetShelfId) {
  let movedEntry = null;
  const targetShelf = shelves.find((s) => s.id === targetShelfId);

  const withoutCard = shelves.map((shelf) => {
    const found = shelf.books.find((b) => b.userBookId === userBookId);
    if (found && shelf.isSystem) movedEntry = found;
    return shelf.isSystem
      ? {
          ...shelf,
          books: shelf.books.filter((b) => b.userBookId !== userBookId),
        }
      : shelf;
  });

  if (!movedEntry || !targetShelf?.isSystem) {
    // Custom-shelf drop, or nothing found to move — just leave state as-is
    // and let the background reload reconcile it.
    return shelves;
  }

  return withoutCard.map((shelf) =>
    shelf.id === targetShelfId
      ? { ...shelf, books: [movedEntry, ...shelf.books] }
      : shelf,
  );
}

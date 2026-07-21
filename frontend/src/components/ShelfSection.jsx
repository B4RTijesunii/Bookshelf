import { useDroppable } from "@dnd-kit/core";
import DraggableBookCard from "./DraggableBookCard.jsx";

// One shelf: a droppable zone containing draggable book cards. Highlights
// with the accent color while something is being dragged over it, so the
// drop target is always visually obvious.
export default function ShelfSection({ shelf }) {
  const { setNodeRef, isOver } = useDroppable({
    id: shelf.id,
    data: { shelf },
  });

  return (
    <section>
      <div className="flex items-baseline gap-2 mb-4">
        <h2 className="font-display text-lg font-semibold">{shelf.name}</h2>
        <span className="text-xs text-muted-2">{shelf.books.length}</span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex flex-wrap gap-5 min-h-40 p-4 rounded-xl transition-colors ${
          isOver ? "bg-accent/5 ring-2 ring-accent/40" : "bg-surface"
        }`}
      >
        {shelf.books.length === 0 && (
          <p className="text-sm text-muted-2 self-center px-2">
            {shelf.isSystem
              ? "Nothing here yet — drag a book over, or add one from Discover."
              : "No books on this shelf yet."}
          </p>
        )}
        {shelf.books.map((entry) => (
          <DraggableBookCard key={entry.userBookId} entry={entry} />
        ))}
      </div>
    </section>
  );
}

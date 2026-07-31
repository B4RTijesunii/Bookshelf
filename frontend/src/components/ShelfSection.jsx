import { useDroppable } from "@dnd-kit/core";
import DraggableBookCard from "./DraggableBookCard.jsx";

// One shelf: a droppable zone containing draggable book cards. Sits
// directly on the page background rather than in a boxed container, so a
// shelf with few books doesn't read as "mostly empty gray box" — the
// background only appears as a highlight while something is being
// dragged over it, making the drop target obvious right when it matters.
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
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-xl transition-colors p-3 -m-3 ${
          isOver ? "bg-accent/5 ring-2 ring-accent/40" : ""
        }`}
      >
        {shelf.books.length === 0 && (
          <p className="text-sm text-muted-2 py-6 col-span-full">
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

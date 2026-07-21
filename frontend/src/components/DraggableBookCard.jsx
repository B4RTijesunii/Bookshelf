import { useDraggable } from "@dnd-kit/core";
import { Link } from "react-router-dom";
import BookCover from "./BookCover.jsx";

// A single draggable book entry within a shelf: cover + title/author below.
// Keyboard users can pick this up with Space/Enter (dnd-kit's built-in
// keyboard sensor) and move it with arrow keys — no mouse required.
export default function DraggableBookCard({ entry }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: entry.userBookId,
      data: { sourceStatus: entry.status },
    });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 20,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`w-24 flex flex-col gap-2 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <Link to={`/app/book/${entry.userBookId}`} className="contents">
        <BookCover
          book={entry.book}
          currentPage={entry.currentPage}
          status={entry.status}
        />
        <div>
          <p className="text-xs font-medium leading-tight line-clamp-2">
            {entry.book.title}
          </p>
          {entry.status === "CURRENTLY_READING" && entry.book.pageCount && (
            <p className="text-[10px] text-muted mt-0.5">
              {Math.round((entry.currentPage / entry.book.pageCount) * 100)}%
              done
            </p>
          )}
          {entry.status === "READ" && entry.rating && (
            <p className="text-[10px] text-accent mt-0.5">
              {"★".repeat(entry.rating)}
            </p>
          )}
        </div>
      </Link>
    </div>
  );
}

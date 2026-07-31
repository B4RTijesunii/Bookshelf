import { useDraggable } from "@dnd-kit/core";
import { Link } from "react-router-dom";
import BookEntryCard from "./BookEntryCard.jsx";

// Draggable wrapper around the shared card layout. Keyboard users can pick
// this up with Space/Enter (dnd-kit's built-in keyboard sensor) and move
// it with arrow keys — no mouse required.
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
      className={`cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <Link to={`/app/book/${entry.userBookId}`} className="contents">
        <BookEntryCard entry={entry} />
      </Link>
    </div>
  );
}

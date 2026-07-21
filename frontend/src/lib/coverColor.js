// Deterministic per-book cover styling — used whenever a book has no real
// coverUrl, so the shelf never looks broken/blank. Same book always gets
// the same color and resting tilt, rather than random-per-render.
//
// IMPORTANT: these class names are written out in full (not built via
// template-string concatenation) because Tailwind's build-time scanner
// only detects complete, literal class name strings in source files —
// a dynamically-assembled "bg-" + colorName would never be picked up.
const COVER_COLOR_CLASSES = [
  "bg-cover-navy",
  "bg-cover-oxblood",
  "bg-cover-forest",
  "bg-cover-plum",
  "bg-cover-slate",
  "bg-cover-clay",
];

const TILTS = [-1.5, -0.5, 0, 0.75, 1.5]; // degrees — subtle resting lean, like books actually on a shelf

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getCoverStyle(title) {
  const hash = hashString(title || "untitled");
  return {
    colorClass: COVER_COLOR_CLASSES[hash % COVER_COLOR_CLASSES.length],
    tiltDeg: TILTS[hash % TILTS.length],
  };
}

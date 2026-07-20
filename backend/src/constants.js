// Single source of truth for reading status values, since SQLite (unlike
// Postgres) has no native enum type — Prisma stores these as plain strings.
// Import this anywhere you'd otherwise hardcode the status string.

export const READING_STATUS = {
  WANT_TO_READ: "WANT_TO_READ",
  CURRENTLY_READING: "CURRENTLY_READING",
  READ: "READ",
  DID_NOT_FINISH: "DID_NOT_FINISH",
};

export const READING_STATUS_VALUES = Object.values(READING_STATUS);

export function isValidReadingStatus(value) {
  return READING_STATUS_VALUES.includes(value);
}

// The 3 status values that map 1:1 to a default system shelf. Used both
// when seeding guest data and when a status change needs to move a book
// to the matching shelf.
export const STATUS_TO_SHELF_NAME = {
  WANT_TO_READ: "Want to Read",
  CURRENTLY_READING: "Currently Reading",
  READ: "Read",
};

import { prisma } from "./prisma.js";

// Every new user (real or guest) gets these 3 shelves. They're marked
// isSystem so the frontend knows not to let users rename/delete them,
// and so status changes on a UserBook can keep the right shelf in sync.
const DEFAULT_SHELVES = ["Want to Read", "Currently Reading", "Read"];

export async function createDefaultShelves(userId) {
  await prisma.shelf.createMany({
    data: DEFAULT_SHELVES.map((name, i) => ({
      userId,
      name,
      isSystem: true,
      sortOrder: i,
    })),
  });
}

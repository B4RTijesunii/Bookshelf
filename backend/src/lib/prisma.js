import { PrismaClient } from "@prisma/client";

// A single shared instance — importing this everywhere avoids opening a new
// database connection per request/module.
export const prisma = new PrismaClient();

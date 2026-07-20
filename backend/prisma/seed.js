import "dotenv/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PrismaClient } from "@prisma/client";

const __dirname = dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();

async function main() {
  const raw = readFileSync(join(__dirname, "seed-data.json"), "utf-8");
  const books = JSON.parse(raw);

  console.log(`Seeding ${books.length} books...`);

  for (const book of books) {
    // upsert on isbn so re-running the seed never creates duplicates
    await prisma.book.upsert({
      where: { isbn: book.isbn },
      update: book,
      create: book,
    });
  }

  const count = await prisma.book.count();
  console.log(`Done. ${count} books now in the database.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

-- AlterTable
ALTER TABLE "books" ADD COLUMN     "descriptionSource" TEXT;

-- CreateTable
CREATE TABLE "ai_cache" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_cache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_cache_userId_type_cacheKey_key" ON "ai_cache"("userId", "type", "cacheKey");

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "descriptionEs" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "descriptionRu" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nameEs" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nameRu" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'IL',
ADD COLUMN     "region" TEXT,
ADD COLUMN     "shippingService" TEXT,
ADD COLUMN     "weightGrams" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "descriptionEs" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "descriptionRu" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nameEs" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nameRu" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "weightGrams" INTEGER NOT NULL DEFAULT 100;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totpLastStep" INTEGER,
ADD COLUMN     "totpSecret" TEXT;

-- CreateTable
CREATE TABLE "LoginChallenge" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "next" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LoginChallenge_tokenHash_key" ON "LoginChallenge"("tokenHash");

-- CreateIndex
CREATE INDEX "LoginChallenge_userId_idx" ON "LoginChallenge"("userId");

-- AddForeignKey
ALTER TABLE "LoginChallenge" ADD CONSTRAINT "LoginChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

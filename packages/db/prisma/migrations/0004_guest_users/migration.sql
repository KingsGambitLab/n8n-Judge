-- Guests: accounts minted by /try so someone can walk one case without signing up.
--
-- A guest is a real user row because every guarded route checks for one — a
-- session with a `User.id`, then `Session.userId` ownership. The flag is what
-- separates portfolio traffic from a cohort afterwards (cleanup, and any later
-- analytics filter); the address carries the same marker so cleanup needs no join.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "User_isGuest_idx" ON "User"("isGuest");

-- Tes Awal moved from PHQ-8 + GAD-7 to SRQ-20. Old results cannot be converted, so the table is rebuilt empty.
DROP TABLE "Screening";

-- CreateTable
CREATE TABLE "Screening" (
    "bookingId" TEXT NOT NULL PRIMARY KEY,
    "answers" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "urgent" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Screening_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

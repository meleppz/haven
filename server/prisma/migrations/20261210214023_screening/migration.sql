-- CreateTable
CREATE TABLE "Screening" (
    "bookingId" TEXT NOT NULL PRIMARY KEY,
    "answers" TEXT NOT NULL,
    "depression" INTEGER NOT NULL,
    "anxiety" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Screening_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

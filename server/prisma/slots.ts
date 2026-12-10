// `npm run db:slots`: adds missing slots for the next 14 days (and one soon, in demo mode) without wiping anything.
import { prisma } from "../src/db.js";
import { topUpSlots } from "../src/services/slot-topup.js";

topUpSlots()
  .then((n) => console.log(`Added ${n} slots.`))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

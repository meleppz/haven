// Keeps the demo bookable however old the database is: the seed only creates 14 days of slots from the day it ran.
// Adds what is missing and never deletes or changes anything, so it is safe to run repeatedly.
import { config } from "../config.js";
import { prisma } from "../db.js";
import { addDays, addMinutes, isWeekend, MIN_MS, wibDayStart } from "../lib/time.js";
import { EXPERTS } from "../seed/index.js";
import { clock } from "../sim/clock.js";

const DAYS_AHEAD = 14;
const QUARTER = 15 * MIN_MS;
const SOON_HOURS = 2;

/**
 * Fills each seeded expert's weekly hours for today + 14 days. In demo mode every expert also gets a free slot within
 * the next 2 hours (at a quarter hour), so a session can be booked, paid and joined right away.
 */
export async function topUpSlots() {
  const now = clock.now();
  const experts = await prisma.expert.findMany();
  let added = 0;

  for (const expert of experts) {
    const plan = EXPERTS.find((e) => e.name === expert.name);
    if (!plan) continue;
    const existing = await prisma.slot.findMany({ where: { expertId: expert.id, endAt: { gt: now } } });
    // 60-minute slots (BR-06) of one expert must not overlap.
    const isFree = (start: Date) => !existing.some((s) => start < s.endAt && addMinutes(start, 60) > s.startAt);
    const add = async (startAt: Date) => {
      existing.push(await prisma.slot.create({ data: { expertId: expert.id, startAt, endAt: addMinutes(startAt, 60) } }));
      added += 1;
    };

    for (let d = 0; d <= DAYS_AHEAD; d++) {
      const day = addDays(wibDayStart(now), d);
      for (const h of isWeekend(addMinutes(day, 12 * 60)) ? plan.weekend : plan.weekday) {
        const startAt = addMinutes(day, h * 60);
        if (startAt > now && isFree(startAt)) await add(startAt);
      }
    }

    const soonLimit = addMinutes(now, SOON_HOURS * 60);
    if (config.demoMode && !existing.some((s) => s.status === "AVAILABLE" && s.startAt > now && s.startAt <= soonLimit)) {
      // First quarter hour at least 5 minutes away that does not collide with another slot.
      for (let t = Math.ceil((now.getTime() + 5 * MIN_MS) / QUARTER) * QUARTER; t <= soonLimit.getTime(); t += QUARTER) {
        if (!isFree(new Date(t))) continue;
        await add(new Date(t));
        break;
      }
    }
  }
  return added;
}

// BR-23 Tes Awal (revision after the Phase 6 review): a short self-screening that must be filled before a session.
// SRQ-20 (WHO), Indonesian wording as printed in Prasetio, Triwahyuni & Prathama, Jurnal Psikologi 49(1), 2022
// (https://jurnal.ugm.ac.id/jpsi/article/view/69782). Kept verbatim, including "Saudara".
// Yes = 1, last 30 days, cut-off >= 6 (as used in Riskesdas). It is a screening, never a diagnosis.
import { prisma } from "../db.js";
import { conflict, forbidden, notFound } from "../lib/errors.js";
import { clock } from "../sim/clock.js";

export const SCREENING = {
  prompt: "Dalam 30 hari terakhir:",
  options: ["Tidak", "Ya"], // scored 0 / 1
  urgentIndex: 16, // item 17: thoughts of ending one's life -> crisis help is shown at once
  questions: [
    "Apakah Saudara sering mengalami sakit kepala?",
    "Apakah nafsu makan Saudara menurun?",
    "Apakah Saudara tidak bisa tidur nyenyak?",
    "Apakah Saudara mudah merasa takut?",
    "Apakah tangan Saudara gemetar?",
    "Apakah Saudara merasa cemas/tegang/khawatir?",
    "Apakah pencernaan Saudara buruk?",
    "Apakah Saudara mengalami kesulitan untuk berpikir jernih?",
    "Apakah Saudara merasa tidak bahagia?",
    "Apakah Saudara lebih sering menangis dari biasanya?",
    "Apakah Saudara sulit menikmati kegiatan sehari-hari?",
    "Apakah Saudara merasa kesulitan untuk mengambil keputusan?",
    "Apakah hasil kerja sehari-hari Saudara memburuk?",
    "Apakah Saudara kehilangan minat untuk melakukan hal yang bermanfaat dalam hidup?",
    "Apakah Saudara kehilangan minat untuk melakukan berbagai macam hal?",
    "Apakah Saudara merasa sebagai orang yang tidak berharga?",
    "Apakah Saudara memiliki pemikiran untuk mengakhiri hidup?",
    "Apakah Saudara merasa lelah sepanjang waktu?",
    "Apakah Saudara merasakan perasaan tidak nyaman di perut?",
    "Apakah Saudara mudah merasa lelah?",
  ],
};

const CUT_OFF = 6;

export const screeningDto = (s: { score: number; urgent: boolean; createdAt: Date }) => ({
  score: s.score,
  max: SCREENING.questions.length,
  flagged: s.score >= CUT_OFF,
  urgent: s.urgent,
  completedAt: s.createdAt.toISOString(),
});

/** One screening per booking, by its owner, after payment and before the session is over. */
export async function submitScreening(clientId: string, bookingId: string, answers: number[]) {
  const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: { screening: true } });
  if (!b) throw notFound("Pemesanan");
  if (b.clientId !== clientId) throw forbidden("NOT_OWNER", "Pemesanan ini bukan milikmu.");
  if (b.status !== "PAID" && b.status !== "IN_SESSION") throw forbidden("NOT_PAID", "Tes awal bisa diisi untuk jadwal yang sudah dibayar.");
  if (b.screening) throw conflict("ALREADY_SCREENED", "Tes awal untuk sesi ini sudah kamu isi.");
  const row = await prisma.screening.create({
    data: {
      bookingId,
      answers: JSON.stringify(answers),
      score: answers.reduce((t, n) => t + n, 0),
      urgent: answers[SCREENING.urgentIndex] === 1,
      createdAt: clock.now(),
    },
  });
  return screeningDto(row);
}

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

// BR-23 Tes Awal. Questions, scoring and level names all come from the server; the app only displays them.

export type ScreeningResult = { score: number; max: number; flagged: boolean; urgent: boolean; completedAt: string };
export type Questionnaire = { prompt: string; options: string[]; questions: string[]; urgentIndex: number };

export const useQuestionnaire = () => useQuery({ queryKey: ["screening"], queryFn: () => api<Questionnaire>("/screening"), staleTime: Infinity });

export const submitScreening = (bookingId: string, answers: number[]) =>
  api<ScreeningResult>(`/bookings/${bookingId}/screening`, { body: { answers, consent: true } });

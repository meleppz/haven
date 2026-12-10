import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bookingKey, useBooking } from "@/api/bookings";
import { submitScreening, useQuestionnaire } from "@/api/screening";
import { Button, Card, Checkbox, ErrorState, Header, Mascot, Radio, Skeleton, Text, useToast } from "@/components";
import { errorMessage } from "@/features/auth/errors";
import { CrisisHelp } from "@/features/sessions/CrisisHelp";
import { ScreeningScores } from "@/features/sessions/ScreeningScores";
import { colors, fontFamily, layout } from "@/theme";

// Tes Awal (BR-23, added after the Phase 6 review; no Figma frame, composed from existing components).
// Intro with consent -> one question per step -> result. A filled booking opens straight on the result.
export default function TesAwal() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const id = String(bookingId);
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const booking = useBooking(id);
  const quiz = useQuestionnaire();
  const [consent, setConsent] = useState(false);
  const [index, setIndex] = useState<number | null>(null); // null = intro
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [busy, setBusy] = useState(false);

  const result = booking.data?.screening;
  const total = quiz.data?.questions.length ?? 0;
  const asking = !result && index !== null;
  const answer = index === null ? undefined : answers[index];
  const last = index === total - 1;

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/sessions"));
  const back = () => (asking ? setIndex(index === 0 ? null : index! - 1) : leave());

  const next = async () => {
    if (!last) return setIndex(index! + 1);
    setBusy(true);
    try {
      await submitScreening(id, answers as number[]);
      void qc.invalidateQueries({ queryKey: ["bookings"] }); // the lists
      await qc.invalidateQueries({ queryKey: bookingKey(id) }); // this screen switches to the result
    } catch (err) {
      toast.show({ kind: "danger", title: "Jawaban belum terkirim", body: errorMessage(err, "Coba lagi sebentar ya.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface.page }}>
      <Header title="Tes Awal" onBack={back} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: layout.pagePadding, paddingBottom: insets.bottom + 24, gap: 16 }}>
        {booking.isPending || quiz.isPending ? (
          <View style={{ gap: 16 }}>
            <Skeleton height={140} rounded={16} />
            <Skeleton height={44} />
            <Skeleton height={44} />
          </View>
        ) : booking.isError || quiz.isError ? (
          <ErrorState
            message={errorMessage(booking.error ?? quiz.error, "Tes belum bisa dimuat.")}
            onRetry={() => void Promise.all([booking.refetch(), quiz.refetch()])}
          />
        ) : result ? (
          <>
            <View style={styles.center}>
              <Mascot name="happySmall" size={140} />
              <Text variant="h2" color={colors.text.brandStrong} style={styles.centerText}>
                Terima kasih sudah mengisi
              </Text>
              <Text variant="bodyM" color={colors.text.secondary} style={styles.centerText}>
                Psikologmu akan membacanya sebelum sesi. Ini gambaran awal, bukan diagnosis.
              </Text>
            </View>
            <ScreeningScores result={result} />
            <Button label="Lihat Jadwal" onPress={() => router.dismissTo("/sessions")} />
          </>
        ) : index === null ? (
          <>
            <View style={styles.center}>
              <Mascot name="wave" size={160} />
              <Text variant="h2" color={colors.text.brandStrong} style={styles.centerText}>
                Kenalan dulu sebelum sesi
              </Text>
              <Text variant="bodyM" color={colors.text.secondary} style={styles.centerText}>
                Ada {total} pertanyaan singkat, sekitar 5 menit. Wajib diisi sebelum masuk sesi, supaya psikologmu punya gambaran awal. Tidak ada
                jawaban benar atau salah, dan ini bukan diagnosis.
              </Text>
            </View>
            <Checkbox label="Aku setuju hasil tes ini dibagikan ke psikologku." selected={consent} onPress={() => setConsent(!consent)} />
            <Button label="Mulai" disabled={!consent} onPress={() => setIndex(0)} />
          </>
        ) : (
          <>
            <View style={{ gap: 8 }} accessibilityLabel={`Pertanyaan ${index + 1} dari ${total}`}>
              <Text variant="bodyS" color={colors.text.secondary}>
                Pertanyaan {index + 1} dari {total}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${((index + 1) / total) * 100}%` }]} />
              </View>
            </View>
            <Card>
              <Text variant="bodyS" color={colors.text.secondary}>
                {quiz.data.prompt}
              </Text>
              <Text variant="h3" color={colors.text.brandStrong} style={{ fontFamily: fontFamily.bodySemibold }}>
                {quiz.data.questions[index]}
              </Text>
              {quiz.data.options.map((label, value) => (
                <Radio
                  key={label}
                  label={label}
                  selected={answer === value}
                  onPress={() => setAnswers((a) => Object.assign([...a], { [index]: value }))}
                />
              ))}
            </Card>
            {index === quiz.data.urgentIndex && answer === 1 ? <CrisisHelp /> : null}
            <Button label={last ? "Selesai" : "Lanjut"} disabled={answer === undefined} loading={busy} onPress={() => void next()} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", gap: 12 },
  centerText: { textAlign: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface.muted, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.action.primary },
});

import { View } from "react-native";
import type { ScreeningResult } from "@/api/screening";
import { StatTile, Text } from "@/components";
import { colors } from "@/theme";
import { CrisisHelp } from "./CrisisHelp";

/** Gentle summary of the Tes Awal (BR-23). The server decides `flagged` and `urgent`. */
export function ScreeningScores({ result }: { result: ScreeningResult }) {
  return (
    <View style={{ gap: 12 }}>
      {result.urgent ? <CrisisHelp /> : null}
      <StatTile value={`${result.score} dari ${result.max}`} label="Jawaban Ya" />
      <Text variant="bodyS" color={colors.text.secondary} style={{ textAlign: "center" }}>
        {result.flagged
          ? "Ada beberapa hal yang perlu diperhatikan. Ceritakan lebih lanjut di sesi nanti ya."
          : "Belum terlihat tanda yang menonjol. Kamu tetap bisa cerita apa saja di sesi nanti."}
      </Text>
    </View>
  );
}

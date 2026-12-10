import { Linking, StyleSheet, View } from "react-native";
import { Button, Text } from "@/components";
import { colors, fontFamily } from "@/theme";

// Shown when item 17 of the SRQ-20 is "Ya" (BR-23). Contact as published on https://healing119.id (Kemenkes).
export function CrisisHelp() {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text variant="bodyM" color={colors.text.danger} style={{ fontFamily: fontFamily.bodyBold }}>
        Kamu tidak sendirian
      </Text>
      <Text variant="bodyS" color={colors.text.brandStrong}>
        Kalau pikiran untuk mengakhiri hidup sedang terasa berat, jangan tunggu jadwal sesi. Hubungi 119 ext. 8, layanan hotline Kementerian
        Kesehatan, atau minta orang terdekat menemanimu sekarang.
      </Text>
      <Button label="Telepon 119 (ext. 8)" variant="danger" onPress={() => void Linking.openURL("tel:119")} />
      <Button label="Buka healing119.id" variant="dangerOutline" onPress={() => void Linking.openURL("https://healing119.id")} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.text.danger, backgroundColor: colors.surface.card },
});

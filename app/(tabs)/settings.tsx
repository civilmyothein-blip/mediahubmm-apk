import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { BrandMark, MEDIAHUB, ScreenHeader, StatusPill } from "@/components/mediahub/ui";

export default function SettingsScreen() {
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Settings" subtitle="MediaHubMM ကို စီမံရန်" />
        <View style={styles.brandCard}><BrandMark /><Text style={styles.brandTitle}>Myanmar creator studio</Text><Text style={styles.brandCopy}>Play Store မတင်ဘဲ personal-use APK အဖြစ် အသုံးပြုရန် တည်ဆောက်ထားသည်။</Text><StatusPill label="PRIVATE BUILD" tone="cyan" /></View>
        <Text style={styles.section}>APP WORKFLOW</Text>
        <View style={styles.card}><Row label="AI recap script" value="Ready" /><Row label="Myanmar subtitles" value="Ready" /><Row label="Voice-over timing" value="Beta" /><Row label="Native video export" value="Next phase" /></View>
        <Text style={styles.section}>DATA & STORAGE</Text>
        <View style={styles.card}><Row label="Project records" value="Cloud database" /><Row label="Media files" value="Private storage" /><Row label="API keys" value="Server only" /></View>
        <Text style={styles.note}>Android APK ကို Dashboard ရဲ့ Personal Use build action ကနေ ထုတ်ယူနိုင်ပါတယ်။ Source နဲ့ project state ကို checkpoint ထားပြီးမှ build လုပ်ပါ။</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) { return <View style={styles.row}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.rowValue}>{value}</Text></View>; }

const styles = StyleSheet.create({
  content: { paddingBottom: 34 },
  brandCard: { marginHorizontal: 20, padding: 20, borderRadius: 22, backgroundColor: "#24171D", borderColor: "#4E2A32", borderWidth: 1 },
  brandTitle: { color: MEDIAHUB.text, fontSize: 19, fontWeight: "800", marginTop: 28 },
  brandCopy: { color: "#D8BFC3", fontSize: 13, lineHeight: 20, marginTop: 7, marginBottom: 16 },
  section: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  card: { marginHorizontal: 20, borderRadius: 18, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, paddingHorizontal: 15 },
  row: { minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomColor: MEDIAHUB.border, borderBottomWidth: 1 },
  rowLabel: { color: MEDIAHUB.text, fontSize: 13 },
  rowValue: { color: MEDIAHUB.muted, fontSize: 12 },
  note: { color: "#626976", fontSize: 12, lineHeight: 18, textAlign: "center", paddingHorizontal: 30, marginTop: 22 },
});

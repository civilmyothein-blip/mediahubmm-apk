import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, StatusPill } from "@/components/mediahub/ui";

export default function ShortsScreen() {
  const [ratio, setRatio] = useState("9:16");
  const [duration, setDuration] = useState("60 sec");
  const [notice, setNotice] = useState("");
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Long to Short" subtitle="ရှည်တဲ့ video ကို short အဖြစ် ခွဲပါ" right={<StatusPill label="STEP 04" tone="red" />} />
        <View style={styles.preview}><View style={styles.previewBox}><Text style={styles.previewText}>SOURCE VIDEO</Text><Text style={styles.play}>▶</Text></View><View style={styles.timeline}><View style={styles.timelineFill} /></View><View style={styles.timelineLabels}><Text style={styles.meta}>00:00</Text><Text style={styles.meta}>12:48</Text></View></View>
        <View style={styles.card}><Text style={styles.label}>OUTPUT FORMAT</Text><Text style={styles.cardTitle}>ဘယ်လို export လုပ်မလဲ?</Text><View style={styles.optionRow}>{["9:16", "1:1", "16:9"].map((item) => <Text key={item} onPress={() => setRatio(item)} style={[styles.option, ratio === item && styles.optionSelected]}>{item}</Text>)}</View><Text style={styles.label}>MAX DURATION</Text><View style={styles.optionRow}>{["30 sec", "60 sec", "90 sec"].map((item) => <Text key={item} onPress={() => setDuration(item)} style={[styles.option, duration === item && styles.optionSelected]}>{item}</Text>)}</View><PrimaryButton label="Create short clip" icon="content-cut" onPress={() => setNotice(`${ratio} format · ${duration} short clip job ကို စတင်ထားပါတယ်။`)} />{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View>
        <View style={styles.tip}><Text style={styles.tipTitle}>Smart highlight</Text><Text style={styles.tipText}>နောက်တစ်ဆင့်မှာ AI က အရေးကြီးတဲ့ scene တွေကို ရွေးပေးပြီး hook caption ထည့်ပေးနိုင်မယ်။</Text></View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  preview: { marginHorizontal: 20, borderRadius: 22, padding: 14, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1 },
  previewBox: { height: 180, borderRadius: 15, backgroundColor: "#25212A", alignItems: "center", justifyContent: "center" },
  previewText: { color: "#625B68", fontSize: 12, fontWeight: "800", letterSpacing: 1.2 },
  play: { color: MEDIAHUB.red, fontSize: 25, marginTop: 8 },
  timeline: { height: 6, borderRadius: 4, backgroundColor: "#30333D", marginTop: 16, overflow: "hidden" },
  timelineFill: { width: "38%", height: "100%", backgroundColor: MEDIAHUB.red },
  timelineLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 7 },
  meta: { color: MEDIAHUB.muted, fontSize: 10 },
  card: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, padding: 18, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, gap: 13 },
  label: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  cardTitle: { color: MEDIAHUB.text, fontSize: 17, fontWeight: "800" },
  optionRow: { flexDirection: "row", gap: 9 },
  option: { flex: 1, textAlign: "center", color: MEDIAHUB.muted, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 12, paddingVertical: 12, fontSize: 12, fontWeight: "700" },
  optionSelected: { color: MEDIAHUB.text, backgroundColor: MEDIAHUB.redSoft, borderColor: MEDIAHUB.red },
  notice: { color: MEDIAHUB.cyan, fontSize: 12, lineHeight: 18 },
  tip: { marginHorizontal: 20, marginTop: 14, borderRadius: 18, padding: 16, backgroundColor: "#24171D", borderColor: "#4E2A32", borderWidth: 1 },
  tipTitle: { color: "#FFB1B4", fontSize: 14, fontWeight: "800" },
  tipText: { color: "#D8BFC3", fontSize: 12, lineHeight: 18, marginTop: 5 },
});

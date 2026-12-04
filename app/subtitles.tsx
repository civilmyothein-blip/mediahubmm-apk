import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, SecondaryButton, StatusPill } from "@/components/mediahub/ui";

export default function SubtitlesScreen() {
  const [text, setText] = useState("ဒီဇာတ်လမ်းက လူတစ်ယောက်ရဲ့ ရွေးချယ်မှုတွေက ဘဝကို ဘယ်လိုပြောင်းလဲစေနိုင်သလဲဆိုတာ ပြသထားပါတယ်။");
  const [notice, setNotice] = useState("");
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Subtitle Studio" subtitle="မြန်မာစာတန်းထိုးကို ပြင်ဆင်ပါ" right={<StatusPill label="STEP 02" tone="cyan" />} />
        <View style={styles.preview}><View style={styles.previewFrame}><Text style={styles.previewVideo}>VIDEO PREVIEW</Text><View style={styles.caption}><Text style={styles.captionText}>{text || "Subtitle preview"}</Text></View></View><Text style={styles.previewMeta}>Myanmar · Bottom center · Outline enabled</Text></View>
        <View style={styles.card}><Text style={styles.label}>SUBTITLE TEXT</Text><TextInput value={text} onChangeText={setText} multiline placeholder="မြန်မာစာတန်းထိုး စာသား" placeholderTextColor={MEDIAHUB.muted} style={styles.input} /><View style={styles.optionRow}><Option label="Font" value="Myanmar Sans" /><Option label="Size" value="Medium" /><Option label="Color" value="White" /></View><PrimaryButton label="Save subtitle track" icon="save" onPress={() => setNotice("Subtitle track သိမ်းပြီးပါပြီ။ SRT export အတွက် အဆင်သင့်ဖြစ်ပါပြီ။")} />{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View>
        <View style={styles.card}><Text style={styles.label}>EXPORT</Text><Text style={styles.cardTitle}>ဒီ project ကို ဘယ်လိုသုံးမလဲ?</Text><Text style={styles.cardText}>SRT file ကို သီးခြားသိမ်းနိုင်ပြီး နောက်ပိုင်း final video render မှာ styled subtitle အဖြစ် ထည့်နိုင်ပါတယ်။</Text><SecondaryButton label="Export .srt" icon="file-download" onPress={() => setNotice("SRT export job ကို စတင်ထားပါတယ်။")} /></View>
      </ScrollView>
    </ScreenContainer>
  );
}

function Option({ label, value }: { label: string; value: string }) { return <View style={styles.option}><Text style={styles.optionLabel}>{label}</Text><Text style={styles.optionValue}>{value}</Text></View>; }

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  preview: { marginHorizontal: 20, borderRadius: 22, padding: 12, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1 },
  previewFrame: { height: 190, borderRadius: 15, backgroundColor: "#25212A", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  previewVideo: { color: "#625B68", fontSize: 12, fontWeight: "800", letterSpacing: 1.4 },
  caption: { position: "absolute", bottom: 15, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#000000AA", maxWidth: "90%" },
  captionText: { color: "#FFFFFF", fontSize: 13, lineHeight: 19, textAlign: "center" },
  previewMeta: { color: MEDIAHUB.muted, fontSize: 11, marginTop: 10 },
  card: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, padding: 18, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, gap: 12 },
  label: { color: MEDIAHUB.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  input: { minHeight: 120, color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 14, padding: 13, fontSize: 14, lineHeight: 23, textAlignVertical: "top" },
  optionRow: { flexDirection: "row", gap: 8 },
  option: { flex: 1, backgroundColor: MEDIAHUB.surfaceAlt, borderRadius: 12, padding: 10 },
  optionLabel: { color: MEDIAHUB.muted, fontSize: 10 },
  optionValue: { color: MEDIAHUB.text, fontSize: 12, fontWeight: "700", marginTop: 4 },
  cardTitle: { color: MEDIAHUB.text, fontSize: 17, fontWeight: "800" },
  cardText: { color: MEDIAHUB.muted, fontSize: 13, lineHeight: 19 },
  notice: { color: MEDIAHUB.cyan, fontSize: 12, lineHeight: 18 },
});

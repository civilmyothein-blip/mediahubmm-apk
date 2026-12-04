import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, StatusPill } from "@/components/mediahub/ui";

export default function StoryMotionScreen() {
  const [prompt, setPrompt] = useState("မိုးရွာတဲ့ညမှာ အိမ်ပြန်လာတဲ့ လူငယ်တစ်ယောက်က လျှို့ဝှက်စာတစ်စောင်ကို တွေ့ရှိသွားတဲ့ ဇာတ်လမ်း");
  const [notice, setNotice] = useState("");
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Story Motion" subtitle="Script ကနေ scene card ဖန်တီးပါ" right={<StatusPill label="AI STORY" tone="cyan" />} />
        <View style={styles.card}><Text style={styles.label}>YOUR STORY IDEA</Text><TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="ဇာတ်လမ်းအကြောင်းရေးပါ..." placeholderTextColor={MEDIAHUB.muted} style={styles.input} /><PrimaryButton label="Build story scenes" icon="auto-awesome" onPress={() => setNotice("Scene plan ကို ဖန်တီးထားပါတယ်။")}/>{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View>
        <Text style={styles.section}>SCENE PLAN</Text>
        <Scene number="01" title="The discovery" copy="မိုးရေစက်တွေကြားက စာအိတ်တစ်အိတ်ကို တွေ့ရှိတဲ့အချိန်။" tone="red" />
        <Scene number="02" title="A hidden truth" copy="စာထဲမှာ အတိတ်က မပြောရသေးတဲ့ အကြောင်းအရာတွေ ပါနေတယ်။" tone="cyan" />
        <Scene number="03" title="The choice" copy="အမှန်တရားကို လိုက်ရှာမလား၊ သာမန်ဘဝကို ပြန်သွားမလား။" tone="amber" />
        <Text style={styles.note}>Scene တစ်ခုချင်းစီအတွက် image prompt၊ narration နဲ့ transition ကို နောက်တစ်ဆင့်မှာ တိုးချဲ့နိုင်မယ်။</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

function Scene({ number, title, copy, tone }: { number: string; title: string; copy: string; tone: "red" | "cyan" | "amber" }) { const color = tone === "cyan" ? MEDIAHUB.cyan : tone === "amber" ? MEDIAHUB.amber : MEDIAHUB.red; return <View style={styles.scene}><View style={[styles.sceneNumber, { backgroundColor: `${color}20` }]}><Text style={[styles.sceneNumberText, { color }]}>{number}</Text></View><View style={{ flex: 1 }}><Text style={styles.sceneTitle}>{title}</Text><Text style={styles.sceneCopy}>{copy}</Text></View><Text style={[styles.sceneArrow, { color }]}>→</Text></View>; }

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  card: { marginHorizontal: 20, borderRadius: 22, padding: 18, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, gap: 13 },
  label: { color: MEDIAHUB.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  input: { minHeight: 125, color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 14, padding: 13, fontSize: 14, lineHeight: 23, textAlignVertical: "top" },
  notice: { color: MEDIAHUB.cyan, fontSize: 12 },
  section: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.1, marginHorizontal: 20, marginTop: 25, marginBottom: 10 },
  scene: { marginHorizontal: 20, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 18 },
  sceneNumber: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  sceneNumberText: { fontSize: 13, fontWeight: "900" },
  sceneTitle: { color: MEDIAHUB.text, fontSize: 14, fontWeight: "800" },
  sceneCopy: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  sceneArrow: { fontSize: 20, fontWeight: "700" },
  note: { color: "#626976", fontSize: 12, lineHeight: 18, textAlign: "center", paddingHorizontal: 28, marginTop: 10 },
});

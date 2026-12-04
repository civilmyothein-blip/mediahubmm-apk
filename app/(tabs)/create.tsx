import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { ActionCard, BrandMark, MEDIAHUB, SectionHeading } from "@/components/mediahub/ui";
import { FEATURE_CARDS } from "@/lib/mediahub";

export default function CreateScreen() {
  const router = useRouter();
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <BrandMark />
        <View>
          <Text style={styles.title}>Create something{`\n`}worth watching.</Text>
          <Text style={styles.subtitle}>သင့် video ကို မြန်မာ audience အတွက် ပြင်ဆင်ပါ။</Text>
        </View>
        <View style={styles.featured}>
          <View style={styles.featuredTop}><Text style={styles.featuredLabel}>RECOMMENDED WORKFLOW</Text><Text style={styles.featuredNumber}>01</Text></View>
          <Text style={styles.featuredTitle}>Movie to Myanmar Dub</Text>
          <Text style={styles.featuredCopy}>Movie ထဲက dialogue ကို scan လုပ်၊ မြန်မာလို translate ပြီး စကားပြောအသံနဲ့ video အဖြစ် ပြင်ဆင်ပါ။</Text>
          <Text style={styles.featuredAction} onPress={() => router.push("/dialogue-dubbing")}>Start dubbing workflow  →</Text>
        </View>
        <SectionHeading title="All tools" />
        <View style={styles.grid}>
          {FEATURE_CARDS.map((card) => <ActionCard key={card.key} icon={card.icon} title={card.title} description={card.description} accent={card.accent} onPress={() => router.push(card.route as never)} />)}
        </View>
        <View style={styles.tip}><Text style={styles.tipLabel}>DUBBING NOTE</Text><Text style={styles.tipText}>အရင်ဆုံး dialogue timing ကို scan လုပ်ပြီး Myanmar စာကြောင်းတွေကို ပြင်စစ်ပါ။ ပြီးမှ voice track generate လုပ်ပါ။</Text></View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 34, gap: 22 },
  title: { color: MEDIAHUB.text, fontSize: 31, lineHeight: 37, fontWeight: "800", letterSpacing: -1 },
  subtitle: { color: MEDIAHUB.muted, fontSize: 14, marginTop: 10 },
  featured: { borderRadius: 24, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, padding: 20 },
  featuredTop: { flexDirection: "row", justifyContent: "space-between" },
  featuredLabel: { color: MEDIAHUB.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 },
  featuredNumber: { color: MEDIAHUB.red, fontSize: 13, fontWeight: "800" },
  featuredTitle: { color: MEDIAHUB.text, fontSize: 24, fontWeight: "800", marginTop: 30 },
  featuredCopy: { color: MEDIAHUB.muted, fontSize: 13, lineHeight: 20, marginTop: 8, maxWidth: 290 },
  featuredAction: { color: "#FFB1B4", fontSize: 14, fontWeight: "800", marginTop: 26 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tip: { borderLeftColor: MEDIAHUB.red, borderLeftWidth: 3, paddingLeft: 14, paddingVertical: 4 },
  tipLabel: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  tipText: { color: MEDIAHUB.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
});

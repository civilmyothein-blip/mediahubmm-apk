import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { ActionCard, BrandMark, MEDIAHUB, ProjectRow, SectionHeading, StatusPill } from "@/components/mediahub/ui";
import { FEATURE_CARDS, SAMPLE_PROJECTS } from "@/lib/mediahub";
import { trpc } from "@/lib/trpc";

export default function HomeScreen() {
  const router = useRouter();
  const projectsQuery = trpc.media.projects.list.useQuery(undefined, { retry: false });
  const projects = projectsQuery.data?.length ? projectsQuery.data : SAMPLE_PROJECTS;

  return (
    <ScreenContainer edges={["top", "left", "right"]} containerClassName="bg-background" safeAreaClassName="bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <BrandMark />
          <StatusPill label="BETA" tone="muted" />
        </View>

        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <View style={styles.heroTopLine}>
            <StatusPill label="AI CREATOR STUDIO" tone="red" />
            <Text style={styles.heroKicker}>01 / 05</Text>
          </View>
          <Text style={styles.heroTitle}>Movie ကို{`\n`}ဇာတ်လမ်းအဖြစ် ပြောင်းမယ်</Text>
          <Text style={styles.heroCopy}>Video တစ်ခုကနေ မြန်မာ recap၊ subtitle နဲ့ voice-over ကို တစ်နေရာတည်းမှာ ဖန်တီးပါ။</Text>
          <Text style={styles.heroCta} onPress={() => router.push("/recap")}>Recap တစ်ခုစမယ်  →</Text>
        </View>

        <SectionHeading title="Create with MediaHub" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionRail}>
          {FEATURE_CARDS.map((card) => (
            <ActionCard key={card.key} icon={card.icon} title={card.title} description={card.description} accent={card.accent} onPress={() => router.push(card.route as never)} />
          ))}
        </ScrollView>

        <View style={styles.insightCard}>
          <View style={styles.insightIcon}><Text style={styles.insightIconText}>AI</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.insightTitle}>မြန်မာ content အတွက် ပြင်ဆင်ထားတယ်</Text>
            <Text style={styles.insightText}>Script ကို ပြန်ပြင်လို့ရပြီး export မလုပ်ခင် voice နဲ့ subtitle ကို စစ်ဆေးနိုင်ပါတယ်။</Text>
          </View>
        </View>

        <SectionHeading title="Recent projects" action="All projects" />
        <View>
          {projects.slice(0, 3).map((project) => (
            <ProjectRow key={project.id} title={project.title} meta={`${project.type}  •  ${project.createdAt}`} status={project.status} statusTone={project.status === "Draft" ? "amber" : project.status === "Processing" ? "red" : "cyan"} onPress={() => router.push("/projects")} />
          ))}
        </View>
        <Text style={styles.footerNote}>{projectsQuery.isFetching ? "Syncing projects..." : "MediaHubMM · Private-use creator studio"}</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 34, gap: 20 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 12 },
  hero: { minHeight: 250, overflow: "hidden", borderRadius: 28, padding: 22, backgroundColor: "#24171D", borderColor: "#4E2A32", borderWidth: 1, justifyContent: "space-between" },
  heroGlow: { position: "absolute", width: 230, height: 230, borderRadius: 115, backgroundColor: "#7D2F3B", opacity: 0.22, right: -80, top: -80 },
  heroTopLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroKicker: { color: "#C98B91", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  heroTitle: { color: MEDIAHUB.text, fontSize: 31, lineHeight: 38, fontWeight: "800", letterSpacing: -1.2, marginTop: 24 },
  heroCopy: { color: "#D8BFC3", fontSize: 13, lineHeight: 20, maxWidth: 290, marginTop: 14 },
  heroCta: { color: "#FFB1B4", fontSize: 14, fontWeight: "800", marginTop: 22 },
  actionRail: { paddingRight: 8 },
  insightCard: { flexDirection: "row", gap: 13, borderRadius: 18, padding: 15, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1 },
  insightIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: MEDIAHUB.cyanSoft, alignItems: "center", justifyContent: "center" },
  insightIconText: { color: MEDIAHUB.cyan, fontSize: 12, fontWeight: "900" },
  insightTitle: { color: MEDIAHUB.text, fontSize: 14, fontWeight: "700" },
  insightText: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  footerNote: { textAlign: "center", color: "#626976", fontSize: 11, paddingVertical: 8 },
});

import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { ProjectRow, ScreenHeader, MEDIAHUB, SecondaryButton, StatusPill } from "@/components/mediahub/ui";
import { SAMPLE_PROJECTS } from "@/lib/mediahub";
import { trpc } from "@/lib/trpc";

export default function ProjectsScreen() {
  const router = useRouter();
  const projectsQuery = trpc.media.projects.list.useQuery(undefined, { retry: false });
  const projects = projectsQuery.data?.length ? projectsQuery.data : SAMPLE_PROJECTS;
  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Projects" subtitle="သိမ်းထားတဲ့ recap နဲ့ story တွေ" right={<StatusPill label={`${projects.length} FILES`} tone="muted" />} />
        <View style={styles.filterRow}><SecondaryButton label="All projects" icon="filter-list" /><Text style={styles.sortText}>Latest first</Text></View>
        <View style={styles.list}>
          {projects.map((project) => <ProjectRow key={project.id} title={project.title} meta={`${project.type}  •  ${project.createdAt}`} status={project.status} statusTone={project.status === "Draft" ? "amber" : project.status === "Processing" ? "red" : "cyan"} onPress={() => router.push("/recap")} />)}
        </View>
        <View style={styles.emptyHint}><Text style={styles.emptyTitle}>Project အသစ်ဖန်တီးမလား?</Text><Text style={styles.emptyText}>Video တစ်ခုရွေးပြီး MediaHubMM ရဲ့ recap workflow ကို စတင်ပါ။</Text><Text style={styles.link} onPress={() => router.push("/recap")}>New recap  →</Text></View>
        {projectsQuery.isError ? <Text style={styles.syncNote}>Offline preview mode · server sync ပြန်ချိတ်ပါက project တွေ အလိုအလျောက် သိမ်းမယ်။</Text> : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 34 },
  filterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 18 },
  sortText: { color: MEDIAHUB.muted, fontSize: 12 },
  list: { paddingHorizontal: 20 },
  emptyHint: { marginHorizontal: 20, borderRadius: 18, backgroundColor: MEDIAHUB.surface, padding: 16, marginTop: 10, borderColor: MEDIAHUB.border, borderWidth: 1 },
  emptyTitle: { color: MEDIAHUB.text, fontSize: 15, fontWeight: "700" },
  emptyText: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  link: { color: "#FFB1B4", fontSize: 13, fontWeight: "800", marginTop: 13 },
  syncNote: { color: "#626976", textAlign: "center", fontSize: 11, marginTop: 16, paddingHorizontal: 30 },
});

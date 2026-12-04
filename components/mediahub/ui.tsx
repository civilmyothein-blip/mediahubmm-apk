import { MaterialIcons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const MEDIAHUB = {
  background: "#101114",
  surface: "#191B21",
  surfaceAlt: "#20232B",
  border: "#2C303A",
  text: "#F4F0EA",
  muted: "#9CA3AF",
  red: "#E5484D",
  redSoft: "#3D1F25",
  cyan: "#57D6D0",
  cyanSoft: "#173638",
  amber: "#F1B36B",
};

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.brandRow}>
      <View style={styles.recDot} />
      <Text style={styles.brandText}>{compact ? "MEDIAHUB" : "MEDIAHUBMM"}</Text>
    </View>
  );
}

export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function StatusPill({ label, tone = "red" }: { label: string; tone?: "red" | "cyan" | "amber" | "muted" }) {
  const toneStyle = tone === "cyan" ? styles.pillCyan : tone === "amber" ? styles.pillAmber : tone === "muted" ? styles.pillMuted : styles.pillRed;
  return <Text style={[styles.pill, toneStyle]}>{label}</Text>;
}

export function SectionHeading({ title, action }: { title: string; action?: string }) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

export function ActionCard({ icon, title, description, accent = "red", onPress }: { icon: keyof typeof MaterialIcons.glyphMap; title: string; description: string; accent?: "red" | "cyan" | "amber"; onPress?: () => void }) {
  const accentColor = accent === "cyan" ? MEDIAHUB.cyan : accent === "amber" ? MEDIAHUB.amber : MEDIAHUB.red;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
      <View style={[styles.actionIcon, { backgroundColor: `${accentColor}20` }]}>
        <MaterialIcons name={icon} size={24} color={accentColor} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionDescription}>{description}</Text>
      <View style={styles.cardArrow}><MaterialIcons name="arrow-forward" size={16} color={accentColor} /></View>
    </Pressable>
  );
}

export function ProjectRow({ title, meta, status, statusTone = "cyan", icon = "movie", onPress }: { title: string; meta: string; status: string; statusTone?: "red" | "cyan" | "amber" | "muted"; icon?: keyof typeof MaterialIcons.glyphMap; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.projectRow, pressed && styles.pressed]}>
      <View style={styles.projectThumb}><MaterialIcons name={icon} size={24} color={MEDIAHUB.red} /></View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.projectTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.projectMeta}>{meta}</Text>
      </View>
      <StatusPill label={status} tone={statusTone} />
    </Pressable>
  );
}

export function PrimaryButton({ label, icon = "arrow-forward", onPress, disabled = false }: { label: string; icon?: keyof typeof MaterialIcons.glyphMap; onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.primaryButton, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={styles.primaryButtonText}>{label}</Text>
      <MaterialIcons name={icon} size={20} color={MEDIAHUB.text} />
    </Pressable>
  );
}

export function SecondaryButton({ label, icon = "add", onPress }: { label: string; icon?: keyof typeof MaterialIcons.glyphMap; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
      <MaterialIcons name={icon} size={18} color={MEDIAHUB.text} />
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: MEDIAHUB.red },
  brandText: { color: MEDIAHUB.text, fontSize: 14, fontWeight: "800", letterSpacing: 2.2 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 20, paddingBottom: 18, gap: 12 },
  headerTitle: { color: MEDIAHUB.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.6 },
  headerSubtitle: { color: MEDIAHUB.muted, fontSize: 13, marginTop: 5 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { color: MEDIAHUB.text, fontSize: 18, fontWeight: "700" },
  sectionAction: { color: MEDIAHUB.red, fontSize: 13, fontWeight: "700" },
  pill: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, overflow: "hidden" },
  pillRed: { color: "#FFB1B4", backgroundColor: MEDIAHUB.redSoft },
  pillCyan: { color: "#A8F4F0", backgroundColor: MEDIAHUB.cyanSoft },
  pillAmber: { color: "#FFD6A8", backgroundColor: "#3F2C1F" },
  pillMuted: { color: MEDIAHUB.muted, backgroundColor: "#2A2D35" },
  actionCard: { width: 162, minHeight: 160, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 20, padding: 15, marginRight: 12, position: "relative" },
  actionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 15 },
  actionTitle: { color: MEDIAHUB.text, fontSize: 15, fontWeight: "700" },
  actionDescription: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 17, marginTop: 7, paddingRight: 4 },
  cardArrow: { position: "absolute", right: 14, bottom: 14 },
  projectRow: { flexDirection: "row", alignItems: "center", backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 10, gap: 12 },
  projectThumb: { width: 48, height: 48, borderRadius: 13, backgroundColor: MEDIAHUB.redSoft, alignItems: "center", justifyContent: "center" },
  projectTitle: { color: MEDIAHUB.text, fontSize: 14, fontWeight: "700" },
  projectMeta: { color: MEDIAHUB.muted, fontSize: 11 },
  primaryButton: { minHeight: 54, borderRadius: 16, paddingHorizontal: 18, backgroundColor: MEDIAHUB.red, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10 },
  primaryButtonText: { color: MEDIAHUB.text, fontWeight: "800", fontSize: 15 },
  secondaryButton: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: MEDIAHUB.border, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, backgroundColor: MEDIAHUB.surface },
  secondaryButtonText: { color: MEDIAHUB.text, fontWeight: "700", fontSize: 14 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
});

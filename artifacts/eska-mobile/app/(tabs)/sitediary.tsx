import { useQuery } from "@tanstack/react-query";
import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubMenuItem } from "@/components/HubMenuItem";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { SiteDiaryEntry, Task, TimesheetEntry } from "@/lib/types";

export default function FieldHub() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: diary } = useQuery({
    queryKey: ["site-diary"],
    queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary"),
  });
  const { data: timesheets } = useQuery({
    queryKey: ["timesheets"],
    queryFn: () => api.get<TimesheetEntry[]>("/timesheets"),
  });
  const { data: tasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.get<Task[]>("/tasks"),
  });

  const activeTasks = (tasks ?? []).filter(
    (t) => t.status === "Devam Ediyor"
  ).length;

  const paddingBottom = Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.container, { paddingBottom }]}
    >
      {/* Summary */}
      <View style={styles.summary}>
        <View style={[styles.summaryCard, { backgroundColor: colors.accent, borderRadius: colors.radius }]}>
          <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
            Şantiye Kaydı
          </Text>
          <Text style={[styles.summaryValue, { color: colors.foreground }]}>
            {diary?.length ?? 0}
          </Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.accent, borderRadius: colors.radius }]}>
          <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
            Aktif Görev
          </Text>
          <Text style={[styles.summaryValue, { color: colors.foreground }]}>
            {activeTasks}
          </Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.accent, borderRadius: colors.radius }]}>
          <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
            Puantaj
          </Text>
          <Text style={[styles.summaryValue, { color: colors.foreground }]}>
            {timesheets?.length ?? 0}
          </Text>
        </View>
      </View>

      <Text style={[styles.section, { color: colors.foreground }]}>
        Saha Modülleri
      </Text>

      <HubMenuItem
        icon="book-open"
        label="Şantiye Defteri"
        subtitle="Günlük saha kayıtları"
        route="/site-diary"
        color="#0891b2"
      />
      <HubMenuItem
        icon="clock"
        label="Puantaj"
        subtitle="İşçi çalışma saatleri"
        route="/timesheet"
        color="#059669"
      />
      <HubMenuItem
        icon="check-square"
        label="İş Programı"
        subtitle="Görevler ve ilerleme takibi"
        route="/work-schedule"
        color={colors.primary}
        badge={activeTasks > 0 ? activeTasks : undefined}
      />
      <HubMenuItem
        icon="trending-up"
        label="Hakediş"
        subtitle="Taşeron ilerlemeleri"
        route="/hakedis"
        color="#dc2626"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16 },
  summary: { flexDirection: "row", gap: 10, marginBottom: 20 },
  summaryCard: { flex: 1, padding: 12, gap: 4 },
  summaryLabel: { fontSize: 11, fontWeight: "500" },
  summaryValue: { fontSize: 22, fontWeight: "700" },
  section: { fontSize: 13, fontWeight: "600", marginBottom: 10, marginTop: 4, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5 },
});

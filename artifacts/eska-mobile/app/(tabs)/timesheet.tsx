import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import React from "react";
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { TimesheetEntry } from "@/lib/types";

export default function TimesheetScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["timesheets"],
    queryFn: () => api.get<TimesheetEntry[]>("/timesheets"),
  });

  const paddingBottom =
    Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.list, { paddingBottom }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="clock"
            title="Puantaj kaydı yok"
            subtitle="Henüz puantaj eklenmemiş."
          />
        }
        renderItem={({ item }) => <TimesheetCard entry={item} />}
      />
    </View>
  );
}

function TimesheetCard({ entry }: { entry: TimesheetEntry }) {
  const colors = useColors();
  return (
    <Card>
      <View style={styles.row}>
        <View
          style={[
            styles.icon,
            {
              backgroundColor: colors.primary + "15",
              borderRadius: 10,
            },
          ]}
        >
          <Feather name="clock" size={20} color={colors.primary} />
        </View>
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.foreground }]}>
            {entry.workerName ?? "Bilinmeyen İşçi"}
          </Text>
          <View style={styles.metaRow}>
            <Feather name="calendar" size={12} color={colors.mutedForeground} />
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>
              {entry.date}
            </Text>
          </View>
          {entry.description && (
            <Text
              style={[styles.desc, { color: colors.mutedForeground }]}
              numberOfLines={2}
            >
              {entry.description}
            </Text>
          )}
        </View>
        <View
          style={[
            styles.hours,
            {
              backgroundColor: colors.accent,
              borderRadius: colors.radius - 2,
            },
          ]}
        >
          <Text style={[styles.hoursValue, { color: colors.primary }]}>
            {parseFloat(entry.hoursWorked).toFixed(1)}
          </Text>
          <Text style={[styles.hoursLabel, { color: colors.mutedForeground }]}>
            saat
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: "600" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  meta: { fontSize: 12 },
  desc: { fontSize: 12, marginTop: 4, lineHeight: 16 },
  hours: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
  },
  hoursValue: { fontSize: 20, fontWeight: "700" },
  hoursLabel: { fontSize: 11, marginTop: 1 },
});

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
import { SiteDiaryEntry } from "@/lib/types";

const WEATHER_ICON: Record<string, string> = {
  sunny: "sun",
  cloudy: "cloud",
  rainy: "cloud-rain",
  snowy: "cloud-snow",
  windy: "wind",
  stormy: "cloud-lightning",
};

const WEATHER_LABEL: Record<string, string> = {
  sunny: "Güneşli",
  cloudy: "Bulutlu",
  rainy: "Yağmurlu",
  snowy: "Karlı",
  windy: "Rüzgarlı",
  stormy: "Fırtınalı",
};

export default function SiteDiaryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["site-diary"],
    queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary"),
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
            icon="book-open"
            title="Şantiye günlüğü boş"
            subtitle="Henüz kayıt eklenmemiş."
          />
        }
        renderItem={({ item }) => <DiaryCard entry={item} />}
      />
    </View>
  );
}

function DiaryCard({ entry }: { entry: SiteDiaryEntry }) {
  const colors = useColors();
  const weatherIcon = entry.weather
    ? (WEATHER_ICON[entry.weather] ?? "cloud")
    : null;
  const weatherLabel = entry.weather
    ? (WEATHER_LABEL[entry.weather] ?? entry.weather)
    : null;

  return (
    <Card>
      <View style={styles.cardHeader}>
        <View style={styles.dateRow}>
          <Feather name="calendar" size={14} color={colors.primary} />
          <Text style={[styles.date, { color: colors.primary }]}>
            {entry.date}
          </Text>
        </View>
        {weatherLabel && (
          <View style={[styles.weatherBadge, { backgroundColor: colors.accent }]}>
            <Feather
              name={weatherIcon as any}
              size={13}
              color={colors.mutedForeground}
            />
            <Text style={[styles.weatherText, { color: colors.mutedForeground }]}>
              {weatherLabel}
            </Text>
          </View>
        )}
      </View>

      {entry.notes && (
        <Text style={[styles.notes, { color: colors.foreground }]}>
          {entry.notes}
        </Text>
      )}

      {entry.workDone && (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
            Yapılan İşler
          </Text>
          <Text style={[styles.sectionText, { color: colors.foreground }]}>
            {entry.workDone}
          </Text>
        </View>
      )}

      {entry.issues && (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.destructive }]}>
            Sorunlar
          </Text>
          <Text style={[styles.sectionText, { color: colors.foreground }]}>
            {entry.issues}
          </Text>
        </View>
      )}

      {entry.workerCount != null && (
        <View style={styles.footerRow}>
          <Feather name="users" size={13} color={colors.mutedForeground} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            {entry.workerCount} işçi
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 12 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  date: { fontSize: 14, fontWeight: "600" },
  weatherBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  weatherText: { fontSize: 12 },
  notes: { fontSize: 14, lineHeight: 20, marginBottom: 10 },
  section: { marginTop: 8, gap: 2 },
  sectionLabel: { fontSize: 12, fontWeight: "600" },
  sectionText: { fontSize: 13, lineHeight: 18 },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 12,
  },
  footerText: { fontSize: 12 },
});

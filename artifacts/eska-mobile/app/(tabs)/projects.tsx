import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Project } from "@/lib/types";

export default function ProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.get<Project[]>("/projects"),
  });

  const filtered = (data ?? []).filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const paddingBottom =
    Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Proje ara..."
          placeholderTextColor={colors.mutedForeground}
        />
        {search.length > 0 && (
          <Feather
            name="x"
            size={18}
            color={colors.mutedForeground}
            onPress={() => setSearch("")}
          />
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[
          styles.list,
          { paddingBottom },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="briefcase"
            title="Proje bulunamadı"
            subtitle={
              search
                ? "Arama kriterlerinizi değiştirin."
                : "Henüz proje eklenmemiş."
            }
          />
        }
        renderItem={({ item }) => <ProjectCard project={item} />}
      />
    </View>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const colors = useColors();
  return (
    <Card>
      <View style={styles.cardHeader}>
        <Text
          style={[styles.projectName, { color: colors.foreground }]}
          numberOfLines={1}
        >
          {project.name}
        </Text>
        <StatusBadge status={project.status} />
      </View>
      {project.description && (
        <Text
          style={[styles.description, { color: colors.mutedForeground }]}
          numberOfLines={2}
        >
          {project.description}
        </Text>
      )}
      <View style={styles.meta}>
        {project.customerName && (
          <View style={styles.metaItem}>
            <Feather name="user" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {project.customerName}
            </Text>
          </View>
        )}
        {project.startDate && (
          <View style={styles.metaItem}>
            <Feather name="calendar" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {project.startDate}
            </Text>
          </View>
        )}
        {project.budget && (
          <View style={styles.metaItem}>
            <Feather name="dollar-sign" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {parseFloat(project.budget).toLocaleString("tr-TR")} ₺
            </Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15 },
  list: { paddingHorizontal: 16, paddingTop: 8 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 8,
  },
  projectName: { fontSize: 16, fontWeight: "600", flex: 1 },
  description: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 4 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
});

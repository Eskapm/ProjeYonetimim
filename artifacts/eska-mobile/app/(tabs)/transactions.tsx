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
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Transaction } from "@/lib/types";

type FilterType = "all" | "income" | "expense";

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function TransactionsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });

  const filtered = (data ?? []).filter((t) => {
    const matchesFilter = filter === "all" || t.type === filter;
    const matchesSearch = (t.description ?? "")
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const totalIncome = (data ?? [])
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + parseFloat(t.amount), 0);
  const totalExpense = (data ?? [])
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + parseFloat(t.amount), 0);

  const paddingBottom =
    Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Summary */}
      <View style={styles.summary}>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.success + "15", borderRadius: colors.radius },
          ]}
        >
          <Feather name="trending-up" size={16} color={colors.success} />
          <Text style={[styles.summaryLabel, { color: colors.success }]}>
            Gelir
          </Text>
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {formatCurrency(totalIncome)}
          </Text>
        </View>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.destructive + "15", borderRadius: colors.radius },
          ]}
        >
          <Feather name="trending-down" size={16} color={colors.destructive} />
          <Text style={[styles.summaryLabel, { color: colors.destructive }]}>
            Gider
          </Text>
          <Text style={[styles.summaryValue, { color: colors.destructive }]}>
            {formatCurrency(totalExpense)}
          </Text>
        </View>
      </View>

      {/* Search */}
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
          placeholder="İşlem ara..."
          placeholderTextColor={colors.mutedForeground}
        />
      </View>

      {/* Filter Tabs */}
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {(["all", "income", "expense"] as FilterType[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filterBtn,
              filter === f && {
                borderBottomColor: colors.primary,
                borderBottomWidth: 2,
              },
            ]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    filter === f ? colors.primary : colors.mutedForeground,
                  fontWeight: filter === f ? "600" : "400",
                },
              ]}
            >
              {f === "all" ? "Tümü" : f === "income" ? "Gelirler" : "Giderler"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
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
            icon="dollar-sign"
            title="İşlem bulunamadı"
            subtitle="Henüz işlem eklenmemiş."
          />
        }
        renderItem={({ item }) => <TransactionCard tx={item} />}
      />
    </View>
  );
}

function TransactionCard({ tx }: { tx: Transaction }) {
  const colors = useColors();
  return (
    <Card>
      <View style={styles.txRow}>
        <View
          style={[
            styles.txIcon,
            {
              backgroundColor:
                tx.type === "income"
                  ? colors.success + "20"
                  : colors.destructive + "20",
              borderRadius: 10,
            },
          ]}
        >
          <Feather
            name={tx.type === "income" ? "trending-up" : "trending-down"}
            size={18}
            color={tx.type === "income" ? colors.success : colors.destructive}
          />
        </View>
        <View style={styles.txInfo}>
          <Text
            style={[styles.txDesc, { color: colors.foreground }]}
            numberOfLines={1}
          >
            {tx.description}
          </Text>
          <Text style={[styles.txMeta, { color: colors.mutedForeground }]}>
            {tx.date}
            {tx.projectName ? ` · ${tx.projectName}` : ""}
          </Text>
        </View>
        <Text
          style={[
            styles.txAmount,
            {
              color:
                tx.type === "income" ? colors.success : colors.destructive,
            },
          ]}
        >
          {tx.type === "income" ? "+" : "-"}
          {formatCurrency(parseFloat(tx.amount))}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    paddingBottom: 8,
  },
  summaryCard: {
    flex: 1,
    padding: 14,
    gap: 4,
  },
  summaryLabel: { fontSize: 12, fontWeight: "500" },
  summaryValue: { fontSize: 18, fontWeight: "700" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15 },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  filterText: { fontSize: 14 },
  list: { paddingHorizontal: 16, paddingTop: 4 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 4,
  },
  txIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txMeta: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: "700" },
});

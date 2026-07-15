import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React from "react";
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Project, Transaction } from "@/lib/types";

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  color: string;
}

function StatCard({ icon, label, value, color }: StatCardProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
        },
      ]}
    >
      <View style={[styles.statIcon, { backgroundColor: color + "20" }]}>
        <Feather name={icon as any} size={20} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const {
    data: projects,
    isLoading: projectsLoading,
    refetch: refetchProjects,
  } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.get<Project[]>("/projects"),
  });

  const {
    data: transactions,
    isLoading: txLoading,
    refetch: refetchTx,
  } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });

  const isLoading = projectsLoading || txLoading;
  const isRefreshing = false;

  const activeProjects = (projects ?? []).filter(
    (p) => p.status === "active"
  ).length;
  const totalIncome = (transactions ?? [])
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = (transactions ?? [])
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + parseFloat(t.amount ?? "0"), 0);

  const recentTransactions = (transactions ?? []).slice(0, 5);

  const paddingBottom = Platform.OS === "web" ? 34 : insets.bottom;

  if (isLoading) return <LoadingScreen />;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.container,
        {
          paddingBottom: paddingBottom + 90,
          paddingTop: Platform.OS === "web" ? 16 : 16,
        },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            refetchProjects();
            refetchTx();
          }}
          tintColor={colors.primary}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
            Hoş geldiniz,
          </Text>
          <Text style={[styles.userName, { color: colors.foreground }]}>
            {user?.firstName ?? user?.username ?? "Kullanıcı"}
          </Text>
        </View>
        <TouchableOpacity
          onPress={logout}
          style={[styles.logoutBtn, { borderColor: colors.border }]}
        >
          <Feather name="log-out" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        Genel Bakış
      </Text>
      <View style={styles.statsGrid}>
        <StatCard
          icon="briefcase"
          label="Toplam Proje"
          value={String(projects?.length ?? 0)}
          color={colors.primary}
        />
        <StatCard
          icon="activity"
          label="Aktif Proje"
          value={String(activeProjects)}
          color={colors.success}
        />
        <StatCard
          icon="trending-up"
          label="Toplam Gelir"
          value={formatCurrency(totalIncome)}
          color={colors.success}
        />
        <StatCard
          icon="trending-down"
          label="Toplam Gider"
          value={formatCurrency(totalExpense)}
          color={colors.destructive}
        />
      </View>

      {/* Quick Actions */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        Hızlı Erişim
      </Text>
      <View style={styles.quickActions}>
        {[
          { icon: "briefcase", label: "Projeler", route: "/(tabs)/projects" },
          { icon: "dollar-sign", label: "İşlemler", route: "/(tabs)/transactions" },
          { icon: "book-open", label: "Şantiye", route: "/(tabs)/sitediary" },
          { icon: "clock", label: "Puantaj", route: "/(tabs)/timesheet" },
        ].map((item) => (
          <TouchableOpacity
            key={item.route}
            style={[
              styles.quickAction,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
            onPress={() => router.push(item.route as any)}
            activeOpacity={0.75}
          >
            <View
              style={[
                styles.quickActionIcon,
                { backgroundColor: colors.primary + "15" },
              ]}
            >
              <Feather name={item.icon as any} size={22} color={colors.primary} />
            </View>
            <Text style={[styles.quickActionLabel, { color: colors.foreground }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Recent Transactions */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        Son İşlemler
      </Text>
      {recentTransactions.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
          Henüz işlem yok.
        </Text>
      ) : (
        recentTransactions.map((tx) => (
          <Card key={tx.id} style={styles.txCard}>
            <View style={styles.txRow}>
              <View
                style={[
                  styles.txIcon,
                  {
                    backgroundColor:
                      tx.type === "income"
                        ? colors.success + "20"
                        : colors.destructive + "20",
                  },
                ]}
              >
                <Feather
                  name={tx.type === "income" ? "trending-up" : "trending-down"}
                  size={18}
                  color={
                    tx.type === "income" ? colors.success : colors.destructive
                  }
                />
              </View>
              <View style={styles.txInfo}>
                <Text
                  style={[styles.txDesc, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {tx.description}
                </Text>
                <Text style={[styles.txDate, { color: colors.mutedForeground }]}>
                  {tx.date}
                </Text>
              </View>
              <Text
                style={[
                  styles.txAmount,
                  {
                    color:
                      tx.type === "income"
                        ? colors.success
                        : colors.destructive,
                  },
                ]}
              >
                {tx.type === "income" ? "+" : "-"}
                {formatCurrency(parseFloat(tx.amount))}
              </Text>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
    marginTop: 8,
  },
  greeting: { fontSize: 13, fontWeight: "400" },
  userName: { fontSize: 22, fontWeight: "700" },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    padding: 16,
    borderWidth: 1,
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 12 },
  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 24,
  },
  quickAction: {
    flex: 1,
    minWidth: "45%",
    padding: 16,
    borderWidth: 1,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: { fontSize: 13, fontWeight: "600" },
  emptyText: { fontSize: 14, textAlign: "center", paddingVertical: 16 },
  txCard: { padding: 12 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txDate: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: "700" },
});

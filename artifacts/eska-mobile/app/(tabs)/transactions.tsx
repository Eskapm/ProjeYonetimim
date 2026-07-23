import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HubMenuItem } from "@/components/HubMenuItem";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Invoice, Transaction } from "@/lib/types";

export default function FinanceHub() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: transactions } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });
  const { data: invoices } = useQuery({
    queryKey: ["invoices"],
    queryFn: () => api.get<Invoice[]>("/invoices"),
  });

  const unpaidInvoices = (invoices ?? []).filter(
    (i) => i.status === "Ödenmedi"
  ).length;

  const totalIncome = (transactions ?? [])
    .filter((t) => t.type === "Gelir")
    .reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = (transactions ?? [])
    .filter((t) => t.type === "Gider")
    .reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);

  const paddingBottom = Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.container, { paddingBottom }]}
    >
      {/* Summary */}
      <View style={styles.summary}>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.success + "18", borderRadius: colors.radius },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: colors.success }]}>
            Toplam Gelir
          </Text>
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {totalIncome.toLocaleString("tr-TR")} ₺
          </Text>
        </View>
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: colors.destructive + "18", borderRadius: colors.radius },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: colors.destructive }]}>
            Toplam Gider
          </Text>
          <Text style={[styles.summaryValue, { color: colors.destructive }]}>
            {totalExpense.toLocaleString("tr-TR")} ₺
          </Text>
        </View>
      </View>

      <Text style={[styles.section, { color: colors.foreground }]}>
        Mali Modüller
      </Text>

      <HubMenuItem
        icon="repeat"
        label="İşlemler"
        subtitle="Gelir ve gider kayıtları"
        route="/transaction-list"
        color={colors.primary}
      />
      <HubMenuItem
        icon="file-text"
        label="Faturalar"
        subtitle="Alış ve satış faturaları"
        route="/invoices"
        color="#8b5cf6"
        badge={unpaidInvoices > 0 ? unpaidInvoices : undefined}
      />
      <HubMenuItem
        icon="bar-chart-2"
        label="Bütçe"
        subtitle="Bütçe kalemleri ve maliyet takibi"
        route="/budget"
        color="#d4820a"
      />
      <HubMenuItem
        icon="file"
        label="Sözleşmeler"
        subtitle="Proje ve taşeron sözleşmeleri"
        route="/contracts"
        color="#0891b2"
      />
      <HubMenuItem
        icon="calendar"
        label="Ödeme Planları"
        subtitle="Planlanan ödemeler ve tahsilatlar"
        route="/payment-plans"
        color="#059669"
      />
      <HubMenuItem
        icon="trending-up"
        label="Hakediş"
        subtitle="İlerleme ödemeleri"
        route="/hakedis"
        color="#dc2626"
      />
      <HubMenuItem
        icon="pie-chart"
        label="Raporlar"
        subtitle="Mali analiz ve grafikler"
        route="/reports"
        color="#7c3aed"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16 },
  summary: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    padding: 14,
    gap: 4,
  },
  summaryLabel: { fontSize: 12, fontWeight: "500" },
  summaryValue: { fontSize: 18, fontWeight: "700" },
  section: { fontSize: 13, fontWeight: "600", marginBottom: 10, marginTop: 4, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5 },
});

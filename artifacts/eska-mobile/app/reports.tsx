import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { FieldSelect } from "@/components/FieldInput";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { BudgetItem, Invoice, Project, SiteDiaryEntry, Task, TimesheetEntry, Transaction } from "@/lib/types";

type Tab = "Mali" | "Operasyonel" | "Projeler";
type DateFilter = "all" | "this-month" | "this-year";

function dateRange(filter: DateFilter): { start: Date | null; end: Date | null } {
  const now = new Date();
  switch (filter) {
    case "this-month":
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999) };
    case "this-year":
      return { start: new Date(now.getFullYear(), 0, 1), end: new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999) };
    default:
      return { start: null, end: null };
  }
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

function MiniBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const colors = useColors();
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <View style={barStyles.row}>
      <Text style={[barStyles.label, { color: colors.mutedForeground }]} numberOfLines={1}>{label}</Text>
      <View style={[barStyles.track, { backgroundColor: colors.accent }]}>
        <View style={[barStyles.fill, { width: `${pct}%` as any, backgroundColor: color }]} />
      </View>
      <Text style={[barStyles.value, { color: colors.foreground }]}>{formatCurrency(value)}</Text>
    </View>
  );
}
const barStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  label: { width: 90, fontSize: 12 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  value: { width: 70, fontSize: 12, fontWeight: "600", textAlign: "right" },
});

export default function ReportsScreen() {
  const colors = useColors();
  const [tab, setTab] = useState<Tab>("Mali");
  const [dateFilter, setDateFilter] = useState<DateFilter>("this-year");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
  const [selectedWorkGroup, setSelectedWorkGroup] = useState<string>("all");
  const [selectedCostGroup, setSelectedCostGroup] = useState<string>("all");

  const { data: transactions, isLoading: l1 } = useQuery({ queryKey: ["transactions"], queryFn: () => api.get<Transaction[]>("/transactions") });
  const { data: projects, isLoading: l2 } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: invoices } = useQuery({ queryKey: ["invoices"], queryFn: () => api.get<Invoice[]>("/invoices") });
  const { data: tasks } = useQuery({ queryKey: ["tasks"], queryFn: () => api.get<Task[]>("/tasks") });
  const { data: timesheets } = useQuery({ queryKey: ["timesheets"], queryFn: () => api.get<TimesheetEntry[]>("/timesheets") });
  const { data: diary } = useQuery({ queryKey: ["site-diary"], queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary") });
  const { data: budgetItems } = useQuery({ queryKey: ["budget-items"], queryFn: () => api.get<BudgetItem[]>("/budget-items") });

  if (l1 || l2) return <LoadingScreen />;

  const projectList = projects ?? [];
  const allTx = transactions ?? [];
  const { start, end } = dateRange(dateFilter);
  const txList = allTx.filter((t) => {
    if (start || end) {
      const d = new Date(t.date);
      if (start && d < start) return false;
      if (end && d > end) return false;
    }
    if (selectedProjectId !== "all" && t.projectId !== selectedProjectId) return false;
    if (selectedWorkGroup !== "all" && t.isGrubu !== selectedWorkGroup) return false;
    if (selectedCostGroup !== "all" && t.rayicGrubu !== selectedCostGroup) return false;
    return true;
  });
  const totalIncome = txList.filter((t) => t.type === "Gelir").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = txList.filter((t) => t.type === "Gider").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const net = totalIncome - totalExpense;

  const workGroups = Array.from(new Set(allTx.map((t) => t.isGrubu).filter((v): v is string => !!v)));
  const costGroups = Array.from(new Set(allTx.map((t) => t.rayicGrubu).filter((v): v is string => !!v)));

  const invoicesInRange = (invoices ?? []).filter((inv) => {
    if (!start && !end) return true;
    const d = new Date(inv.date);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
  const totalKDV = invoicesInRange.reduce((s, inv) => s + parseFloat(inv.taxAmount ?? "0"), 0);
  const statusCount = projectList.reduce<Record<string, number>>((acc, p) => { acc[p.status] = (acc[p.status] ?? 0) + 1; return acc; }, {});

  const taskList = tasks ?? [];
  const taskStatusCount = taskList.reduce<Record<string, number>>((acc, t) => { acc[t.status] = (acc[t.status] ?? 0) + 1; return acc; }, {});

  const totalHours = (timesheets ?? []).reduce((s, t) => s + parseFloat(t.hours ?? "0"), 0);
  const totalBudget = (budgetItems ?? []).reduce((s, i) => s + parseFloat(i.totalCost ?? "0"), 0);

  const invoiceList = invoices ?? [];
  const unpaidInvoices = invoiceList.filter((i) => i.status === "Ödenmedi").length;
  const totalInvoiceSales = invoiceList.filter((i) => i.type === "Satış").reduce((s, i) => s + parseFloat(i.total ?? "0"), 0);

  // Expense by category
  const expenseByKind = txList
    .filter((t) => t.type === "Gider" && t.kind)
    .reduce<Record<string, number>>((acc, t) => { acc[t.kind!] = (acc[t.kind!] ?? 0) + parseFloat(t.amount ?? "0"); return acc; }, {});
  const expenseCategories = Object.entries(expenseByKind).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxExpense = Math.max(...expenseCategories.map(([, v]) => v), 1);

  const TABS: Tab[] = ["Mali", "Operasyonel", "Projeler"];
  const STATUS_COLORS: Record<string, string> = { "Planlama": "#6b7a8d", "Devam Ediyor": "#0d6dc5", "Tamamlandı": "#059669", "Askıda": "#dc2626" };
  const TASK_COLORS: Record<string, string> = { "Beklemede": "#d4820a", "Devam Ediyor": "#0d6dc5", "Tamamlandı": "#059669", "İptal": "#6b7a8d" };

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.container}>
      {/* Tab selector */}
      <View style={[styles.tabRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {TABS.map((t) => (
          <TouchableOpacity key={t} style={[styles.tabBtn, tab === t && { backgroundColor: colors.primary, borderRadius: colors.radius - 4 }]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, { color: tab === t ? "#fff" : colors.mutedForeground, fontWeight: tab === t ? "600" : "400" }]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Filters */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Filtreler</Text>
        <View style={styles.dateFilterRow}>
          {([["all", "Tümü"], ["this-month", "Bu Ay"], ["this-year", "Bu Yıl"]] as [DateFilter, string][]).map(([val, label]) => (
            <TouchableOpacity
              key={val}
              style={[styles.dateChip, { borderColor: dateFilter === val ? colors.primary : colors.border, backgroundColor: dateFilter === val ? colors.primary + "18" : "transparent", borderRadius: colors.radius - 4 }]}
              onPress={() => setDateFilter(val)}
            >
              <Text style={[styles.dateChipText, { color: dateFilter === val ? colors.primary : colors.mutedForeground, fontWeight: dateFilter === val ? "600" : "400" }]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <FieldSelect
          label="Proje"
          value={selectedProjectId}
          options={[{ label: "Tüm Projeler", value: "all" }, ...projectList.map((p) => ({ label: p.name, value: p.id }))]}
          onSelect={setSelectedProjectId}
        />
        {workGroups.length > 0 && (
          <FieldSelect
            label="İş Grubu"
            value={selectedWorkGroup}
            options={[{ label: "Tüm İş Grupları", value: "all" }, ...workGroups.map((w) => ({ label: w, value: w }))]}
            onSelect={setSelectedWorkGroup}
          />
        )}
        {costGroups.length > 0 && (
          <FieldSelect
            label="Rayiç Grubu"
            value={selectedCostGroup}
            options={[{ label: "Tüm Rayiç Grupları", value: "all" }, ...costGroups.map((c) => ({ label: c, value: c }))]}
            onSelect={setSelectedCostGroup}
          />
        )}
      </Card>

      {tab === "Mali" && (
        <>
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Finansal Özet</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam Gelir</Text>
                <Text style={[styles.statValue, { color: colors.success }]}>{formatCurrency(totalIncome)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam Gider</Text>
                <Text style={[styles.statValue, { color: colors.destructive }]}>{formatCurrency(totalExpense)}</Text>
              </View>
            </View>
            <View style={[styles.netRow, { backgroundColor: (net >= 0 ? colors.success : colors.destructive) + "12", borderRadius: colors.radius }]}>
              <Text style={[styles.netLabel, { color: colors.mutedForeground }]}>Net Kar/Zarar</Text>
              <Text style={[styles.netValue, { color: net >= 0 ? colors.success : colors.destructive }]}>{formatCurrency(net)}</Text>
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Vergi Özeti (KDV)</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam KDV (Fatura)</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatCurrency(totalKDV)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Faturalar</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{invoicesInRange.length} fatura</Text>
              </View>
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Fatura Durumu</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam Satış</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatCurrency(totalInvoiceSales)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Ödenmemiş</Text>
                <Text style={[styles.statValue, { color: colors.destructive }]}>{unpaidInvoices} fatura</Text>
              </View>
            </View>
          </Card>

          {expenseCategories.length > 0 && (
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Gider Kategorileri</Text>
              {expenseCategories.map(([kind, amount]) => (
                <MiniBar key={kind} label={kind} value={amount} max={maxExpense} color={colors.destructive} />
              ))}
            </Card>
          )}

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Bütçe Özeti</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam Bütçe</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{formatCurrency(totalBudget)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Bütçe Kalemleri</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{budgetItems?.length ?? 0}</Text>
              </View>
            </View>
          </Card>
        </>
      )}

      {tab === "Operasyonel" && (
        <>
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Görev Durumları</Text>
            <View style={styles.tagGrid}>
              {Object.entries(taskStatusCount).map(([status, count]) => (
                <View key={status} style={[styles.tagItem, { backgroundColor: (TASK_COLORS[status] ?? colors.primary) + "18", borderRadius: colors.radius }]}>
                  <Text style={[styles.tagCount, { color: TASK_COLORS[status] ?? colors.primary }]}>{count}</Text>
                  <Text style={[styles.tagLabel, { color: TASK_COLORS[status] ?? colors.primary }]}>{status}</Text>
                </View>
              ))}
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>İşgücü & Saha</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Toplam Mesai</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{totalHours.toLocaleString("tr-TR")} saat</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Şantiye Kayıtları</Text>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{diary?.length ?? 0} gün</Text>
              </View>
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Genel İstatistikler</Text>
            {[
              { label: "Toplam Görev", value: String(taskList.length) },
              { label: "Tamamlanan", value: String(taskStatusCount["Tamamlandı"] ?? 0) },
              { label: "Devam Eden", value: String(taskStatusCount["Devam Ediyor"] ?? 0) },
              { label: "Tüm İşlemler", value: String(txList.length) },
            ].map(({ label, value }) => (
              <View key={label} style={[styles.listRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.listLabel, { color: colors.mutedForeground }]}>{label}</Text>
                <Text style={[styles.listValue, { color: colors.foreground }]}>{value}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      {tab === "Projeler" && (
        <>
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Proje Durumları</Text>
            <View style={styles.tagGrid}>
              {Object.entries(statusCount).map(([status, count]) => (
                <View key={status} style={[styles.tagItem, { backgroundColor: (STATUS_COLORS[status] ?? colors.primary) + "18", borderRadius: colors.radius }]}>
                  <Text style={[styles.tagCount, { color: STATUS_COLORS[status] ?? colors.primary }]}>{count}</Text>
                  <Text style={[styles.tagLabel, { color: STATUS_COLORS[status] ?? colors.primary }]}>{status}</Text>
                </View>
              ))}
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Proje Bazlı Gelir</Text>
            {projectList.slice(0, 6).map((p) => {
              const income = txList.filter((t) => t.projectId === p.id && t.type === "Gelir").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
              return income > 0 ? <MiniBar key={p.id} label={p.name} value={income} max={totalIncome || 1} color={colors.success} /> : null;
            })}
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Proje Bazlı Gider</Text>
            {projectList.slice(0, 6).map((p) => {
              const expense = txList.filter((t) => t.projectId === p.id && t.type === "Gider").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
              return expense > 0 ? <MiniBar key={p.id} label={p.name} value={expense} max={totalExpense || 1} color={colors.destructive} /> : null;
            })}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 12, paddingBottom: 40 },
  tabRow: { flexDirection: "row", borderWidth: 1, borderRadius: 10, padding: 4, gap: 4, marginBottom: 4 },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: "center" },
  tabText: { fontSize: 13 },
  dateFilterRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  dateChip: { flex: 1, borderWidth: 1, paddingVertical: 8, alignItems: "center" },
  dateChipText: { fontSize: 13 },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginBottom: 14 },
  statRow: { flexDirection: "row", gap: 16, marginBottom: 12 },
  stat: { flex: 1 },
  statLabel: { fontSize: 12, marginBottom: 4 },
  statValue: { fontSize: 17, fontWeight: "700" },
  netRow: { padding: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  netLabel: { fontSize: 13 },
  netValue: { fontSize: 20, fontWeight: "700" },
  tagGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tagItem: { padding: 14, alignItems: "center", minWidth: 90 },
  tagCount: { fontSize: 26, fontWeight: "700" },
  tagLabel: { fontSize: 12, fontWeight: "500", marginTop: 4 },
  listRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1 },
  listLabel: { fontSize: 14 },
  listValue: { fontSize: 14, fontWeight: "600" },
});

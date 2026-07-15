import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { BudgetItem, Project, SiteDiaryEntry, Task, TimesheetEntry, Transaction } from "@/lib/types";

type DetailTab = "Özet" | "Bütçe" | "Görevler" | "İşlemler" | "Şantiye";

const STATUS_COLOR: Record<string, string> = { "Planlama": "#6b7a8d", "Devam Ediyor": "#0d6dc5", "Tamamlandı": "#059669", "Askıda": "#dc2626" };

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function ProjectDetailScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [tab, setTab] = useState<DetailTab>("Özet");

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: () => api.get<Project>(`/projects/${id}`),
  });
  const { data: budgetItems } = useQuery({
    queryKey: ["budget-items", id],
    queryFn: () => api.get<BudgetItem[]>(`/budget-items?projectId=${id}`),
    enabled: !!id,
  });
  const { data: transactions } = useQuery({
    queryKey: ["transactions", id],
    queryFn: () => api.get<Transaction[]>("/transactions"),
    enabled: !!id,
  });
  const { data: tasks } = useQuery({
    queryKey: ["tasks", id],
    queryFn: () => api.get<Task[]>("/tasks"),
    enabled: !!id,
  });
  const { data: diary } = useQuery({
    queryKey: ["site-diary", id],
    queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary"),
    enabled: !!id,
  });
  const { data: timesheets } = useQuery({
    queryKey: ["timesheets", id],
    queryFn: () => api.get<TimesheetEntry[]>("/timesheets"),
    enabled: !!id,
  });

  useEffect(() => {
    if (project?.name) {
      navigation.setOptions({ title: project.name });
    }
  }, [project?.name]);

  if (isLoading || !project) return <LoadingScreen />;

  const projectTransactions = (transactions ?? []).filter((t) => String(t.projectId) === String(id));
  const projectTasks = (tasks ?? []).filter((t) => String(t.projectId) === String(id));
  const projectDiary = (diary ?? []).filter((d) => String(d.projectId) === String(id));
  const projectTimesheets = (timesheets ?? []).filter((t) => String(t.projectId) === String(id));

  const totalIncome = projectTransactions.filter((t) => t.type === "Gelir").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = projectTransactions.filter((t) => t.type === "Gider").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalBudget = (budgetItems ?? []).reduce((s, i) => s + parseFloat(i.totalCost ?? "0"), 0);
  const totalHours = projectTimesheets.reduce((s, t) => s + parseFloat(t.hoursWorked ?? "0"), 0);
  const completedTasks = projectTasks.filter((t) => t.status === "Tamamlandı").length;
  const statusColor = STATUS_COLOR[project.status] ?? colors.primary;

  const TABS: DetailTab[] = ["Özet", "Bütçe", "Görevler", "İşlemler", "Şantiye"];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Project header */}
      <View style={[styles.projectHeader, { backgroundColor: statusColor }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerInfo}>
            <Text style={styles.projectName}>{project.name}</Text>
            <Text style={styles.projectStatus}>{project.status}</Text>
          </View>
        </View>
        {project.location && (
          <View style={styles.headerMeta}>
            <Feather name="map-pin" size={13} color="rgba(255,255,255,0.8)" />
            <Text style={styles.headerMetaText}>{project.location}</Text>
          </View>
        )}
        {(project.startDate || project.endDate) && (
          <View style={styles.headerMeta}>
            <Feather name="calendar" size={13} color="rgba(255,255,255,0.8)" />
            <Text style={styles.headerMetaText}>
              {project.startDate ?? "?"} → {project.endDate ?? "?"}
            </Text>
          </View>
        )}
      </View>

      {/* Tab bar */}
      <View style={[styles.tabBar, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarContent}>
          {TABS.map((t) => (
            <TouchableOpacity key={t} style={[styles.tabBtn, tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]} onPress={() => setTab(t)}>
              <Text style={[styles.tabText, { color: tab === t ? colors.primary : colors.mutedForeground, fontWeight: tab === t ? "600" : "400" }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === "Özet" && (
          <>
            <View style={styles.kpiRow}>
              <View style={[styles.kpi, { backgroundColor: colors.success + "18", borderRadius: colors.radius }]}>
                <Text style={[styles.kpiValue, { color: colors.success }]}>{formatCurrency(totalIncome)}</Text>
                <Text style={[styles.kpiLabel, { color: colors.success }]}>Gelir</Text>
              </View>
              <View style={[styles.kpi, { backgroundColor: colors.destructive + "18", borderRadius: colors.radius }]}>
                <Text style={[styles.kpiValue, { color: colors.destructive }]}>{formatCurrency(totalExpense)}</Text>
                <Text style={[styles.kpiLabel, { color: colors.destructive }]}>Gider</Text>
              </View>
            </View>
            <View style={styles.kpiRow}>
              <View style={[styles.kpi, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
                <Text style={[styles.kpiValue, { color: colors.primary }]}>{formatCurrency(totalBudget)}</Text>
                <Text style={[styles.kpiLabel, { color: colors.primary }]}>Bütçe</Text>
              </View>
              <View style={[styles.kpi, { backgroundColor: colors.accent, borderRadius: colors.radius }]}>
                <Text style={[styles.kpiValue, { color: colors.foreground }]}>{totalHours} saat</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Mesai</Text>
              </View>
            </View>
            <Card>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Proje Bilgileri</Text>
              {[
                { label: "Durum", value: project.status },
                { label: "Alan", value: project.area ? `${project.area} m²` : "-" },
                { label: "Sözleşme Türü", value: project.contractType ?? "-" },
                { label: "Sözleşme Tutarı", value: project.contractAmount ? formatCurrency(parseFloat(project.contractAmount)) : "-" },
                { label: "Kâr Marjı", value: project.profitMargin ? `%${project.profitMargin}` : "-" },
                { label: "Toplam Görev", value: String(projectTasks.length) },
                { label: "Tamamlanan Görev", value: `${completedTasks} / ${projectTasks.length}` },
                { label: "Şantiye Kaydı", value: String(projectDiary.length) },
              ].map(({ label, value }) => (
                <View key={label} style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
                  <Text style={[styles.infoValue, { color: colors.foreground }]}>{value}</Text>
                </View>
              ))}
            </Card>
            {project.description && (
              <Card>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>Açıklama</Text>
                <Text style={[styles.description, { color: colors.foreground }]}>{project.description}</Text>
              </Card>
            )}
          </>
        )}

        {tab === "Bütçe" && (
          <>
            <View style={[styles.totalRow, { backgroundColor: colors.primary + "18", borderRadius: colors.radius, margin: 16 }]}>
              <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam Bütçe</Text>
              <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(totalBudget)}</Text>
            </View>
            {(budgetItems ?? []).length === 0 ? (
              <EmptyState icon="bar-chart-2" title="Bütçe kalemi yok" subtitle="Bu projeye bütçe kalemi ekleyin." />
            ) : (
              (budgetItems ?? []).map((item) => (
                <Card key={item.id}>
                  <Text style={[styles.budgetName, { color: colors.foreground }]}>{item.name}</Text>
                  {item.isGrubu && <Text style={[styles.budgetGroup, { color: colors.mutedForeground }]}>{item.isGrubu}</Text>}
                  <View style={styles.budgetMeta}>
                    <Text style={[styles.budgetQty, { color: colors.mutedForeground }]}>{item.quantity ?? 0} {item.unit ?? ""}</Text>
                    <Text style={[styles.budgetAmount, { color: colors.foreground }]}>{formatCurrency(parseFloat(item.totalCost ?? "0"))}</Text>
                  </View>
                </Card>
              ))
            )}
          </>
        )}

        {tab === "Görevler" && (
          projectTasks.length === 0 ? <EmptyState icon="check-square" title="Görev yok" subtitle="Bu projeye görev ekleyin." /> :
          projectTasks.map((task) => (
            <Card key={task.id}>
              <View style={styles.taskRow}>
                <Text style={[styles.taskTitle, { color: colors.foreground }]} numberOfLines={2}>{task.title}</Text>
                <StatusBadge status={task.status} />
              </View>
              {task.dueDate && <Text style={[styles.taskDue, { color: colors.mutedForeground }]}>Bitiş: {task.dueDate}</Text>}
              {task.progress != null && task.progress > 0 && (
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${Math.min(task.progress, 100)}%` as any, backgroundColor: colors.primary }]} />
                </View>
              )}
            </Card>
          ))
        )}

        {tab === "İşlemler" && (
          projectTransactions.length === 0 ? <EmptyState icon="repeat" title="İşlem yok" subtitle="Bu projeye işlem ekleyin." /> :
          projectTransactions.slice(0, 20).map((tx) => (
            <Card key={tx.id}>
              <View style={styles.txRow}>
                <View style={styles.txInfo}>
                  <Text style={[styles.txDesc, { color: colors.foreground }]} numberOfLines={1}>{tx.description ?? "(Açıklama yok)"}</Text>
                  <Text style={[styles.txDate, { color: colors.mutedForeground }]}>{tx.date}</Text>
                </View>
                <Text style={[styles.txAmount, { color: tx.type === "Gelir" ? colors.success : colors.destructive }]}>
                  {tx.type === "Gelir" ? "+" : "-"}{formatCurrency(parseFloat(tx.amount))}
                </Text>
              </View>
            </Card>
          ))
        )}

        {tab === "Şantiye" && (
          projectDiary.length === 0 ? <EmptyState icon="book-open" title="Şantiye kaydı yok" subtitle="Bu projeye şantiye kaydı ekleyin." /> :
          projectDiary.slice(0, 20).map((entry) => (
            <Card key={entry.id}>
              <Text style={[styles.diaryDate, { color: colors.primary }]}>{entry.date}</Text>
              {entry.notes && <Text style={[styles.diaryNotes, { color: colors.foreground }]} numberOfLines={3}>{entry.notes}</Text>}
              {entry.workerCount != null && (
                <View style={styles.diaryMeta}><Feather name="users" size={12} color={colors.mutedForeground} /><Text style={[styles.diaryMetaText, { color: colors.mutedForeground }]}>{entry.workerCount} işçi</Text></View>
              )}
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  projectHeader: { padding: 20, paddingTop: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  headerInfo: { flex: 1 },
  projectName: { fontSize: 20, fontWeight: "700", color: "#fff" },
  projectStatus: { fontSize: 13, color: "rgba(255,255,255,0.8)", marginTop: 4 },
  headerMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  headerMetaText: { fontSize: 13, color: "rgba(255,255,255,0.85)" },
  tabBar: { borderBottomWidth: 1 },
  tabBarContent: { paddingHorizontal: 16 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabText: { fontSize: 14 },
  content: { padding: 16, paddingBottom: 40 },
  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  kpi: { flex: 1, padding: 14 },
  kpiValue: { fontSize: 15, fontWeight: "700" },
  kpiLabel: { fontSize: 11, fontWeight: "500", marginTop: 3 },
  cardTitle: { fontSize: 15, fontWeight: "700", marginBottom: 12 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 9, borderBottomWidth: 1 },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: "600", maxWidth: "55%" as any, textAlign: "right" },
  description: { fontSize: 14, lineHeight: 22 },
  totalRow: { padding: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { fontSize: 13, fontWeight: "500" },
  totalValue: { fontSize: 20, fontWeight: "700" },
  budgetName: { fontSize: 14, fontWeight: "600", marginBottom: 4 },
  budgetGroup: { fontSize: 12, marginBottom: 8 },
  budgetMeta: { flexDirection: "row", justifyContent: "space-between" },
  budgetQty: { fontSize: 12 },
  budgetAmount: { fontSize: 15, fontWeight: "700" },
  taskRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 6 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: "600" },
  taskDue: { fontSize: 12 },
  progressBar: { height: 4, backgroundColor: "#e0e0e0", borderRadius: 2, marginTop: 8, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txDate: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: "700" },
  diaryDate: { fontSize: 14, fontWeight: "600", marginBottom: 6 },
  diaryNotes: { fontSize: 13, lineHeight: 18 },
  diaryMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8 },
  diaryMetaText: { fontSize: 12 },
});

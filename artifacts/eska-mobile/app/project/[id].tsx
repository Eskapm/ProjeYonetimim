import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { BudgetItem, Project, SiteDiaryEntry, Task, TimesheetEntry, Transaction } from "@/lib/types";

type DetailTab = "Özet" | "Bütçe" | "Görevler" | "İşlemler" | "Şantiye";

const STATUS_COLOR: Record<string, string> = {
  "Planlama": "#6b7a8d",
  "Devam Ediyor": "#0d6dc5",
  "Tamamlandı": "#059669",
  "Askıda": "#dc2626",
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

interface QuickAction {
  icon: string;
  label: string;
  route: string;
  color: string;
}

export default function ProjectDetailScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { setActiveProjectId } = useProjectContext();
  const [tab, setTab] = React.useState<DetailTab>("Özet");
  const didSetActive = useRef(false);
  const qc = useQueryClient();
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Project>>({});

  const STATUS_OPTIONS = [
    { label: "Planlama", value: "Planlama" },
    { label: "Devam Ediyor", value: "Devam Ediyor" },
    { label: "Tamamlandı", value: "Tamamlandı" },
    { label: "Askıda", value: "Askıda" },
  ];
  const CONTRACT_TYPE_OPTIONS = [
    { label: "Götürü Bedel", value: "Götürü Bedel" },
    { label: "Birim Fiyat", value: "Birim Fiyat" },
    { label: "Maliyet + Kâr", value: "Maliyet + Kâr" },
    { label: "Diğer", value: "Diğer" },
  ];

  const updateMutation = useMutation({
    mutationFn: (body: Partial<Project>) => api.patch(`/projects/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", id] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      setShowEdit(false);
    },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });

  const openEdit = () => {
    if (project) setEditForm({ ...project });
    setShowEdit(true);
  };

  // Set this project as active when entering detail
  useEffect(() => {
    if (id && !didSetActive.current) {
      didSetActive.current = true;
      setActiveProjectId(id);
    }
  }, [id]);

  const { data: project, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["project", id],
    queryFn: () => api.get<Project>(`/projects/${id}`),
    retry: (failureCount, err) => {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("404") || msg.toLowerCase().includes("bulunamadı")) return false;
      return failureCount < 2;
    },
  });
  const { data: budgetItems } = useQuery({
    queryKey: ["budget-items", id],
    queryFn: () => api.get<BudgetItem[]>(`/budget-items?projectId=${id}`),
    enabled: !!id,
  });
  const { data: transactions } = useQuery({
    queryKey: ["transactions", { projectId: id }],
    queryFn: () => api.get<Transaction[]>(`/transactions?projectId=${id}`),
    enabled: !!id,
  });
  const { data: tasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.get<Task[]>("/tasks"),
    enabled: !!id,
  });
  const { data: diary } = useQuery({
    queryKey: ["site-diary"],
    queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary"),
    enabled: !!id,
  });
  const { data: timesheets } = useQuery({
    queryKey: ["timesheets"],
    queryFn: () => api.get<TimesheetEntry[]>("/timesheets"),
    enabled: !!id,
  });

  useEffect(() => {
    if (project?.name) {
      navigation.setOptions({ title: project.name });
    }
  }, [project?.name]);

  if (isLoading) return <LoadingScreen />;

  const isNotFound =
    isError &&
    (error instanceof Error
      ? error.message.includes("404") || error.message.toLowerCase().includes("bulunamadı")
      : false);

  if (isError && !isNotFound) {
    return (
      <View style={[notFoundStyles.container, { backgroundColor: colors.background }]}>
        <Feather name="wifi-off" size={48} color={colors.mutedForeground} />
        <Text style={[notFoundStyles.title, { color: colors.foreground }]}>Bağlantı Hatası</Text>
        <Text style={[notFoundStyles.subtitle, { color: colors.mutedForeground }]}>
          {error instanceof Error ? error.message : "Proje yüklenemedi."}
        </Text>
        <TouchableOpacity
          style={[notFoundStyles.btn, { backgroundColor: colors.primary }]}
          onPress={() => refetch()}
        >
          <Feather name="refresh-cw" size={16} color="#fff" />
          <Text style={notFoundStyles.btnText}>Tekrar Dene</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={[notFoundStyles.link, { color: colors.mutedForeground }]}>Geri Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!project) {
    return (
      <View style={[notFoundStyles.container, { backgroundColor: colors.background }]}>
        <Feather name="folder" size={48} color={colors.mutedForeground} />
        <Text style={[notFoundStyles.title, { color: colors.foreground }]}>Proje Bulunamadı</Text>
        <Text style={[notFoundStyles.subtitle, { color: colors.mutedForeground }]}>
          Bu proje silinmiş veya erişim izniniz yok.
        </Text>
        <TouchableOpacity
          style={[notFoundStyles.btn, { backgroundColor: colors.primary }]}
          onPress={() => router.back()}
        >
          <Feather name="arrow-left" size={16} color="#fff" />
          <Text style={notFoundStyles.btnText}>Geri Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const projectTransactions = transactions ?? [];
  const projectTasks = (tasks ?? []).filter((t) => String(t.projectId) === String(id));
  const projectDiary = (diary ?? []).filter((d) => String(d.projectId) === String(id));
  const projectTimesheets = (timesheets ?? []).filter((t) => String(t.projectId) === String(id));

  const totalIncome = projectTransactions.filter((t) => t.type === "Gelir").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = projectTransactions.filter((t) => t.type === "Gider").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalBudget = (budgetItems ?? []).reduce((s, i) => s + parseFloat(i.totalCost ?? "0"), 0);
  const totalHours = projectTimesheets.reduce((s, t) => s + parseFloat(t.hours ?? "0"), 0);
  const completedTasks = projectTasks.filter((t) => t.status === "Tamamlandı").length;
  const statusColor = STATUS_COLOR[project.status] ?? colors.primary;
  const recentTransactions = [...projectTransactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const TABS: DetailTab[] = ["Özet", "Bütçe", "Görevler", "İşlemler", "Şantiye"];

  const quickActions: QuickAction[] = [
    { icon: "repeat", label: "İşlem Ekle", route: `/transaction-list?projectId=${id}&openForm=1`, color: colors.primary },
    { icon: "file", label: "Sözleşme Ekle", route: `/contracts?projectId=${id}&openForm=1`, color: "#0891b2" },
    { icon: "bar-chart-2", label: "Bütçe Ekle", route: `/budget?projectId=${id}&openForm=1`, color: "#d4820a" },
    { icon: "trending-up", label: "Hakediş Ekle", route: `/hakedis?projectId=${id}&openForm=1`, color: "#dc2626" },
    { icon: "calendar", label: "Ödeme Planı", route: `/payment-plans?projectId=${id}&openForm=1`, color: "#059669" },
    { icon: "book-open", label: "Şantiye Kaydı", route: `/site-diary?projectId=${id}&openForm=1`, color: "#7c3aed" },
    { icon: "clock", label: "Puantaj Ekle", route: `/timesheet?projectId=${id}&openForm=1`, color: "#c2410c" },
    { icon: "file-text", label: "Fatura Ekle", route: `/invoices?projectId=${id}&openForm=1`, color: "#8b5cf6" },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Project header */}
      <View style={[styles.projectHeader, { backgroundColor: statusColor }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerInfo}>
            <Text style={styles.projectName}>{project.name}</Text>
            <Text style={styles.projectStatus}>{project.status}</Text>
          </View>
          <TouchableOpacity onPress={openEdit} style={styles.editBtn}>
            <Feather name="edit-2" size={16} color="rgba(255,255,255,0.9)" />
          </TouchableOpacity>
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
            <TouchableOpacity
              key={t}
              style={[styles.tabBtn, tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
              onPress={() => setTab(t)}
            >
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

            {/* Recent Transactions */}
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Son İşlemler</Text>
            {recentTransactions.length === 0 ? (
              <View style={[styles.emptyTxBox, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
                <Text style={[styles.emptyTxText, { color: colors.mutedForeground }]}>Henüz işlem yok</Text>
                <TouchableOpacity onPress={() => router.push(`/transaction-list?projectId=${id}&openForm=1` as any)}>
                  <Text style={[styles.emptyTxLink, { color: colors.primary }]}>İşlem ekle →</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Card>
                {recentTransactions.map((tx, idx) => (
                  <View
                    key={tx.id}
                    style={[
                      styles.recentTxRow,
                      { borderBottomColor: colors.border },
                      idx < recentTransactions.length - 1 && styles.recentTxBorder,
                    ]}
                  >
                    <View style={styles.recentTxInfo}>
                      <Text style={[styles.recentTxDesc, { color: colors.foreground }]} numberOfLines={1}>
                        {tx.description ?? "(Açıklama yok)"}
                      </Text>
                      <Text style={[styles.recentTxDate, { color: colors.mutedForeground }]}>{tx.date}</Text>
                    </View>
                    <Text style={[styles.recentTxAmount, { color: tx.type === "Gelir" ? colors.success : colors.destructive }]}>
                      {tx.type === "Gelir" ? "+" : "-"}{formatCurrency(parseFloat(tx.amount))}
                    </Text>
                  </View>
                ))}
                {projectTransactions.length > 5 && (
                  <TouchableOpacity
                    style={styles.recentTxMore}
                    onPress={() => setTab("İşlemler")}
                  >
                    <Text style={[styles.recentTxMoreText, { color: colors.primary }]}>
                      Tümünü gör ({projectTransactions.length})
                    </Text>
                    <Feather name="chevron-right" size={14} color={colors.primary} />
                  </TouchableOpacity>
                )}
              </Card>
            )}

            {/* Quick Actions */}
            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 16 }]}>Hızlı Ekle</Text>
            <View style={styles.quickGrid}>
              {quickActions.map((qa) => (
                <TouchableOpacity
                  key={qa.label}
                  style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}
                  onPress={() => router.push(qa.route as any)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.quickIcon, { backgroundColor: qa.color + "18" }]}>
                    <Feather name={qa.icon as any} size={18} color={qa.color} />
                  </View>
                  <Text style={[styles.quickLabel, { color: colors.foreground }]} numberOfLines={2}>{qa.label}</Text>
                </TouchableOpacity>
              ))}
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
                { label: "Tamamlanan", value: `${completedTasks} / ${projectTasks.length}` },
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
            <View style={[styles.totalRow, { backgroundColor: colors.primary + "18", borderRadius: colors.radius, marginBottom: 12 }]}>
              <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam Bütçe</Text>
              <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(totalBudget)}</Text>
            </View>
            <TouchableOpacity
              style={[styles.addRowBtn, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "40", borderRadius: colors.radius }]}
              onPress={() => router.push(`/budget?projectId=${id}&openForm=1` as any)}
            >
              <Feather name="plus" size={16} color={colors.primary} />
              <Text style={[styles.addRowText, { color: colors.primary }]}>Bütçe Kalemi Ekle</Text>
            </TouchableOpacity>
            {(budgetItems ?? []).length === 0 ? (
              <EmptyState icon="bar-chart-2" title="Bütçe kalemi yok" subtitle="Yukarıdaki butona basarak ekleyin." />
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
          projectTasks.length === 0
            ? <EmptyState icon="check-square" title="Görev yok" subtitle="Bu projeye görev ekleyin." />
            : projectTasks.map((task) => (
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
            <TouchableOpacity
              style={[styles.addRowBtn, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "40", borderRadius: colors.radius }]}
              onPress={() => router.push(`/transaction-list?projectId=${id}&openForm=1` as any)}
            >
              <Feather name="plus" size={16} color={colors.primary} />
              <Text style={[styles.addRowText, { color: colors.primary }]}>İşlem Ekle</Text>
            </TouchableOpacity>
            {projectTransactions.length === 0
              ? <EmptyState icon="repeat" title="İşlem yok" subtitle="Yukarıdaki butona basarak ekleyin." />
              : projectTransactions.slice(0, 30).map((tx) => (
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
            }
          </>
        )}

        {tab === "Şantiye" && (
          <>
            <TouchableOpacity
              style={[styles.addRowBtn, { backgroundColor: "#7c3aed12", borderColor: "#7c3aed40", borderRadius: colors.radius }]}
              onPress={() => router.push(`/site-diary?projectId=${id}&openForm=1` as any)}
            >
              <Feather name="plus" size={16} color="#7c3aed" />
              <Text style={[styles.addRowText, { color: "#7c3aed" }]}>Şantiye Kaydı Ekle</Text>
            </TouchableOpacity>
            {projectDiary.length === 0
              ? <EmptyState icon="book-open" title="Şantiye kaydı yok" subtitle="Yukarıdaki butona basarak ekleyin." />
              : projectDiary.slice(0, 20).map((entry) => (
                <Card key={entry.id}>
                  <Text style={[styles.diaryDate, { color: colors.primary }]}>{entry.date}</Text>
                  {entry.notes && <Text style={[styles.diaryNotes, { color: colors.foreground }]} numberOfLines={3}>{entry.notes}</Text>}
                  {entry.totalWorkers != null && (
                    <View style={styles.diaryMeta}>
                      <Feather name="users" size={12} color={colors.mutedForeground} />
                      <Text style={[styles.diaryMetaText, { color: colors.mutedForeground }]}>{entry.totalWorkers} işçi</Text>
                    </View>
                  )}
                </Card>
              ))
            }
          </>
        )}
      </ScrollView>

      {/* Proje Düzenleme Formu */}
      <FormSheet
        visible={showEdit}
        title="Projeyi Düzenle"
        onClose={() => setShowEdit(false)}
        onSave={() => updateMutation.mutate(editForm)}
        saving={updateMutation.isPending}
      >
        <FieldInput
          label="Proje Adı"
          required
          value={editForm.name ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, name: v }))}
          placeholder="Proje adını girin"
        />
        <FieldSelect
          label="Durum"
          value={editForm.status ?? ""}
          options={STATUS_OPTIONS}
          onSelect={(v) => setEditForm((f) => ({ ...f, status: v }))}
        />
        <FieldInput
          label="Konum"
          value={editForm.location ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, location: v }))}
          placeholder="Proje konumu"
        />
        <FieldInput
          label="Başlangıç Tarihi"
          value={editForm.startDate ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, startDate: v }))}
          placeholder="YYYY-AA-GG"
          keyboardType="numeric"
        />
        <FieldInput
          label="Bitiş Tarihi"
          value={editForm.endDate ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, endDate: v }))}
          placeholder="YYYY-AA-GG"
          keyboardType="numeric"
        />
        <FieldSelect
          label="Sözleşme Türü"
          value={editForm.contractType ?? ""}
          options={CONTRACT_TYPE_OPTIONS}
          onSelect={(v) => setEditForm((f) => ({ ...f, contractType: v }))}
        />
        <FieldInput
          label="Sözleşme Tutarı (₺)"
          value={editForm.contractAmount ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, contractAmount: v }))}
          placeholder="0"
          keyboardType="numeric"
        />
        <FieldInput
          label="Alan (m²)"
          value={editForm.area ? String(editForm.area) : ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, area: v }))}
          placeholder="0"
          keyboardType="numeric"
        />
        <FieldInput
          label="Kâr Marjı (%)"
          value={editForm.profitMargin ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, profitMargin: v }))}
          placeholder="0"
          keyboardType="numeric"
        />
        <FieldInput
          label="Açıklama"
          value={editForm.description ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, description: v }))}
          placeholder="Proje açıklaması..."
          multiline
        />
        <FieldInput
          label="Notlar"
          value={editForm.notes ?? ""}
          onChangeText={(v) => setEditForm((f) => ({ ...f, notes: v }))}
          placeholder="İç notlar..."
          multiline
        />
      </FormSheet>
    </View>
  );
}

const notFoundStyles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  title: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  subtitle: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  btn: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10, marginTop: 8 },
  btnText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  link: { fontSize: 14, marginTop: 4 },
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  projectHeader: { padding: 20, paddingTop: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  headerInfo: { flex: 1 },
  editBtn: { padding: 8, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)" },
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
  sectionTitle: { fontSize: 13, fontWeight: "700", marginBottom: 10, marginTop: 4, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  quickBtn: { width: "22%", alignItems: "center", padding: 12, gap: 8, borderWidth: 1 },
  quickIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  quickLabel: { fontSize: 11, fontWeight: "500", textAlign: "center" },
  addRowBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderWidth: 1, marginBottom: 12 },
  addRowText: { fontSize: 14, fontWeight: "600" },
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
  emptyTxBox: { padding: 16, borderWidth: 1, alignItems: "center", gap: 6, marginBottom: 12 },
  emptyTxText: { fontSize: 13 },
  emptyTxLink: { fontSize: 13, fontWeight: "600" },
  recentTxRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  recentTxBorder: { borderBottomWidth: 1 },
  recentTxInfo: { flex: 1 },
  recentTxDesc: { fontSize: 13, fontWeight: "500" },
  recentTxDate: { fontSize: 11, marginTop: 2 },
  recentTxAmount: { fontSize: 13, fontWeight: "700" },
  recentTxMore: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingTop: 10, marginTop: 4 },
  recentTxMoreText: { fontSize: 13, fontWeight: "600" },
});

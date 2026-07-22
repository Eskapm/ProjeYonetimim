import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Project, Task } from "@/lib/types";

const EMPTY: Partial<Task> = { title: "", status: "Beklemede", priority: "Orta", description: "", progress: 0 };
const STATUS_OPTS = [
  { label: "Beklemede", value: "Beklemede" },
  { label: "Devam Ediyor", value: "Devam Ediyor" },
  { label: "Tamamlandı", value: "Tamamlandı" },
  { label: "İptal", value: "İptal" },
];
const PRIORITY_OPTS = [
  { label: "Düşük", value: "Düşük" },
  { label: "Orta", value: "Orta" },
  { label: "Yüksek", value: "Yüksek" },
  { label: "Acil", value: "Acil" },
];
const PRIORITY_COLOR: Record<string, string> = { "Düşük": "#6b7a8d", "Orta": "#d4820a", "Yüksek": "#dc2626", "Acil": "#7c3aed" };
type FilterType = "Tümü" | "Beklemede" | "Devam Ediyor" | "Tamamlandı";

export default function WorkScheduleScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [filter, setFilter] = useState<FilterType>("Tümü");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [form, setForm] = useState<Partial<Task>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["tasks"], queryFn: () => api.get<Task[]>("/tasks") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Task>) => api.post("/tasks", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Task> }) => api.patch(`/tasks/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); setShowForm(false); setEditing(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const filtered = (data ?? []).filter((t) => filter === "Tümü" || t.status === filter);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (t: Task) => { setEditing(t); setForm({ ...t }); setShowForm(true); };
  const confirmDelete = (t: Task) => {
    Alert.alert("Sil", `"${t.title}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(t.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.title) { Alert.alert("Hata", "Görev başlığı gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {(["Tümü", "Beklemede", "Devam Ediyor", "Tamamlandı"] as FilterType[]).map((f) => (
          <TouchableOpacity key={f} style={[styles.filterBtn, filter === f && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, { color: filter === f ? colors.primary : colors.mutedForeground, fontWeight: filter === f ? "600" : "400" }]} numberOfLines={1}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="check-square" title="Görev bulunamadı" subtitle="Yeni bir görev ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.taskHeader}>
              <View style={styles.taskTitleRow}>
                <Text style={[styles.taskTitle, { color: colors.foreground }]} numberOfLines={2}>{item.title}</Text>
                {item.priority && (
                  <View style={[styles.priorityBadge, { backgroundColor: (PRIORITY_COLOR[item.priority] ?? colors.primary) + "20" }]}>
                    <Text style={[styles.priorityText, { color: PRIORITY_COLOR[item.priority] ?? colors.primary }]}>{item.priority}</Text>
                  </View>
                )}
              </View>
              <View style={styles.taskActions}>
                <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="edit-2" size={15} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={15} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
            {item.description && <Text style={[styles.taskDesc, { color: colors.mutedForeground }]} numberOfLines={2}>{item.description}</Text>}
            <View style={styles.taskFooter}>
              <StatusBadge status={item.status} />
              {item.dueDate && (
                <View style={styles.metaItem}><Feather name="calendar" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.dueDate}</Text></View>
              )}
              {(projects?.find(p => p.id === item.projectId)?.name ?? item.projectName) && (
                <View style={styles.metaItem}><Feather name="briefcase" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{projects?.find(p => p.id === item.projectId)?.name ?? item.projectName}</Text></View>
              )}
            </View>
            {item.progress != null && item.progress > 0 && (
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${Math.min(item.progress, 100)}%` as any, backgroundColor: colors.primary }]} />
              </View>
            )}
          </Card>
        )}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Görevi Düzenle" : "Yeni Görev"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Görev Başlığı" value={form.title ?? ""} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Görev adı" required />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Açıklama..." />
        <FieldSelect label="Durum" value={form.status ?? "Beklemede"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v as any })} />
        <FieldSelect label="Öncelik" value={form.priority ?? "Orta"} options={PRIORITY_OPTS} onSelect={(v) => setForm({ ...form, priority: v as any })} />
        <FieldInput label="Sorumlu Kişi" value={form.assignedTo ?? ""} onChangeText={(v) => setForm({ ...form, assignedTo: v })} placeholder="Ad Soyad" />
        <FieldInput label="Başlangıç Tarihi" value={form.startDate ?? ""} onChangeText={(v) => setForm({ ...form, startDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Bitiş Tarihi" value={form.dueDate ?? ""} onChangeText={(v) => setForm({ ...form, dueDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="İlerleme (%)" value={form.progress != null ? String(form.progress) : ""} onChangeText={(v) => setForm({ ...form, progress: parseInt(v) || 0 })} keyboardType="number-pad" placeholder="0-100" />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filterRow: { flexDirection: "row", paddingHorizontal: 12, borderBottomWidth: 1 },
  filterBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  filterText: { fontSize: 12 },
  list: { padding: 16, paddingBottom: 120 },
  taskHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 6 },
  taskTitleRow: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  taskTitle: { fontSize: 15, fontWeight: "600" },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  priorityText: { fontSize: 11, fontWeight: "600" },
  taskActions: { flexDirection: "row", gap: 12 },
  taskDesc: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  taskFooter: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  progressBar: { height: 4, backgroundColor: "#e0e0e0", borderRadius: 2, marginTop: 10, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

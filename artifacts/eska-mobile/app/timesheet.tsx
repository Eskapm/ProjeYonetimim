import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Project, TimesheetEntry } from "@/lib/types";

const EMPTY: Partial<TimesheetEntry> = { date: new Date().toISOString().split("T")[0], workerName: "", hoursWorked: "8", description: "" };

export default function TimesheetScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TimesheetEntry | null>(null);
  const [form, setForm] = useState<Partial<TimesheetEntry>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["timesheets"], queryFn: () => api.get<TimesheetEntry[]>("/timesheets") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<TimesheetEntry>) => api.post("/timesheets", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["timesheets"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<TimesheetEntry> }) => api.patch(`/timesheets/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["timesheets"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/timesheets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["timesheets"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (e: TimesheetEntry) => { setEditing(e); setForm({ ...e }); setShowForm(true); };
  const confirmDelete = (e: TimesheetEntry) => {
    Alert.alert("Sil", `${e.workerName} - ${e.date} kaydı silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(e.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.workerName || !form.date) { Alert.alert("Hata", "İşçi adı ve tarih gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  const totalHours = (data ?? []).reduce((s, e) => s + parseFloat(e.hoursWorked ?? "0"), 0);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.totalCard, { backgroundColor: colors.primary + "18", margin: 16, marginBottom: 8, borderRadius: colors.radius }]}>
        <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam Mesai</Text>
        <Text style={[styles.totalValue, { color: colors.primary }]}>{totalHours.toLocaleString("tr-TR")} saat</Text>
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="clock" title="Puantaj kaydı yok" subtitle="Yeni bir kayıt ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.row}>
              <View style={[styles.hoursBadge, { backgroundColor: colors.primary + "18" }]}>
                <Text style={[styles.hours, { color: colors.primary }]}>{item.hoursWorked}</Text>
                <Text style={[styles.hoursLabel, { color: colors.primary }]}>saat</Text>
              </View>
              <View style={styles.info}>
                <Text style={[styles.workerName, { color: colors.foreground }]}>{item.workerName ?? "Bilinmiyor"}</Text>
                <Text style={[styles.date, { color: colors.mutedForeground }]}>{item.date}</Text>
                {item.projectName && <Text style={[styles.project, { color: colors.mutedForeground }]}>{item.projectName}</Text>}
                {item.description && <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={1}>{item.description}</Text>}
              </View>
              <View style={styles.actions}>
                <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="edit-2" size={15} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={15} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Kaydı Düzenle" : "Yeni Puantaj"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="İşçi Adı" value={form.workerName ?? ""} onChangeText={(v) => setForm({ ...form, workerName: v })} placeholder="Ad Soyad" required />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldInput label="Çalışma Süresi (saat)" value={form.hoursWorked ?? ""} onChangeText={(v) => setForm({ ...form, hoursWorked: v })} keyboardType="decimal-pad" placeholder="8" />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Yapılan iş..." />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  totalCard: { padding: 14 },
  totalLabel: { fontSize: 13, fontWeight: "500" },
  totalValue: { fontSize: 22, fontWeight: "700", marginTop: 2 },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  hoursBadge: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  hours: { fontSize: 18, fontWeight: "700" },
  hoursLabel: { fontSize: 10, fontWeight: "500" },
  info: { flex: 1 },
  workerName: { fontSize: 15, fontWeight: "600" },
  date: { fontSize: 12, marginTop: 2 },
  project: { fontSize: 12, marginTop: 2 },
  desc: { fontSize: 12, marginTop: 2 },
  actions: { gap: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

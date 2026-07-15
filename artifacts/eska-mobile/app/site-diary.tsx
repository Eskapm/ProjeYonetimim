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
import { Project, SiteDiaryEntry } from "@/lib/types";

const EMPTY: Partial<SiteDiaryEntry> = { date: new Date().toISOString().split("T")[0], weather: "", notes: "", workDone: "", issues: "", workerCount: undefined };
const WEATHER_OPTS = [
  { label: "Güneşli", value: "sunny" },
  { label: "Bulutlu", value: "cloudy" },
  { label: "Yağmurlu", value: "rainy" },
  { label: "Karlı", value: "snowy" },
  { label: "Rüzgarlı", value: "windy" },
];
const WEATHER_ICON: Record<string, string> = { sunny: "sun", cloudy: "cloud", rainy: "cloud-rain", snowy: "cloud-snow", windy: "wind" };
const WEATHER_LABEL: Record<string, string> = { sunny: "Güneşli", cloudy: "Bulutlu", rainy: "Yağmurlu", snowy: "Karlı", windy: "Rüzgarlı" };

export default function SiteDiaryScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SiteDiaryEntry | null>(null);
  const [form, setForm] = useState<Partial<SiteDiaryEntry>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["site-diary"], queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<SiteDiaryEntry>) => api.post("/site-diary", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["site-diary"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<SiteDiaryEntry> }) => api.patch(`/site-diary/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["site-diary"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/site-diary/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["site-diary"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (e: SiteDiaryEntry) => { setEditing(e); setForm({ ...e }); setShowForm(true); };
  const confirmDelete = (e: SiteDiaryEntry) => {
    Alert.alert("Sil", `${e.date} tarihli kaydı silmek istiyor musunuz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(e.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.date) { Alert.alert("Hata", "Tarih gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="book-open" title="Şantiye kaydı yok" subtitle="Yeni bir kayıt ekleyin." />}
        renderItem={({ item }) => {
          const weatherIcon = item.weather ? (WEATHER_ICON[item.weather] ?? "cloud") : null;
          const weatherLabel = item.weather ? (WEATHER_LABEL[item.weather] ?? item.weather) : null;
          return (
            <Card>
              <View style={styles.cardHeader}>
                <View style={styles.dateRow}>
                  <Feather name="calendar" size={14} color={colors.primary} />
                  <Text style={[styles.date, { color: colors.primary }]}>{item.date}</Text>
                  {item.projectName && <Text style={[styles.projectTag, { color: colors.mutedForeground }]}>· {item.projectName}</Text>}
                </View>
                <View style={styles.actions}>
                  {weatherLabel && (
                    <View style={[styles.weatherBadge, { backgroundColor: colors.accent }]}>
                      <Feather name={weatherIcon as any} size={12} color={colors.mutedForeground} />
                      <Text style={[styles.weatherText, { color: colors.mutedForeground }]}>{weatherLabel}</Text>
                    </View>
                  )}
                  <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="edit-2" size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
              {item.notes && <Text style={[styles.notes, { color: colors.foreground }]}>{item.notes}</Text>}
              {item.workDone && <><Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Yapılan İşler</Text><Text style={[styles.sectionText, { color: colors.foreground }]}>{item.workDone}</Text></>}
              {item.issues && <><Text style={[styles.sectionLabel, { color: colors.destructive }]}>Sorunlar</Text><Text style={[styles.sectionText, { color: colors.foreground }]}>{item.issues}</Text></>}
              {item.workerCount != null && <View style={styles.workerRow}><Feather name="users" size={13} color={colors.mutedForeground} /><Text style={[styles.workerText, { color: colors.mutedForeground }]}>{item.workerCount} işçi</Text></View>}
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Kaydı Düzenle" : "Yeni Şantiye Kaydı"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldSelect label="Hava Durumu" value={form.weather ?? ""} options={[{ label: "Seçin", value: "" }, ...WEATHER_OPTS]} onSelect={(v) => setForm({ ...form, weather: v })} />
        <FieldInput label="İşçi Sayısı" value={form.workerCount != null ? String(form.workerCount) : ""} onChangeText={(v) => setForm({ ...form, workerCount: parseInt(v) || undefined })} keyboardType="number-pad" placeholder="0" />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setForm({ ...form, notes: v })} multiline placeholder="Genel notlar..." />
        <FieldInput label="Yapılan İşler" value={form.workDone ?? ""} onChangeText={(v) => setForm({ ...form, workDone: v })} multiline placeholder="Bugün yapılan çalışmalar..." />
        <FieldInput label="Sorunlar" value={form.issues ?? ""} onChangeText={(v) => setForm({ ...form, issues: v })} multiline placeholder="Karşılaşılan sorunlar..." />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: 16, paddingBottom: 120 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  date: { fontSize: 14, fontWeight: "600" },
  projectTag: { fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 12 },
  weatherBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  weatherText: { fontSize: 11 },
  notes: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  sectionLabel: { fontSize: 12, fontWeight: "600", marginTop: 6 },
  sectionText: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  workerRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  workerText: { fontSize: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

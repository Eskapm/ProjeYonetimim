import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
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

const EMPTY: Partial<SiteDiaryEntry> = { date: new Date().toISOString().split("T")[0], weather: "", notes: "", workDone: "", materialsUsed: "", issues: "", totalWorkers: undefined };
const WEATHER_OPTS = [
  { label: "Güneşli", value: "Güneşli" },
  { label: "Bulutlu", value: "Bulutlu" },
  { label: "Yağmurlu", value: "Yağmurlu" },
  { label: "Karlı", value: "Karlı" },
];
const WEATHER_ICON: Record<string, string> = { "Güneşli": "sun", "Bulutlu": "cloud", "Yağmurlu": "cloud-rain", "Karlı": "cloud-snow" };

type FormErrors = Partial<Record<"projectId" | "date" | "workDone", string>>;

export default function SiteDiaryScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const initDone = useRef(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SiteDiaryEntry | null>(null);
  const [form, setForm] = useState<Partial<SiteDiaryEntry>>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["site-diary"], queryFn: () => api.get<SiteDiaryEntry[]>("/site-diary") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const projectName = (id?: string) => (projects ?? []).find((p) => String(p.id) === String(id))?.name;

  const createMutation = useMutation({
    mutationFn: (body: Partial<SiteDiaryEntry>) => api.post("/site-diary", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["site-diary"] }); setShowForm(false); setForm(EMPTY); setErrors({}); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<SiteDiaryEntry> }) => api.patch(`/site-diary/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["site-diary"] }); setShowForm(false); setEditing(null); setErrors({}); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/site-diary/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["site-diary"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setErrors({}); setShowForm(true); };
  const openEdit = (e: SiteDiaryEntry) => { setEditing(e); setForm({ ...e }); setErrors({}); setShowForm(true); };
  const confirmDelete = (e: SiteDiaryEntry) => {
    Alert.alert("Sil", `${e.date} tarihli kaydı silmek istiyor musunuz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(e.id)) },
    ]);
  };

  const validate = (): FormErrors => {
    const errs: FormErrors = {};
    if (!form.projectId) errs.projectId = "Proje seçilmelidir.";
    if (!form.date) errs.date = "Tarih gereklidir.";
    if (!form.workDone?.trim()) errs.workDone = "Yapılan işler gereklidir.";
    return errs;
  };

  const handleSave = () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    const body: any = {
      ...form,
      weather: form.weather || null,
      materialsUsed: form.materialsUsed || null,
      totalWorkers: form.totalWorkers ?? null,
      issues: form.issues || null,
      notes: form.notes || null,
    };
    if (editing) updateMutation.mutate({ id: String(editing.id), body });
    else createMutation.mutate(body);
  };

  useEffect(() => {
    if (urlOpenForm === "1" && !initDone.current) {
      initDone.current = true;
      const pid = urlProjectId || activeProjectId || undefined;
      setEditing(null);
      setForm({ ...EMPTY, projectId: pid });
      setShowForm(true);
    }
  }, [urlOpenForm]);

  const setField = <K extends keyof Partial<SiteDiaryEntry>>(key: K, value: Partial<SiteDiaryEntry>[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof FormErrors]) {
      setErrors((e) => { const next = { ...e }; delete next[key as keyof FormErrors]; return next; });
    }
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
          const name = item.projectName ?? projectName(item.projectId);
          const weatherIcon = item.weather ? (WEATHER_ICON[item.weather] ?? "cloud") : null;
          return (
            <Card>
              <View style={styles.cardHeader}>
                <View style={styles.dateRow}>
                  <Feather name="calendar" size={14} color={colors.primary} />
                  <Text style={[styles.date, { color: colors.primary }]}>{item.date}</Text>
                  {name && <Text style={[styles.projectTag, { color: colors.mutedForeground }]}>· {name}</Text>}
                </View>
                <View style={styles.actions}>
                  {item.weather && (
                    <View style={[styles.weatherBadge, { backgroundColor: colors.accent }]}>
                      <Feather name={weatherIcon as any} size={12} color={colors.mutedForeground} />
                      <Text style={[styles.weatherText, { color: colors.mutedForeground }]}>{item.weather}</Text>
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
              {item.workDone && <><Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Yapılan İşler</Text><Text style={[styles.sectionText, { color: colors.foreground }]}>{item.workDone}</Text></>}
              {item.materialsUsed && <><Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Kullanılan Malzemeler</Text><Text style={[styles.sectionText, { color: colors.foreground }]}>{item.materialsUsed}</Text></>}
              {item.issues && <><Text style={[styles.sectionLabel, { color: colors.destructive }]}>Sorunlar</Text><Text style={[styles.sectionText, { color: colors.foreground }]}>{item.issues}</Text></>}
              {item.notes && <Text style={[styles.notes, { color: colors.foreground }]}>{item.notes}</Text>}
              <View style={styles.metaRow}>
                {item.totalWorkers != null && <View style={styles.metaItem}><Feather name="users" size={13} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.totalWorkers} işçi</Text></View>}
                {item.totalHours != null && parseFloat(item.totalHours) > 0 && <View style={styles.metaItem}><Feather name="clock" size={13} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.totalHours} saat</Text></View>}
              </View>
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Kaydı Düzenle" : "Yeni Şantiye Kaydı"} onClose={() => { setShowForm(false); setEditing(null); setErrors({}); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setField("projectId", v || undefined)} required error={errors.projectId} />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setField("date", v)} placeholder="YYYY-MM-DD" required error={errors.date} />
        <FieldSelect label="Hava Durumu" value={form.weather ?? ""} options={[{ label: "Seçin", value: "" }, ...WEATHER_OPTS]} onSelect={(v) => setField("weather", v)} />
        <FieldInput label="Yapılan İşler" value={form.workDone ?? ""} onChangeText={(v) => setField("workDone", v)} multiline placeholder="Bugün yapılan çalışmalar..." required error={errors.workDone} />
        <FieldInput label="Kullanılan Malzemeler" value={form.materialsUsed ?? ""} onChangeText={(v) => setField("materialsUsed", v)} multiline placeholder="Kullanılan malzemeler..." />
        <FieldInput label="İşçi Sayısı" value={form.totalWorkers != null ? String(form.totalWorkers) : ""} onChangeText={(v) => setField("totalWorkers", parseInt(v) || undefined)} keyboardType="number-pad" placeholder="0" hint="Puantaj kaydı varsa otomatik hesaplanır" />
        <FieldInput label="Sorunlar" value={form.issues ?? ""} onChangeText={(v) => setField("issues", v)} multiline placeholder="Karşılaşılan sorunlar..." />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setField("notes", v)} multiline placeholder="Genel notlar..." />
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
  notes: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  sectionLabel: { fontSize: 12, fontWeight: "600", marginTop: 6 },
  sectionText: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

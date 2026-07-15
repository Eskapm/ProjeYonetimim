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
import { Project, Subcontractor, TimesheetEntry } from "@/lib/types";

const IS_GRUBU_OPTS = [
  { label: "Kaba İmalat", value: "Kaba İmalat" },
  { label: "İnce İmalat", value: "İnce İmalat" },
  { label: "Mekanik Tesisat", value: "Mekanik Tesisat" },
  { label: "Elektrik Tesisat", value: "Elektrik Tesisat" },
  { label: "Çevre Düzenlemesi ve Altyapı", value: "Çevre Düzenlemesi ve Altyapı" },
  { label: "Genel Giderler ve Endirekt Giderler", value: "Genel Giderler ve Endirekt Giderler" },
];

const EMPTY: Partial<TimesheetEntry> = { date: new Date().toISOString().split("T")[0], isGrubu: "", workerCount: undefined, hours: "8", notes: "", subcontractorId: null };

type FormErrors = Partial<Record<"projectId" | "isGrubu" | "date" | "workerCount" | "hours", string>>;

export default function TimesheetScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const initDone = useRef(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TimesheetEntry | null>(null);
  const [form, setForm] = useState<Partial<TimesheetEntry>>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["timesheets"], queryFn: () => api.get<TimesheetEntry[]>("/timesheets") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: subcontractors } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const subcontractorOptions = [{ label: "Belirtilmedi", value: "" }, ...(subcontractors ?? []).map((s) => ({ label: s.name, value: String(s.id) }))];
  const projectName = (id?: string) => (projects ?? []).find((p) => String(p.id) === String(id))?.name;
  const subName = (id?: string | null) => (subcontractors ?? []).find((s) => String(s.id) === String(id))?.name;

  const createMutation = useMutation({
    mutationFn: (body: Partial<TimesheetEntry>) => api.post("/timesheets", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["timesheets"] }); setShowForm(false); setForm(EMPTY); setErrors({}); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<TimesheetEntry> }) => api.patch(`/timesheets/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["timesheets"] }); setShowForm(false); setEditing(null); setErrors({}); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/timesheets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["timesheets"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setErrors({}); setShowForm(true); };
  const openEdit = (e: TimesheetEntry) => { setEditing(e); setForm({ ...e, subcontractorId: e.subcontractorId ?? null }); setErrors({}); setShowForm(true); };
  const confirmDelete = (e: TimesheetEntry) => {
    Alert.alert("Sil", `${e.isGrubu} - ${e.date} kaydı silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(e.id)) },
    ]);
  };

  const validate = (): FormErrors => {
    const errs: FormErrors = {};
    if (!form.projectId) errs.projectId = "Proje seçilmelidir.";
    if (!form.isGrubu) errs.isGrubu = "İş grubu gereklidir.";
    if (!form.date) errs.date = "Tarih gereklidir.";
    if (form.workerCount == null || isNaN(form.workerCount)) errs.workerCount = "İşçi sayısı gereklidir.";
    if (!form.hours) errs.hours = "Çalışma saati gereklidir.";
    return errs;
  };

  const handleSave = () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    const body: any = { ...form, subcontractorId: form.subcontractorId || null, notes: form.notes || null };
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

  const setField = <K extends keyof Partial<TimesheetEntry>>(key: K, value: Partial<TimesheetEntry>[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof FormErrors]) {
      setErrors((e) => { const next = { ...e }; delete next[key as keyof FormErrors]; return next; });
    }
  };

  const totalWorkers = (data ?? []).reduce((s, e) => s + (e.workerCount ?? 0), 0);
  const totalHours = (data ?? []).reduce((s, e) => s + parseFloat(e.hours ?? "0"), 0);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.summaryRow}>
        <View style={[styles.totalCard, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam İşçi</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>{totalWorkers.toLocaleString("tr-TR")}</Text>
        </View>
        <View style={[styles.totalCard, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam Saat</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>{totalHours.toLocaleString("tr-TR")}</Text>
        </View>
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
                <Text style={[styles.hours, { color: colors.primary }]}>{item.workerCount}</Text>
                <Text style={[styles.hoursLabel, { color: colors.primary }]}>işçi</Text>
              </View>
              <View style={styles.info}>
                <Text style={[styles.workerName, { color: colors.foreground }]}>{item.isGrubu}</Text>
                <Text style={[styles.date, { color: colors.mutedForeground }]}>{item.date} · {item.hours} saat</Text>
                {(item.projectName ?? projectName(item.projectId)) && <Text style={[styles.project, { color: colors.mutedForeground }]}>{item.projectName ?? projectName(item.projectId)}</Text>}
                {(item.subcontractorName ?? subName(item.subcontractorId)) && <Text style={[styles.project, { color: colors.mutedForeground }]}>{item.subcontractorName ?? subName(item.subcontractorId)}</Text>}
                {item.notes && <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={1}>{item.notes}</Text>}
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
      <FormSheet visible={showForm} title={editing ? "Kaydı Düzenle" : "Yeni Puantaj"} onClose={() => { setShowForm(false); setEditing(null); setErrors({}); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setField("projectId", v || undefined)} required error={errors.projectId} />
        <FieldSelect label="İş Grubu" value={form.isGrubu ?? ""} options={IS_GRUBU_OPTS} onSelect={(v) => setField("isGrubu", v)} required error={errors.isGrubu} />
        <FieldSelect label="Taşeron" value={form.subcontractorId ? String(form.subcontractorId) : ""} options={subcontractorOptions} onSelect={(v) => setField("subcontractorId", v || null)} />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setField("date", v)} placeholder="YYYY-MM-DD" required error={errors.date} />
        <FieldInput label="İşçi Sayısı" value={form.workerCount != null ? String(form.workerCount) : ""} onChangeText={(v) => setField("workerCount", parseInt(v) || undefined)} keyboardType="number-pad" placeholder="0" required error={errors.workerCount} />
        <FieldInput label="Çalışma Süresi (saat)" value={form.hours ?? ""} onChangeText={(v) => setField("hours", v)} keyboardType="decimal-pad" placeholder="8" required error={errors.hours} />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setField("notes", v)} multiline placeholder="Notlar..." />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryRow: { flexDirection: "row", gap: 8, margin: 16, marginBottom: 8 },
  totalCard: { flex: 1, padding: 14 },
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

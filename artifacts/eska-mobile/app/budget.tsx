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
import { BudgetItem, Project } from "@/lib/types";

const EMPTY: Partial<BudgetItem> = { name: "", quantity: "", unit: "", unitPrice: "", isGrubu: "", rayicGrubu: "", status: "Başlamadı", progress: 0, startDate: new Date().toISOString().split("T")[0] };
const IS_GRUBU_OPTS = [
  { label: "Seçin", value: "" },
  { label: "Kaba İmalat", value: "Kaba İmalat" },
  { label: "İnce İmalat", value: "İnce İmalat" },
  { label: "Mekanik Tesisat", value: "Mekanik Tesisat" },
  { label: "Elektrik Tesisat", value: "Elektrik Tesisat" },
  { label: "Çevre Düzenlemesi", value: "Çevre Düzenlemesi ve Altyapı" },
  { label: "Genel Giderler", value: "Genel Giderler ve Endirekt Giderler" },
];
const RAYIC_GRUBU_OPTS = [
  { label: "Seçin", value: "" },
  { label: "Malzeme", value: "Malzeme" },
  { label: "İşçilik", value: "İşçilik" },
  { label: "Makine Ekipman", value: "Makine Ekipman" },
  { label: "Paket", value: "Paket" },
  { label: "Genel Giderler", value: "Genel Giderler ve Endirekt Giderler" },
];
const STATUS_OPTS = [
  { label: "Başlamadı", value: "Başlamadı" },
  { label: "Devam Ediyor", value: "Devam Ediyor" },
  { label: "Tamamlandı", value: "Tamamlandı" },
];
const STATUS_COLOR: Record<string, string> = { "Başlamadı": "#6b7a8d", "Devam Ediyor": "#d4820a", "Tamamlandı": "#059669" };

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function BudgetScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId, setActiveProjectId } = useProjectContext();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const initDone = useRef(false);
  const [selectedProject, setSelectedProject] = useState<string>(urlProjectId ?? activeProjectId ?? "");

  useEffect(() => {
    setSelectedProject(activeProjectId ?? "");
  }, [activeProjectId]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [form, setForm] = useState<Partial<BudgetItem>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["budget-items", selectedProject],
    queryFn: () => api.get<BudgetItem[]>(`/budget-items${selectedProject ? `?projectId=${selectedProject}` : ""}`),
  });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Tüm Projeler", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const formProjectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<BudgetItem>) => api.post("/budget-items", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["budget-items"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<BudgetItem> }) => api.patch(`/budget-items/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["budget-items"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/budget-items/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["budget-items"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: selectedProject || undefined }); setShowForm(true); };
  const openEdit = (item: BudgetItem) => { setEditing(item); setForm({ ...item }); setShowForm(true); };
  const confirmDelete = (item: BudgetItem) => {
    Alert.alert("Sil", `"${item.name}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(item.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.name) { Alert.alert("Hata", "Kalem adı gereklidir."); return; }
    if (!form.isGrubu || !form.rayicGrubu) { Alert.alert("Hata", "İş grubu ve rayiç grubu gereklidir."); return; }
    if (!form.projectId) { Alert.alert("Hata", "Proje seçimi gereklidir."); return; }
    if (!form.quantity || !form.unit || !form.unitPrice) { Alert.alert("Hata", "Miktar, birim ve birim fiyat gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  useEffect(() => {
    if (urlOpenForm === "1" && !initDone.current) {
      initDone.current = true;
      const pid = urlProjectId || selectedProject || undefined;
      setEditing(null);
      setForm({ ...EMPTY, projectId: pid });
      if (pid) setSelectedProject(pid);
      setShowForm(true);
    }
  }, [urlOpenForm]);

  const itemTotal = (i: BudgetItem) => parseFloat(i.quantity ?? "0") * parseFloat(i.unitPrice ?? "0");
  const totalBudget = (data ?? []).reduce((s, i) => s + itemTotal(i), 0);
  const totalActual = (data ?? []).reduce((s, i) => (i.actualQuantity && i.actualUnitPrice ? s + parseFloat(i.actualQuantity) * parseFloat(i.actualUnitPrice) : s), 0);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.totalRow}>
          <View style={[styles.totalCard, { flex: 1, backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
            <Text style={[styles.totalLabel, { color: colors.primary }]}>Toplam Bütçe</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(totalBudget)}</Text>
          </View>
          <View style={[styles.totalCard, { flex: 1, backgroundColor: colors.success + "18", borderRadius: colors.radius }]}>
            <Text style={[styles.totalLabel, { color: colors.success }]}>Gerçekleşen</Text>
            <Text style={[styles.totalValue, { color: colors.success }]}>{formatCurrency(totalActual)}</Text>
          </View>
        </View>
      </View>
      <View style={[styles.projectFilter, { borderBottomColor: colors.border }]}>
        <Feather name="filter" size={14} color={colors.mutedForeground} />
        {projectOptions.map((p) => (
          <TouchableOpacity key={p.value} onPress={() => { setSelectedProject(p.value); setActiveProjectId(p.value || null); }} style={[styles.filterChip, selectedProject === p.value && { backgroundColor: colors.primary + "20", borderColor: colors.primary }, { borderRadius: 20, borderColor: colors.border }]}>
            <Text style={[styles.filterChipText, { color: selectedProject === p.value ? colors.primary : colors.mutedForeground }]} numberOfLines={1}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="bar-chart-2" title="Bütçe kalemi yok" subtitle="Yeni bir bütçe kalemi ekleyin." />}
        renderItem={({ item }) => {
          const total = itemTotal(item);
          const statusColor = STATUS_COLOR[item.status ?? "Başlamadı"] ?? colors.primary;
          return (
            <Card>
              <View style={styles.itemHeader}>
                <Text style={[styles.itemName, { color: colors.foreground }]} numberOfLines={2}>{item.name}</Text>
                <View style={styles.itemActions}>
                  <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="edit-2" size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
              {item.isGrubu && <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>{item.isGrubu}</Text>}
              <View style={styles.itemMeta}>
                <Text style={[styles.quantity, { color: colors.mutedForeground }]}>
                  {item.quantity ?? 0} {item.unit ?? ""} × {formatCurrency(parseFloat(item.unitPrice ?? "0"))}
                </Text>
                <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
                  <Text style={[styles.statusText, { color: statusColor }]}>{item.status ?? "Başlamadı"}</Text>
                </View>
              </View>
              <View style={styles.amountRow}>
                <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Toplam</Text>
                <Text style={[styles.amountValue, { color: colors.foreground }]}>{formatCurrency(total)}</Text>
              </View>
              {(item.progress ?? 0) > 0 && (
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${Math.min(item.progress ?? 0, 100)}%` as any, backgroundColor: colors.primary }]} />
                </View>
              )}
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Kalemi Düzenle" : "Yeni Bütçe Kalemi"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Kalem Adı" value={form.name ?? ""} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Bütçe kalemi adı" required />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Açıklama..." />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={formProjectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        <FieldSelect label="İş Grubu" value={form.isGrubu ?? ""} options={IS_GRUBU_OPTS} onSelect={(v) => setForm({ ...form, isGrubu: v })} />
        <FieldSelect label="Rayiç Grubu" value={form.rayicGrubu ?? ""} options={RAYIC_GRUBU_OPTS} onSelect={(v) => setForm({ ...form, rayicGrubu: v })} />
        <FieldInput label="Miktar" value={form.quantity ?? ""} onChangeText={(v) => setForm({ ...form, quantity: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldInput label="Birim" value={form.unit ?? ""} onChangeText={(v) => setForm({ ...form, unit: v })} placeholder="m², adet, ton..." />
        <FieldInput label="Birim Fiyat (₺)" value={form.unitPrice ?? ""} onChangeText={(v) => setForm({ ...form, unitPrice: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Başlangıç Tarihi" value={form.startDate ?? ""} onChangeText={(v) => setForm({ ...form, startDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Bitiş Tarihi" value={form.endDate ?? ""} onChangeText={(v) => setForm({ ...form, endDate: v })} placeholder="YYYY-MM-DD" />
        <FieldSelect label="Durum" value={form.status ?? "Başlamadı"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v })} />
        <FieldInput label="İlerleme (%)" value={form.progress != null ? String(form.progress) : ""} onChangeText={(v) => setForm({ ...form, progress: parseInt(v) || 0 })} keyboardType="number-pad" placeholder="0-100" />
        <FieldInput label="Gerçekleşen Miktar" value={form.actualQuantity ?? ""} onChangeText={(v) => setForm({ ...form, actualQuantity: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldInput label="Gerçekleşen Birim Fiyat (₺)" value={form.actualUnitPrice ?? ""} onChangeText={(v) => setForm({ ...form, actualUnitPrice: v })} keyboardType="decimal-pad" placeholder="0.00" />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { padding: 16, paddingBottom: 12, borderBottomWidth: 1 },
  totalRow: { flexDirection: "row", gap: 10 },
  totalCard: { padding: 14 },
  totalLabel: { fontSize: 13, fontWeight: "500" },
  totalValue: { fontSize: 22, fontWeight: "700", marginTop: 2 },
  projectFilter: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1 },
  filterChipText: { fontSize: 12 },
  list: { padding: 16, paddingBottom: 120 },
  itemHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 4 },
  itemName: { flex: 1, fontSize: 15, fontWeight: "600" },
  itemActions: { flexDirection: "row", gap: 12 },
  groupLabel: { fontSize: 12, marginBottom: 8 },
  itemMeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  quantity: { fontSize: 12 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: "600" },
  amountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  amountLabel: { fontSize: 12 },
  amountValue: { fontSize: 17, fontWeight: "700" },
  progressBar: { height: 4, backgroundColor: "#e0e0e0", borderRadius: 2, marginTop: 10, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

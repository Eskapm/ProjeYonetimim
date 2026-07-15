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
import { Contract, Customer, Project, Subcontractor } from "@/lib/types";

const EMPTY: Partial<Contract> = { title: "", type: "Birim Fiyatlı", partyType: "Müşteri", status: "Aktif", totalAmount: "", signDate: new Date().toISOString().split("T")[0] };
const TYPE_OPTS = [{ label: "Birim Fiyatlı", value: "Birim Fiyatlı" }, { label: "Anahtar Teslim", value: "Anahtar Teslim" }, { label: "Maliyet + Kar", value: "Maliyet + Kar" }];
const PARTY_OPTS = [{ label: "Müşteri", value: "Müşteri" }, { label: "Taşeron/Tedarikçi", value: "Taşeron/Tedarikçi" }];
const STATUS_OPTS = [{ label: "Taslak", value: "Taslak" }, { label: "Aktif", value: "Aktif" }, { label: "Tamamlandı", value: "Tamamlandı" }, { label: "İptal", value: "İptal" }];
const STATUS_COLOR: Record<string, string> = { "Taslak": "#6b7a8d", "Aktif": "#059669", "Tamamlandı": "#0891b2", "İptal": "#dc2626" };

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function ContractsScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);
  const [form, setForm] = useState<Partial<Contract>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["contracts"], queryFn: () => api.get<Contract[]>("/contracts") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: customers } = useQuery({ queryKey: ["customers"], queryFn: () => api.get<Customer[]>("/customers") });
  const { data: subcontractors } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });

  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const customerOptions = [{ label: "Müşteri Seçin", value: "" }, ...(customers ?? []).map((c) => ({ label: c.companyName ?? c.name, value: String(c.id) }))];
  const subOptions = [{ label: "Taşeron Seçin", value: "" }, ...(subcontractors ?? []).map((s) => ({ label: s.name, value: String(s.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Contract>) => api.post("/contracts", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contracts"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Contract> }) => api.patch(`/contracts/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contracts"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/contracts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contracts"] }),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (c: Contract) => { setEditing(c); setForm({ ...c }); setShowForm(true); };
  const confirmDelete = (c: Contract) => {
    Alert.alert("Sil", `"${c.title}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(c.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.title) { Alert.alert("Hata", "Sözleşme başlığı gereklidir."); return; }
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
        ListEmptyComponent={<EmptyState icon="file" title="Sözleşme bulunamadı" subtitle="Yeni bir sözleşme ekleyin." />}
        renderItem={({ item }) => {
          const statusColor = STATUS_COLOR[item.status ?? "Aktif"] ?? colors.primary;
          return (
            <Card>
              <View style={styles.cardHeader}>
                <View style={styles.headerLeft}>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>{item.status ?? "Aktif"}</Text>
                  </View>
                  {item.contractNumber && <Text style={[styles.contractNo, { color: colors.mutedForeground }]}>#{item.contractNumber}</Text>}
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
              <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>{item.title}</Text>
              <View style={styles.meta}>
                <View style={styles.metaItem}><Feather name="tag" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.type}</Text></View>
                <View style={styles.metaItem}><Feather name="users" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.partyType}</Text></View>
                {item.signDate && <View style={styles.metaItem}><Feather name="calendar" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.signDate}</Text></View>}
              </View>
              {item.totalAmount && (
                <View style={styles.amountRow}>
                  <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Sözleşme Tutarı</Text>
                  <Text style={[styles.amount, { color: colors.foreground }]}>{formatCurrency(parseFloat(item.totalAmount))}</Text>
                </View>
              )}
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Sözleşmeyi Düzenle" : "Yeni Sözleşme"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Başlık" value={form.title ?? ""} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Sözleşme başlığı" required />
        <FieldInput label="Sözleşme No" value={form.contractNumber ?? ""} onChangeText={(v) => setForm({ ...form, contractNumber: v })} placeholder="SZL-001" />
        <FieldSelect label="Tür" value={form.type ?? "Birim Fiyatlı"} options={TYPE_OPTS} onSelect={(v) => setForm({ ...form, type: v })} />
        <FieldSelect label="Taraf" value={form.partyType ?? "Müşteri"} options={PARTY_OPTS} onSelect={(v) => setForm({ ...form, partyType: v })} />
        <FieldSelect label="Durum" value={form.status ?? "Aktif"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v })} />
        <FieldInput label="Toplam Tutar (₺)" value={form.totalAmount ?? ""} onChangeText={(v) => setForm({ ...form, totalAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="İmza Tarihi" value={form.signDate ?? ""} onChangeText={(v) => setForm({ ...form, signDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Başlangıç Tarihi" value={form.startDate ?? ""} onChangeText={(v) => setForm({ ...form, startDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Bitiş Tarihi" value={form.endDate ?? ""} onChangeText={(v) => setForm({ ...form, endDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Avans Oranı (%)" value={form.advanceRate ?? ""} onChangeText={(v) => setForm({ ...form, advanceRate: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldInput label="Teminat Oranı (%)" value={form.retentionRate ?? ""} onChangeText={(v) => setForm({ ...form, retentionRate: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        <FieldSelect label="Müşteri" value={form.customerId ? String(form.customerId) : ""} options={customerOptions} onSelect={(v) => setForm({ ...form, customerId: v || undefined })} />
        <FieldSelect label="Taşeron" value={form.subcontractorId ? String(form.subcontractorId) : ""} options={subOptions} onSelect={(v) => setForm({ ...form, subcontractorId: v || undefined })} />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setForm({ ...form, notes: v })} multiline placeholder="Sözleşme notları..." />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { padding: 16, paddingBottom: 120 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: "600" },
  contractNo: { fontSize: 12 },
  actions: { flexDirection: "row", gap: 12 },
  title: { fontSize: 15, fontWeight: "600", marginBottom: 10 },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  amountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.06)" },
  amountLabel: { fontSize: 12 },
  amount: { fontSize: 17, fontWeight: "700" },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

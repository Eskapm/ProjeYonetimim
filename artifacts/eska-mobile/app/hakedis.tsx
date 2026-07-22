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
import { Contract, Customer, ProgressPayment, Project, Subcontractor } from "@/lib/types";

const EMPTY: Partial<ProgressPayment> = { date: new Date().toISOString().split("T")[0], amount: "", status: "Bekliyor", paymentDirection: "Taşeron/Tedarikçiye", description: "" };
const STATUS_OPTS = [{ label: "Bekliyor", value: "Bekliyor" }, { label: "Kısmi Ödendi", value: "Kısmi Ödendi" }, { label: "Ödendi", value: "Ödendi" }];
const DIRECTION_OPTS = [{ label: "Müşteriye", value: "Müşteriye" }, { label: "Taşeron/Tedarikçiye", value: "Taşeron/Tedarikçiye" }];
const STATUS_COLOR: Record<string, string> = { "Bekliyor": "#d4820a", "Kısmi Ödendi": "#0891b2", "Ödendi": "#059669" };

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function HakedisScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const initDone = useRef(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProgressPayment | null>(null);
  const [form, setForm] = useState<Partial<ProgressPayment>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["progress-payments"], queryFn: () => api.get<ProgressPayment[]>("/progress-payments") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: customers } = useQuery({ queryKey: ["customers"], queryFn: () => api.get<Customer[]>("/customers") });
  const { data: subcontractors } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });
  const { data: contracts } = useQuery({ queryKey: ["contracts"], queryFn: () => api.get<Contract[]>("/contracts") });

  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const customerOptions = [{ label: "Müşteri Seçin", value: "" }, ...(customers ?? []).map((c) => ({ label: c.companyName ?? c.name, value: String(c.id) }))];
  const subOptions = [{ label: "Taşeron Seçin", value: "" }, ...(subcontractors ?? []).map((s) => ({ label: s.name, value: String(s.id) }))];
  const contractOptions = [{ label: "Sözleşme Seçin", value: "" }, ...(contracts ?? []).filter((c) => !form.projectId || c.projectId === form.projectId).map((c) => ({ label: c.title, value: String(c.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<ProgressPayment>) => api.post("/progress-payments", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress-payments"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ProgressPayment> }) => api.patch(`/progress-payments/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress-payments"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/progress-payments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["progress-payments"] }),
  });
  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/progress-payments/${id}/approve`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["progress-payments"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Onaylama başarısız."),
  });

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (p: ProgressPayment) => { setEditing(p); setForm({ ...p }); setShowForm(true); };
  const confirmDelete = (p: ProgressPayment) => {
    Alert.alert("Sil", `Hakediş #${p.paymentNumber ?? p.id} silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(p.id)) },
    ]);
  };
  const confirmApprove = (p: ProgressPayment) => {
    Alert.alert("Onayla", "Bu hakedişi onaylamak istiyor musunuz? Bir işlem kaydı oluşturulacak.", [
      { text: "İptal", style: "cancel" },
      { text: "Onayla", onPress: () => approveMutation.mutate(String(p.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.projectId) { Alert.alert("Hata", "Proje seçimi gereklidir."); return; }
    if (!form.paymentNumber) { Alert.alert("Hata", "Hakediş numarası gereklidir."); return; }
    if (!form.description) { Alert.alert("Hata", "Açıklama gereklidir."); return; }
    if (!form.amount || !form.date) { Alert.alert("Hata", "Tutar ve tarih gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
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

  const totalAmount = (data ?? []).reduce((s, p) => s + parseFloat(p.amount ?? "0"), 0);
  const totalReceived = (data ?? []).reduce((s, p) => s + parseFloat(p.receivedAmount ?? "0"), 0);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.summary}>
        <View style={[styles.summaryCard, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.primary }]}>Toplam Tutar</Text>
          <Text style={[styles.sv, { color: colors.primary }]}>{formatCurrency(totalAmount)}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.success + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.success }]}>Tahsil Edilen</Text>
          <Text style={[styles.sv, { color: colors.success }]}>{formatCurrency(totalReceived)}</Text>
        </View>
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="trending-up" title="Hakediş bulunamadı" subtitle="Yeni bir hakediş ekleyin." />}
        renderItem={({ item }) => {
          const statusColor = STATUS_COLOR[item.status ?? "Bekliyor"] ?? colors.primary;
          return (
            <Card>
              <View style={styles.cardHeader}>
                <View style={styles.headerLeft}>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>{item.status}</Text>
                  </View>
                  {item.paymentNumber && <Text style={[styles.payNo, { color: colors.mutedForeground }]}>#{item.paymentNumber}</Text>}
                </View>
                <View style={styles.actions}>
                  {item.status === "Bekliyor" && (
                    <TouchableOpacity onPress={() => confirmApprove(item)} style={[styles.approveBtn, { backgroundColor: colors.success + "20" }]} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
                      <Feather name="check" size={14} color={colors.success} />
                      <Text style={[styles.approveBtnText, { color: colors.success }]}>Onayla</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="edit-2" size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
              {item.description && <Text style={[styles.desc, { color: colors.foreground }]} numberOfLines={2}>{item.description}</Text>}
              <View style={styles.metaRow}>
                <View style={styles.metaItem}><Feather name="calendar" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.date}</Text></View>
                <View style={styles.metaItem}><Feather name="arrow-right" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.paymentDirection}</Text></View>
                {(projects?.find(p => p.id === item.projectId)?.name ?? item.projectName) && <View style={styles.metaItem}><Feather name="briefcase" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{projects?.find(p => p.id === item.projectId)?.name ?? item.projectName}</Text></View>}
              </View>
              <View style={styles.amountRow}>
                <View>
                  <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Tutar</Text>
                  <Text style={[styles.amount, { color: colors.foreground }]}>{formatCurrency(parseFloat(item.amount))}</Text>
                </View>
                {item.receivedAmount && (
                  <View>
                    <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Tahsil</Text>
                    <Text style={[styles.amount, { color: colors.success }]}>{formatCurrency(parseFloat(item.receivedAmount))}</Text>
                  </View>
                )}
              </View>
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Hakedişi Düzenle" : "Yeni Hakediş"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldSelect label="Yön" value={form.paymentDirection ?? "Taşeron/Tedarikçiye"} options={DIRECTION_OPTS} onSelect={(v) => setForm({ ...form, paymentDirection: v })} />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        <FieldSelect label="Sözleşme" value={form.contractId ? String(form.contractId) : ""} options={contractOptions} onSelect={(v) => { const c = (contracts ?? []).find((x) => String(x.id) === v); setForm({ ...form, contractId: v || undefined, contractType: c?.contractType ?? form.contractType }); }} />
        {form.paymentDirection === "Müşteriye" ? (
          <FieldSelect label="Müşteri" value={form.customerId ? String(form.customerId) : ""} options={customerOptions} onSelect={(v) => setForm({ ...form, customerId: v || undefined })} />
        ) : (
          <FieldSelect label="Taşeron/Tedarikçi" value={form.subcontractorId ? String(form.subcontractorId) : ""} options={subOptions} onSelect={(v) => setForm({ ...form, subcontractorId: v || undefined })} />
        )}
        <FieldInput label="Hakediş No" value={form.paymentNumber != null ? String(form.paymentNumber) : ""} onChangeText={(v) => setForm({ ...form, paymentNumber: parseInt(v) || undefined })} keyboardType="number-pad" placeholder="1" />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldInput label="Vade Tarihi" value={form.dueDate ?? ""} onChangeText={(v) => setForm({ ...form, dueDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Yapılan İş" value={form.workCompleted ?? ""} onChangeText={(v) => setForm({ ...form, workCompleted: v })} multiline placeholder="Tamamlanan iş açıklaması..." />
        <FieldInput label="Tutar (₺)" value={form.amount ?? ""} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" placeholder="0.00" required />
        {form.contractType === "Maliyet + Kar" && (
          <FieldInput label="Kar Oranı (%)" value={form.contractorFeeRate ?? ""} onChangeText={(v) => setForm({ ...form, contractorFeeRate: v })} keyboardType="decimal-pad" placeholder="0" />
        )}
        <FieldInput label="Brüt Tutar (₺)" value={form.grossAmount ?? ""} onChangeText={(v) => setForm({ ...form, grossAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Avans Kesinti Oranı (%)" value={form.advanceDeductionRate ?? ""} onChangeText={(v) => setForm({ ...form, advanceDeductionRate: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldInput label="Avans Kesintisi (₺)" value={form.advanceDeduction ?? ""} onChangeText={(v) => setForm({ ...form, advanceDeduction: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Net Ödeme (₺)" value={form.netPayment ?? ""} onChangeText={(v) => setForm({ ...form, netPayment: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Tahsil Edilen (₺)" value={form.receivedAmount ?? ""} onChangeText={(v) => setForm({ ...form, receivedAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldSelect label="Durum" value={form.status ?? "Bekliyor"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v })} />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Hakediş açıklaması..." />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setForm({ ...form, notes: v })} multiline placeholder="Ek notlar..." />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: { flexDirection: "row", gap: 10, padding: 16, paddingBottom: 8 },
  summaryCard: { flex: 1, padding: 14 },
  sl: { fontSize: 12, fontWeight: "500" },
  sv: { fontSize: 17, fontWeight: "700", marginTop: 2 },
  list: { padding: 16, paddingBottom: 120 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: "600" },
  payNo: { fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  approveBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  approveBtnText: { fontSize: 12, fontWeight: "600" },
  desc: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  amountRow: { flexDirection: "row", gap: 24 },
  amountLabel: { fontSize: 11, fontWeight: "500" },
  amount: { fontSize: 17, fontWeight: "700", marginTop: 2 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

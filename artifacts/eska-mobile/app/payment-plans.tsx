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
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Contract, PaymentPlan, Project } from "@/lib/types";

const EMPTY: Partial<PaymentPlan> = { title: "", type: "Gelir", plannedAmount: "", plannedDate: new Date().toISOString().split("T")[0], status: "Bekliyor" };
const TYPE_OPTS = [{ label: "Gelir", value: "Gelir" }, { label: "Gider", value: "Gider" }];
const STATUS_OPTS = [{ label: "Bekliyor", value: "Bekliyor" }, { label: "Ödendi", value: "Ödendi" }, { label: "Gecikmiş", value: "Gecikmiş" }, { label: "İptal", value: "İptal" }];
const STATUS_COLOR: Record<string, string> = { "Bekliyor": "#d4820a", "Ödendi": "#059669", "Gecikmiş": "#dc2626", "İptal": "#6b7a8d" };

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function PaymentPlansScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const initDone = useRef(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PaymentPlan | null>(null);
  const [form, setForm] = useState<Partial<PaymentPlan>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["payment-plans"], queryFn: () => api.get<PaymentPlan[]>("/payment-plans") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: contracts } = useQuery({ queryKey: ["contracts"], queryFn: () => api.get<Contract[]>("/contracts") });

  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const contractOptions = [{ label: "Sözleşme Seçin", value: "" }, ...(contracts ?? []).map((c) => ({ label: c.title, value: String(c.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<PaymentPlan>) => api.post("/payment-plans", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payment-plans"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<PaymentPlan> }) => api.patch(`/payment-plans/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payment-plans"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/payment-plans/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payment-plans"] }),
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (p: PaymentPlan) => { setEditing(p); setForm({ ...p }); setShowForm(true); };
  const confirmDelete = (p: PaymentPlan) => {
    Alert.alert("Sil", `"${p.title}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(p.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.title || !form.plannedAmount) { Alert.alert("Hata", "Başlık ve planlanan tutar gereklidir."); return; }
    if (!form.projectId) { Alert.alert("Hata", "Proje seçimi gereklidir."); return; }
    if (!form.type) { Alert.alert("Hata", "Tür seçimi gereklidir."); return; }
    if (!form.plannedDate) { Alert.alert("Hata", "Planlanan tarih gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  useEffect(() => {
    if (urlOpenForm === "1" && !initDone.current) {
      initDone.current = true;
      const pid = urlProjectId || undefined;
      setEditing(null);
      setForm({ ...EMPTY, projectId: pid });
      setShowForm(true);
    }
  }, [urlOpenForm]);

  const overdue = (data ?? []).filter((p) => p.status === "Gecikmiş").length;
  const totalPlanned = (data ?? []).reduce((s, p) => s + parseFloat(p.plannedAmount ?? "0"), 0);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.summary}>
        <View style={[styles.summaryCard, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.primary }]}>Toplam Planlanan</Text>
          <Text style={[styles.sv, { color: colors.primary }]}>{formatCurrency(totalPlanned)}</Text>
        </View>
        {overdue > 0 && (
          <View style={[styles.summaryCard, { backgroundColor: colors.destructive + "18", borderRadius: colors.radius }]}>
            <Text style={[styles.sl, { color: colors.destructive }]}>Gecikmiş</Text>
            <Text style={[styles.sv, { color: colors.destructive }]}>{overdue} plan</Text>
          </View>
        )}
      </View>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="calendar" title="Ödeme planı yok" subtitle="Yeni bir ödeme planı ekleyin." />}
        renderItem={({ item }) => {
          const statusColor = STATUS_COLOR[item.status ?? "Beklemede"] ?? colors.primary;
          const isOverdue = item.status === "Gecikmiş";
          return (
            <Card>
              <View style={styles.cardHeader}>
                <View style={styles.headerLeft}>
                  <View style={[styles.typeBadge, { backgroundColor: item.type === "Gelir" ? colors.success + "20" : colors.destructive + "20" }]}>
                    <Text style={[styles.typeText, { color: item.type === "Gelir" ? colors.success : colors.destructive }]}>{item.type}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>{item.status}</Text>
                  </View>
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
              <Text style={[styles.title, { color: isOverdue ? colors.destructive : colors.foreground }]}>{item.title}</Text>
              <View style={styles.amountRow}>
                <View>
                  <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Planlanan</Text>
                  <Text style={[styles.amount, { color: colors.foreground }]}>{formatCurrency(parseFloat(item.plannedAmount))}</Text>
                </View>
                {item.actualAmount && (
                  <View>
                    <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Gerçekleşen</Text>
                    <Text style={[styles.amount, { color: colors.success }]}>{formatCurrency(parseFloat(item.actualAmount))}</Text>
                  </View>
                )}
              </View>
              <View style={styles.metaRow}>
                {item.plannedDate && <View style={styles.metaItem}><Feather name="calendar" size={12} color={isOverdue ? colors.destructive : colors.mutedForeground} /><Text style={[styles.metaText, { color: isOverdue ? colors.destructive : colors.mutedForeground }]}>{item.plannedDate}</Text></View>}
                {(projects?.find(p => p.id === item.projectId)?.name ?? item.projectName) && <View style={styles.metaItem}><Feather name="briefcase" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{projects?.find(p => p.id === item.projectId)?.name ?? item.projectName}</Text></View>}
              </View>
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Planı Düzenle" : "Yeni Ödeme Planı"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Başlık" value={form.title ?? ""} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Ödeme planı başlığı" required />
        <FieldSelect label="Tür" value={form.type ?? "Gelir"} options={TYPE_OPTS} onSelect={(v) => setForm({ ...form, type: v })} />
        <FieldSelect label="Durum" value={form.status ?? "Bekliyor"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v })} />
        <FieldInput label="Planlanan Tutar (₺)" value={form.plannedAmount ?? ""} onChangeText={(v) => setForm({ ...form, plannedAmount: v })} keyboardType="decimal-pad" placeholder="0.00" required />
        <FieldInput label="Planlanan Tarih" value={form.plannedDate ?? ""} onChangeText={(v) => setForm({ ...form, plannedDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Gerçekleşen Tutar (₺)" value={form.actualAmount ?? ""} onChangeText={(v) => setForm({ ...form, actualAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Gerçekleşen Tarih" value={form.actualDate ?? ""} onChangeText={(v) => setForm({ ...form, actualDate: v })} placeholder="YYYY-MM-DD" />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        <FieldSelect label="Sözleşme" value={form.contractId ? String(form.contractId) : ""} options={contractOptions} onSelect={(v) => setForm({ ...form, contractId: v || undefined })} />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Açıklama..." />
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
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  typeText: { fontSize: 11, fontWeight: "600" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 12 },
  title: { fontSize: 15, fontWeight: "600", marginBottom: 10 },
  amountRow: { flexDirection: "row", gap: 24, marginBottom: 10 },
  amountLabel: { fontSize: 11, fontWeight: "500" },
  amount: { fontSize: 17, fontWeight: "700", marginTop: 2 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

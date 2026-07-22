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
import { Customer, Invoice, Project, Subcontractor } from "@/lib/types";

const EMPTY: Partial<Invoice> = { type: "Satış", status: "Ödenmedi", date: new Date().toISOString().split("T")[0], subtotal: "", taxRate: 20, total: "", paidAmount: "", description: "", notes: "" };
const TYPE_OPTS = [{ label: "Satış", value: "Satış" }, { label: "Alış", value: "Alış" }];
const STATUS_OPTS = [{ label: "Ödenmedi", value: "Ödenmedi" }, { label: "Kısmi Ödendi", value: "Kısmi Ödendi" }, { label: "Ödendi", value: "Ödendi" }];
const STATUS_COLOR: Record<string, string> = { "Ödenmedi": "#c0392b", "Kısmi Ödendi": "#d4820a", "Ödendi": "#1a7a4a" };
type FilterType = "Tümü" | "Ödenmedi" | "Ödendi";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function InvoicesScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [filter, setFilter] = useState<FilterType>("Tümü");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [form, setForm] = useState<Partial<Invoice>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["invoices"], queryFn: () => api.get<Invoice[]>("/invoices") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: customers } = useQuery({ queryKey: ["customers"], queryFn: () => api.get<Customer[]>("/customers") });
  const { data: subcontractors } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });

  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const customerOptions = [{ label: "Müşteri Seçin", value: "" }, ...(customers ?? []).map((c) => ({ label: c.companyName ?? c.name, value: String(c.id) }))];
  const subOptions = [{ label: "Taşeron/Tedarikçi Seçin", value: "" }, ...(subcontractors ?? []).map((s) => ({ label: s.name, value: String(s.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Invoice>) => api.post("/invoices", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Invoice> }) => api.patch(`/invoices/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/invoices/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invoices"] }),
  });

  const filtered = (data ?? []).filter((i) => filter === "Tümü" || i.status === filter);
  const totalSales = (data ?? []).filter((i) => i.type === "Satış").reduce((s, i) => s + parseFloat(i.total ?? "0"), 0);
  const totalPurchase = (data ?? []).filter((i) => i.type === "Alış").reduce((s, i) => s + parseFloat(i.total ?? "0"), 0);
  const unpaid = (data ?? []).filter((i) => i.status === "Ödenmedi").length;

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (i: Invoice) => { setEditing(i); setForm({ ...i }); setShowForm(true); };
  const confirmDelete = (i: Invoice) => {
    Alert.alert("Sil", `"${i.invoiceNumber ?? i.description}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(i.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.subtotal || !form.date) { Alert.alert("Hata", "Tutar ve tarih gereklidir."); return; }
    const subtotal = parseFloat(form.subtotal ?? "0");
    const tax = subtotal * (form.taxRate ?? 20) / 100;
    const total = subtotal + tax;
    const body = { ...form, taxAmount: String(tax.toFixed(2)), total: String(total.toFixed(2)) };
    if (editing) updateMutation.mutate({ id: String(editing.id), body });
    else createMutation.mutate(body);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.summary}>
        <View style={[styles.summaryCard, { backgroundColor: colors.success + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.success }]}>Satış</Text>
          <Text style={[styles.sv, { color: colors.success }]}>{formatCurrency(totalSales)}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.destructive + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.destructive }]}>Alış</Text>
          <Text style={[styles.sv, { color: colors.destructive }]}>{formatCurrency(totalPurchase)}</Text>
        </View>
        {unpaid > 0 && (
          <View style={[styles.summaryCard, { backgroundColor: "#d4820a18", borderRadius: colors.radius }]}>
            <Text style={[styles.sl, { color: "#d4820a" }]}>Bekleyen</Text>
            <Text style={[styles.sv, { color: "#d4820a" }]}>{unpaid} fatura</Text>
          </View>
        )}
      </View>
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {(["Tümü", "Ödenmedi", "Ödendi"] as FilterType[]).map((f) => (
          <TouchableOpacity key={f} style={[styles.filterBtn, filter === f && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, { color: filter === f ? colors.primary : colors.mutedForeground, fontWeight: filter === f ? "600" : "400" }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="file-text" title="Fatura bulunamadı" subtitle="Yeni bir fatura ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.cardHeader}>
              <View style={styles.headerLeft}>
                <View style={[styles.typeBadge, { backgroundColor: item.type === "Satış" ? colors.success + "20" : colors.destructive + "20" }]}>
                  <Text style={[styles.typeText, { color: item.type === "Satış" ? colors.success : colors.destructive }]}>{item.type}</Text>
                </View>
                {item.invoiceNumber && <Text style={[styles.invoiceNo, { color: colors.mutedForeground }]}>#{item.invoiceNumber}</Text>}
              </View>
              <View style={styles.cardActions}>
                <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLOR[item.status] ?? colors.primary) + "20" }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLOR[item.status] ?? colors.primary }]}>{item.status}</Text>
                </View>
                <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="edit-2" size={15} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={15} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
            {item.description && <Text style={[styles.desc, { color: colors.foreground }]} numberOfLines={1}>{item.description}</Text>}
            <View style={styles.amountRow}>
              <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>KDV Dahil Toplam</Text>
              <Text style={[styles.amount, { color: colors.foreground }]}>{formatCurrency(parseFloat(item.total ?? "0"))}</Text>
            </View>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}><Feather name="calendar" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.date}</Text></View>
              {(projects?.find(p => p.id === item.projectId)?.name ?? item.projectName) && <View style={styles.metaItem}><Feather name="briefcase" size={12} color={colors.mutedForeground} /><Text style={[styles.metaText, { color: colors.mutedForeground }]}>{projects?.find(p => p.id === item.projectId)?.name ?? item.projectName}</Text></View>}
            </View>
          </Card>
        )}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Faturayı Düzenle" : "Yeni Fatura"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldSelect label="Tür" value={form.type ?? "Satış"} options={TYPE_OPTS} onSelect={(v) => setForm({ ...form, type: v as any })} />
        <FieldSelect label="Durum" value={form.status ?? "Ödenmedi"} options={STATUS_OPTS} onSelect={(v) => setForm({ ...form, status: v as any })} />
        <FieldInput label="Fatura No" value={form.invoiceNumber ?? ""} onChangeText={(v) => setForm({ ...form, invoiceNumber: v })} placeholder="INV-001" />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldInput label="Vade Tarihi" value={form.dueDate ?? ""} onChangeText={(v) => setForm({ ...form, dueDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="KDV Hariç Tutar (₺)" value={form.subtotal ?? ""} onChangeText={(v) => setForm({ ...form, subtotal: v })} keyboardType="decimal-pad" placeholder="0.00" required />
        <FieldInput label="KDV Oranı (%)" value={form.taxRate != null ? String(form.taxRate) : "20"} onChangeText={(v) => setForm({ ...form, taxRate: parseInt(v) || 0 })} keyboardType="number-pad" placeholder="20" />
        <FieldInput label="Ödenen Tutar (₺)" value={form.paidAmount ?? ""} onChangeText={(v) => setForm({ ...form, paidAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Fatura açıklaması" />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setForm({ ...form, notes: v })} multiline placeholder="Ek notlar" />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        {form.type === "Alış" ? (
          <FieldSelect label="Taşeron/Tedarikçi" value={form.subcontractorId ? String(form.subcontractorId) : ""} options={subOptions} onSelect={(v) => setForm({ ...form, subcontractorId: v || undefined })} />
        ) : (
          <FieldSelect label="Müşteri" value={form.customerId ? String(form.customerId) : ""} options={customerOptions} onSelect={(v) => setForm({ ...form, customerId: v || undefined })} />
        )}
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: { flexDirection: "row", gap: 8, padding: 16, paddingBottom: 8 },
  summaryCard: { flex: 1, padding: 12, gap: 3 },
  sl: { fontSize: 11, fontWeight: "500" },
  sv: { fontSize: 15, fontWeight: "700" },
  filterRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: 1 },
  filterBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  filterText: { fontSize: 14 },
  list: { padding: 16, paddingBottom: 120 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  typeText: { fontSize: 12, fontWeight: "600" },
  invoiceNo: { fontSize: 12 },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: "600" },
  desc: { fontSize: 14, marginBottom: 8 },
  amountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  amountLabel: { fontSize: 12 },
  amount: { fontSize: 18, fontWeight: "700" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

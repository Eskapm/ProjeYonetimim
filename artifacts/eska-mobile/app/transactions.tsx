import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Transaction } from "@/lib/types";

const EMPTY: Partial<Transaction> = {
  type: "Gider",
  amount: "",
  description: "",
  date: new Date().toISOString().split("T")[0],
  kind: "",
  paymentMethod: "Nakit",
};

const TYPE_OPTIONS = [
  { label: "Gelir", value: "Gelir" },
  { label: "Gider", value: "Gider" },
];
const METHOD_OPTIONS = [
  { label: "Nakit", value: "Nakit" },
  { label: "Havale/EFT", value: "Havale/EFT" },
  { label: "Çek", value: "Çek" },
  { label: "Kredi Kartı", value: "Kredi Kartı" },
];
const FILTER_OPTIONS = ["Tümü", "Gelir", "Gider"] as const;

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function TransactionsScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId, setActiveProjectId, projects: ctxProjects } = useProjectContext();
  const [filter, setFilter] = useState<"Tümü" | "Gelir" | "Gider">("Tümü");
  const [projectFilter, setProjectFilter] = useState<string>(activeProjectId ?? "");

  useEffect(() => {
    setProjectFilter(activeProjectId ?? "");
  }, [activeProjectId]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState<Partial<Transaction>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });
  const projectFilterOptions = [
    { label: "Tüm Projeler", value: "" },
    ...(ctxProjects ?? []).map((p) => ({ label: p.name, value: String(p.id) })),
  ];
  const formProjectOptions = [
    { label: "Proje Seçin", value: "" },
    ...(ctxProjects ?? []).map((p) => ({ label: p.name, value: String(p.id) })),
  ];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Transaction>) => api.post("/transactions", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["transactions"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "İşlem oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Transaction> }) => api.patch(`/transactions/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["transactions"] }); setShowForm(false); setEditing(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/transactions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["transactions"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Silme başarısız."),
  });

  const filtered = (data ?? []).filter(
    (t) => (filter === "Tümü" || t.type === filter) &&
           (!projectFilter || String(t.projectId) === projectFilter)
  );
  const totalIncome = (data ?? []).filter((t) => t.type === "Gelir").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);
  const totalExpense = (data ?? []).filter((t) => t.type === "Gider").reduce((s, t) => s + parseFloat(t.amount ?? "0"), 0);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: projectFilter || undefined }); setShowForm(true); };
  const openEdit = (tx: Transaction) => { setEditing(tx); setForm({ ...tx }); setShowForm(true); };
  const confirmDelete = (tx: Transaction) => {
    Alert.alert("Sil", `"${tx.description}" işlemini silmek istiyor musunuz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(tx.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.amount || !form.date) { Alert.alert("Hata", "Tutar ve tarih gereklidir."); return; }
    if (editing) { updateMutation.mutate({ id: String(editing.id), body: form }); }
    else { createMutation.mutate(form); }
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Summary */}
      <View style={styles.summary}>
        <View style={[styles.summaryCard, { backgroundColor: colors.success + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.success }]}>Gelir</Text>
          <Text style={[styles.sv, { color: colors.success }]}>{formatCurrency(totalIncome)}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.destructive + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.destructive }]}>Gider</Text>
          <Text style={[styles.sv, { color: colors.destructive }]}>{formatCurrency(totalExpense)}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: colors.accent, borderRadius: colors.radius }]}>
          <Text style={[styles.sl, { color: colors.mutedForeground }]}>Net</Text>
          <Text style={[styles.sv, { color: totalIncome - totalExpense >= 0 ? colors.success : colors.destructive }]}>{formatCurrency(totalIncome - totalExpense)}</Text>
        </View>
      </View>

      {/* Type Filter */}
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {FILTER_OPTIONS.map((f) => (
          <TouchableOpacity key={f} style={[styles.filterBtn, filter === f && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, { color: filter === f ? colors.primary : colors.mutedForeground, fontWeight: filter === f ? "600" : "400" }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Project Filter */}
      {(ctxProjects ?? []).length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.projectFilterRow, { borderBottomColor: colors.border }]} contentContainerStyle={styles.projectFilterContent}>
          {projectFilterOptions.map((p) => (
            <TouchableOpacity
              key={p.value}
              onPress={() => { setProjectFilter(p.value); setActiveProjectId(p.value || null); }}
              style={[styles.projectChip, { borderColor: projectFilter === p.value ? colors.primary : colors.border, backgroundColor: projectFilter === p.value ? colors.primary + "18" : "transparent" }]}
            >
              <Text style={[styles.projectChipText, { color: projectFilter === p.value ? colors.primary : colors.mutedForeground }]} numberOfLines={1}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.list]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="repeat" title="İşlem bulunamadı" subtitle="Yeni bir işlem ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <TouchableOpacity onLongPress={() => openEdit(item)} activeOpacity={0.85}>
              <View style={styles.row}>
                <View style={[styles.typeIcon, { backgroundColor: item.type === "Gelir" ? colors.success + "20" : colors.destructive + "20", borderRadius: 10 }]}>
                  <Feather name={item.type === "Gelir" ? "trending-up" : "trending-down"} size={18} color={item.type === "Gelir" ? colors.success : colors.destructive} />
                </View>
                <View style={styles.info}>
                  <Text style={[styles.desc, { color: colors.foreground }]} numberOfLines={1}>{item.description ?? "(Açıklama yok)"}</Text>
                  <Text style={[styles.meta, { color: colors.mutedForeground }]}>{item.date}{item.projectName ? ` · ${item.projectName}` : ""}</Text>
                </View>
                <View style={styles.right}>
                  <Text style={[styles.amount, { color: item.type === "Gelir" ? colors.success : colors.destructive }]}>
                    {item.type === "Gelir" ? "+" : "-"}{formatCurrency(parseFloat(item.amount))}
                  </Text>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
              </View>
              {item.paymentMethod && (
                <Text style={[styles.payMethod, { color: colors.mutedForeground }]}>{item.paymentMethod}{item.kind ? ` · ${item.kind}` : ""}</Text>
              )}
            </TouchableOpacity>
          </Card>
        )}
      />

      {/* FAB */}
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>

      {/* Form */}
      <FormSheet
        visible={showForm}
        title={editing ? "İşlemi Düzenle" : "Yeni İşlem"}
        onClose={() => { setShowForm(false); setEditing(null); }}
        onSave={handleSave}
        saving={createMutation.isPending || updateMutation.isPending}
      >
        <FieldSelect label="Tür" value={form.type ?? "Gider"} options={TYPE_OPTIONS} onSelect={(v) => setForm({ ...form, type: v as any })} required />
        <FieldInput label="Tutar (₺)" value={form.amount ?? ""} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" placeholder="0.00" required />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="İşlem açıklaması" multiline />
        <FieldSelect label="Ödeme Yöntemi" value={form.paymentMethod ?? "Nakit"} options={METHOD_OPTIONS} onSelect={(v) => setForm({ ...form, paymentMethod: v })} />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={formProjectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: { flexDirection: "row", gap: 8, padding: 16, paddingBottom: 8 },
  summaryCard: { flex: 1, padding: 12, gap: 3 },
  sl: { fontSize: 11, fontWeight: "500" },
  sv: { fontSize: 16, fontWeight: "700" },
  filterRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: 1 },
  filterBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  filterText: { fontSize: 14 },
  projectFilterRow: { maxHeight: 46, borderBottomWidth: 1 },
  projectFilterContent: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  projectChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  projectChipText: { fontSize: 12 },
  list: { padding: 16, paddingTop: 8, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  typeIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  info: { flex: 1 },
  desc: { fontSize: 14, fontWeight: "500" },
  meta: { fontSize: 12, marginTop: 2 },
  right: { alignItems: "flex-end", gap: 6 },
  amount: { fontSize: 14, fontWeight: "700" },
  payMethod: { fontSize: 11, marginTop: 6 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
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
import { Customer, CustomType, ProgressPayment, Subcontractor, Transaction } from "@/lib/types";

const EMPTY: Partial<Transaction> = {
  type: "Gider",
  amount: "",
  description: "",
  date: new Date().toISOString().split("T")[0],
  paymentMethod: "Nakit",
  isGrubu: "",
  rayicGrubu: "",
  expenseKind: "",
  incomeKind: "",
  invoiceNumber: "",
  receiptNumber: "",
  checkDueDate: "",
  subcontractorId: "",
  linkedProgressPaymentId: "",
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
const IS_GRUBU_OPTIONS = [
  "Kaba İmalat",
  "İnce İmalat",
  "Mekanik Tesisat",
  "Elektrik Tesisat",
  "Çevre Düzenlemesi ve Altyapı",
  "Genel Giderler ve Endirekt Giderler",
].map((v) => ({ label: v, value: v }));
const RAYIC_GRUBU_OPTIONS = [
  "Malzeme",
  "İşçilik",
  "Makine Ekipman",
  "Paket",
  "Genel Giderler ve Endirekt Giderler",
].map((v) => ({ label: v, value: v }));
const INCOME_KIND_OPTIONS = [
  "Avans Ödemesi",
  "Hakediş Ödemesi",
  "Teminat İadesi",
  "Fiyat Farkı",
].map((v) => ({ label: v, value: v }));
const EXPENSE_KIND_OPTIONS = [
  "Malzeme Alımı",
  "İşçilik Ödemesi",
  "Taşeron Ödemesi",
  "Kira Gideri",
  "Yakıt Gideri",
  "Vergi/Harç",
  "Sigorta",
  "Diğer Giderler",
].map((v) => ({ label: v, value: v }));
const FILTER_OPTIONS = ["Tümü", "Gelir", "Gider"] as const;

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export default function TransactionsScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId, setActiveProjectId, projects: ctxProjects } = useProjectContext();
  const { projectId: urlProjectId, openForm: urlOpenForm } = useLocalSearchParams<{ projectId?: string; openForm?: string }>();
  const [filter, setFilter] = useState<"Tümü" | "Gelir" | "Gider">("Tümü");
  const [projectFilter, setProjectFilter] = useState<string>(urlProjectId ?? activeProjectId ?? "");
  const initDone = useRef(false);

  useEffect(() => {
    if (!urlProjectId) setProjectFilter(activeProjectId ?? "");
  }, [activeProjectId, urlProjectId]);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState<Partial<Transaction>>(EMPTY);
  const [newCustomType, setNewCustomType] = useState("");

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });
  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: () => api.get<Customer[]>("/customers"),
  });
  const { data: subcontractors } = useQuery({
    queryKey: ["subcontractors"],
    queryFn: () => api.get<Subcontractor[]>("/subcontractors"),
  });
  const { data: progressPayments } = useQuery({
    queryKey: ["progress-payments"],
    queryFn: () => api.get<ProgressPayment[]>("/progress-payments"),
  });
  const { data: customTypes } = useQuery({
    queryKey: ["custom-types"],
    queryFn: () => api.get<CustomType[]>("/custom-types"),
  });
  const incomeKindOptions = [
    ...INCOME_KIND_OPTIONS,
    ...(customTypes ?? [])
      .filter((item) => item.category === "incomeKind")
      .filter((item) => !INCOME_KIND_OPTIONS.some((option) => option.value === item.value))
      .map((item) => ({ label: item.value, value: item.value })),
  ];
  const expenseKindOptions = [
    ...EXPENSE_KIND_OPTIONS,
    ...(customTypes ?? [])
      .filter((item) => item.category === "expenseKind")
      .filter((item) => !EXPENSE_KIND_OPTIONS.some((option) => option.value === item.value))
      .map((item) => ({ label: item.value, value: item.value })),
  ];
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
  const customTypeMutation = useMutation({
    mutationFn: (body: { category: "incomeKind" | "expenseKind"; value: string }) =>
      api.post<CustomType>("/custom-types", body),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["custom-types"] });
      setForm((current) => ({
        ...current,
        [created.category]: created.value,
      }));
      setNewCustomType("");
    },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Özel tür eklenemedi."),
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
    if (!form.projectId) { Alert.alert("Hata", "Proje seçimi gereklidir."); return; }
    if (!form.amount || !form.date) { Alert.alert("Hata", "Tutar ve tarih gereklidir."); return; }
    if (form.type === "Gider" && (!form.isGrubu || !form.rayicGrubu)) {
      Alert.alert("Hata", "Gider için İş Grubu ve Rayiç Grubu seçilmelidir."); return;
    }
    if (form.type === "Gelir" && !form.incomeKind) {
      Alert.alert("Hata", "Gelir türü seçilmelidir."); return;
    }
    const body: Partial<Transaction> = {
      ...form,
      description: form.description || undefined,
      invoiceNumber: form.invoiceNumber || undefined,
      receiptNumber: form.receiptNumber || undefined,
      paymentMethod: form.paymentMethod || undefined,
      checkDueDate: form.paymentMethod === "Çek" ? form.checkDueDate || undefined : undefined,
      // Tür bazlı alanları temizle
      ...(form.type === "Gelir"
        ? {
            isGrubu: undefined,
            rayicGrubu: undefined,
            expenseKind: undefined,
            subcontractorId: undefined,
            incomeKind: form.incomeKind || undefined,
            linkedProgressPaymentId:
              form.incomeKind === "Hakediş Ödemesi" ? form.linkedProgressPaymentId || undefined : undefined,
          }
        : {
            incomeKind: undefined,
            linkedProgressPaymentId: undefined,
            customerId: undefined,
            expenseKind: form.expenseKind || undefined,
            subcontractorId: form.subcontractorId || undefined,
          }),
    };
    if (editing) { updateMutation.mutate({ id: String(editing.id), body }); }
    else { createMutation.mutate(body); }
  };

  // Auto-open create form when navigated from project detail with openForm=1
  useEffect(() => {
    if (urlOpenForm === "1" && !initDone.current) {
      initDone.current = true;
      const pid = urlProjectId || activeProjectId || undefined;
      setEditing(null);
      setForm({ ...EMPTY, projectId: pid });
      setShowForm(true);
      if (urlProjectId) setProjectFilter(urlProjectId);
    }
  }, [urlOpenForm]);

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
                  <Text style={[styles.meta, { color: colors.mutedForeground }]}>{item.date}{(ctxProjects?.find(p => p.id === item.projectId)?.name ?? item.projectName) ? ` · ${ctxProjects?.find(p => p.id === item.projectId)?.name ?? item.projectName}` : ""}</Text>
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
                <Text style={[styles.payMethod, { color: colors.mutedForeground }]}>{item.paymentMethod}{(item.type === "Gelir" ? item.incomeKind : item.expenseKind) ? ` · ${item.type === "Gelir" ? item.incomeKind : item.expenseKind}` : ""}</Text>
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
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={formProjectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} required />
        <FieldSelect label="İşlem Türü" value={form.type ?? "Gider"} options={TYPE_OPTIONS} onSelect={(v) => setForm({ ...form, type: v as any })} required />
        <FieldInput label="Tutar (₺)" value={form.amount ?? ""} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" placeholder="0.00" required />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />

        {/* Gelir alanları */}
        {form.type === "Gelir" && (
          <>
            <FieldSelect label="Gelir Türü" value={form.incomeKind ?? ""} options={incomeKindOptions} onSelect={(v) => setForm({ ...form, incomeKind: v })} required />
            <View style={styles.customTypeRow}>
              <FieldInput style={styles.customTypeInput} label="Yeni Gelir Türü" value={newCustomType} onChangeText={setNewCustomType} placeholder="Özel tür adı" />
              <TouchableOpacity
                style={[styles.customTypeButton, { backgroundColor: colors.primary }]}
                disabled={!newCustomType.trim() || customTypeMutation.isPending}
                onPress={() => customTypeMutation.mutate({ category: "incomeKind", value: newCustomType.trim() })}
              >
                <Feather name="plus" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            <FieldSelect label="Ödeme Yöntemi" value={form.paymentMethod ?? ""} options={METHOD_OPTIONS} onSelect={(v) => setForm({ ...form, paymentMethod: v })} />
            {form.paymentMethod === "Çek" && (
              <FieldInput label="Çek Vade Tarihi" value={form.checkDueDate ?? ""} onChangeText={(v) => setForm({ ...form, checkDueDate: v })} placeholder="YYYY-MM-DD" />
            )}
            {form.incomeKind === "Hakediş Ödemesi" && (
              <FieldSelect
                label="Bağlı Hakediş"
                value={form.linkedProgressPaymentId ? String(form.linkedProgressPaymentId) : ""}
                options={[
                  { label: "Belirtilmedi", value: "" },
                  ...(progressPayments ?? [])
                    .filter((pp) => String(pp.projectId) === String(form.projectId))
                    .map((pp) => ({ label: `Hakediş #${pp.paymentNumber ?? ""} - ${Number(pp.amount).toLocaleString("tr-TR")} ₺`, value: String(pp.id) })),
                ]}
                onSelect={(v) => setForm({ ...form, linkedProgressPaymentId: v || undefined })}
              />
            )}
            <FieldSelect
              label="Müşteri"
              value={form.customerId ? String(form.customerId) : ""}
              options={[
                { label: "Belirtilmedi", value: "" },
                ...(customers ?? []).map((c) => ({
                  label: c.companyName ? (c.name ? `${c.companyName} (${c.name})` : c.companyName) : (c.name ?? ""),
                  value: String(c.id),
                })),
              ]}
              onSelect={(v) => setForm({ ...form, customerId: v || undefined })}
            />
            {(() => {
              if (form.customerId) return null;
              const selectedProject = (ctxProjects ?? []).find((p) => String(p.id) === String(form.projectId));
              const projectCustomer = selectedProject?.customerId
                ? (customers ?? []).find((c) => String(c.id) === String(selectedProject.customerId))
                : null;
              return projectCustomer ? (
                <Text style={[styles.customerNote, { color: colors.mutedForeground }]}>
                  Proje müşterisi: {projectCustomer.companyName ? (projectCustomer.name ? `${projectCustomer.companyName} (${projectCustomer.name})` : projectCustomer.companyName) : (projectCustomer.name ?? "")}
                </Text>
              ) : null;
            })()}
            <FieldInput label="Makbuz/Dekont No" value={form.receiptNumber ?? ""} onChangeText={(v) => setForm({ ...form, receiptNumber: v })} placeholder="Örn: MK-2024-001" />
          </>
        )}

        {/* Gider alanları */}
        {form.type === "Gider" && (
          <>
            <FieldSelect label="İş Grubu" value={form.isGrubu ?? ""} options={IS_GRUBU_OPTIONS} onSelect={(v) => setForm({ ...form, isGrubu: v })} required />
            <FieldSelect label="Rayiç Grubu" value={form.rayicGrubu ?? ""} options={RAYIC_GRUBU_OPTIONS} onSelect={(v) => setForm({ ...form, rayicGrubu: v })} required />
            <FieldSelect label="Gider Türü" value={form.expenseKind ?? ""} options={expenseKindOptions} onSelect={(v) => setForm({ ...form, expenseKind: v })} />
            <View style={styles.customTypeRow}>
              <FieldInput style={styles.customTypeInput} label="Yeni Gider Türü" value={newCustomType} onChangeText={setNewCustomType} placeholder="Özel tür adı" />
              <TouchableOpacity
                style={[styles.customTypeButton, { backgroundColor: colors.primary }]}
                disabled={!newCustomType.trim() || customTypeMutation.isPending}
                onPress={() => customTypeMutation.mutate({ category: "expenseKind", value: newCustomType.trim() })}
              >
                <Feather name="plus" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            <FieldSelect label="Ödeme Yöntemi" value={form.paymentMethod ?? ""} options={METHOD_OPTIONS} onSelect={(v) => setForm({ ...form, paymentMethod: v })} />
            {form.paymentMethod === "Çek" && (
              <FieldInput label="Çek Vade Tarihi" value={form.checkDueDate ?? ""} onChangeText={(v) => setForm({ ...form, checkDueDate: v })} placeholder="YYYY-MM-DD" />
            )}
            <FieldSelect
              label="Taşeron/Tedarikçi"
              value={form.subcontractorId ? String(form.subcontractorId) : ""}
              options={[
                { label: "Belirtilmedi", value: "" },
                ...(subcontractors ?? []).map((s) => ({ label: `${s.name}${s.type ? ` (${s.type})` : ""}`, value: String(s.id) })),
              ]}
              onSelect={(v) => setForm({ ...form, subcontractorId: v || undefined })}
            />
            <FieldInput label="Makbuz/Dekont No" value={form.receiptNumber ?? ""} onChangeText={(v) => setForm({ ...form, receiptNumber: v })} placeholder="Örn: MK-2024-001" />
          </>
        )}

        <FieldInput label="Fatura Numarası" value={form.invoiceNumber ?? ""} onChangeText={(v) => setForm({ ...form, invoiceNumber: v })} placeholder="Örn: FA-2024-001" />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="İşlem açıklaması" multiline />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  customTypeRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  customTypeInput: { flex: 1 },
  customTypeButton: { width: 48, height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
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
  customerNote: { fontSize: 13, paddingVertical: 4 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

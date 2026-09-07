import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Contract, ContractLineItem, Customer, ProgressPayment, ProgressPaymentLineItem, Project, Subcontractor } from "@/lib/types";

const EMPTY: Partial<ProgressPayment> = { date: new Date().toISOString().split("T")[0], amount: "", status: "Bekliyor", paymentDirection: "Taşeron/Tedarikçiye", description: "" };
const STATUS_OPTS = [{ label: "Bekliyor", value: "Bekliyor" }, { label: "Kısmi Ödendi", value: "Kısmi Ödendi" }, { label: "Ödendi", value: "Ödendi" }];
const DIRECTION_OPTS = [{ label: "Müşteriye", value: "Müşteriye" }, { label: "Taşeron/Tedarikçiye", value: "Taşeron/Tedarikçiye" }];
const STATUS_COLOR: Record<string, string> = { "Bekliyor": "#d4820a", "Kısmi Ödendi": "#0891b2", "Ödendi": "#059669" };
type ExternalLineItem = {
  id: string;
  itemName: string;
  unit: string;
  unitPrice: string;
  currentQuantity: string;
  persistedToContract?: boolean;
};
type ProgressPaymentPayload = Partial<ProgressPayment> & {
  lineItems?: Omit<ProgressPaymentLineItem, "contractLineItemId">[] | ProgressPaymentLineItem[];
};
const EMPTY_EXTERNAL_ITEM = { itemName: "", unit: "", unitPrice: "", currentQuantity: "" };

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
  const [lineItemQuantities, setLineItemQuantities] = useState<Record<string, string>>({});
  const [externalLineItems, setExternalLineItems] = useState<ExternalLineItem[]>([]);
  const [externalDraft, setExternalDraft] = useState(EMPTY_EXTERNAL_ITEM);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["progress-payments"], queryFn: () => api.get<ProgressPayment[]>("/progress-payments") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const { data: customers } = useQuery({ queryKey: ["customers"], queryFn: () => api.get<Customer[]>("/customers") });
  const { data: subcontractors } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });
  const { data: contracts } = useQuery({ queryKey: ["contracts"], queryFn: () => api.get<Contract[]>("/contracts") });
  const selectedContract = (contracts ?? []).find((contract) => String(contract.id) === String(form.contractId));
  const isUnitPriceContract = selectedContract?.contractType === "Birim Fiyatlı";
  const { data: contractLineItems = [], isFetching: contractLineItemsLoading } = useQuery({
    queryKey: ["contracts", form.contractId, "line-items"],
    queryFn: () => api.get<ContractLineItem[]>(`/contracts/${form.contractId}/line-items`),
    enabled: !!form.contractId && isUnitPriceContract,
  });
  const { data: previousQuantities = {}, isFetching: previousQuantitiesLoading } = useQuery({
    queryKey: ["progress-payments", "previous-quantities", form.contractId],
    queryFn: () => api.get<Record<string, string>>(`/progress-payments/previous-quantities/${form.contractId}`),
    enabled: !!form.contractId && isUnitPriceContract,
  });
  const { data: editingLineItems = [], isFetching: editingLineItemsLoading } = useQuery({
    queryKey: ["progress-payments", editing?.id, "line-items"],
    queryFn: () => api.get<ProgressPaymentLineItem[]>(`/progress-payments/${editing?.id}/line-items`),
    enabled: !!editing?.id && isUnitPriceContract,
  });

  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];
  const customerOptions = [{ label: "Müşteri Seçin", value: "" }, ...(customers ?? []).map((c) => ({ label: c.companyName ?? c.name, value: String(c.id) }))];
  const subOptions = [{ label: "Taşeron Seçin", value: "" }, ...(subcontractors ?? []).map((s) => ({ label: s.name, value: String(s.id) }))];
  const contractOptions = [{ label: "Sözleşme Seçin", value: "" }, ...(contracts ?? []).filter((c) => !form.projectId || c.projectId === form.projectId).map((c) => ({ label: c.title, value: String(c.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: ProgressPaymentPayload) => api.post<ProgressPayment>("/progress-payments", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["progress-payments"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ProgressPaymentPayload }) => api.patch(`/progress-payments/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["progress-payments"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/progress-payments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["progress-payments"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/progress-payments/${id}/approve`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["progress-payments"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Onaylama başarısız."),
  });

  const resetExternalItems = () => {
    setExternalLineItems([]);
    setExternalDraft(EMPTY_EXTERNAL_ITEM);
  };
  const openCreate = () => { setEditing(null); setLineItemQuantities({}); resetExternalItems(); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (p: ProgressPayment) => { setEditing(p); setLineItemQuantities({}); resetExternalItems(); setForm({ ...p }); setShowForm(true); };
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
  const buildLineItems = (): ProgressPaymentLineItem[] => {
    if (!isUnitPriceContract) return [];
    const contractItems = contractLineItems.flatMap((item, index) => {
      const currentQuantity = parseFloat(lineItemQuantities[item.id] || "0");
      if (currentQuantity <= 0) return [];
      const editingCurrent = parseFloat(
        editingLineItems.find((line) => line.contractLineItemId === item.id)?.currentQuantity || "0",
      );
      const allPrevious = parseFloat(previousQuantities[item.id] || "0");
      const previousQuantity = Math.max(0, allPrevious - editingCurrent);
      const cumulativeQuantity = previousQuantity + currentQuantity;
      const unitPrice = parseFloat(item.unitPrice || "0");
      return [{
        contractLineItemId: item.id,
        sequenceNo: index + 1,
        itemName: item.itemName,
        unit: item.unit,
        contractQuantity: item.quantity,
        previousQuantity: previousQuantity.toString(),
        currentQuantity: currentQuantity.toString(),
        cumulativeQuantity: cumulativeQuantity.toString(),
        unitPrice: item.unitPrice,
        currentTotal: (currentQuantity * unitPrice).toFixed(2),
        cumulativeTotal: (cumulativeQuantity * unitPrice).toFixed(2),
      }];
    });
    const externalItems = externalLineItems.flatMap((item, index) => {
      const currentQuantity = parseFloat(item.currentQuantity || "0");
      const unitPrice = parseFloat(item.unitPrice || "0");
      if (!item.itemName.trim() || !item.unit.trim() || currentQuantity <= 0 || unitPrice < 0) return [];
      return [{
        sequenceNo: contractItems.length + index + 1,
        itemName: item.itemName.trim(),
        unit: item.unit.trim(),
        contractQuantity: "0",
        previousQuantity: "0",
        currentQuantity: currentQuantity.toString(),
        cumulativeQuantity: currentQuantity.toString(),
        unitPrice: unitPrice.toString(),
        currentTotal: (currentQuantity * unitPrice).toFixed(2),
        cumulativeTotal: (currentQuantity * unitPrice).toFixed(2),
      }];
    });
    return [...contractItems, ...externalItems];
  };

  const saveExternalContractItems = async () => {
    if (!isUnitPriceContract) return;
    if (form.contractId) {
      let maxSequence = contractLineItems.reduce((max, item) => Math.max(max, item.sequenceNo), 0);
      for (const item of externalLineItems.filter((entry) => !entry.persistedToContract)) {
        const currentQuantity = parseFloat(item.currentQuantity || "0");
        const unitPrice = parseFloat(item.unitPrice || "0");
        if (!item.itemName.trim() || !item.unit.trim() || currentQuantity <= 0 || unitPrice < 0) continue;
        await api.post(`/contracts/${form.contractId}/line-items`, {
          sequenceNo: ++maxSequence,
          itemName: `${item.itemName.trim()} (Sözleşme Dışı)`,
          unit: item.unit.trim(),
          quantity: currentQuantity.toString(),
          unitPrice: unitPrice.toString(),
          total: (currentQuantity * unitPrice).toFixed(2),
        });
      }
      qc.invalidateQueries({ queryKey: ["contracts", form.contractId, "line-items"] });
    }
  };

  const handleSave = async () => {
    if (!form.projectId) { Alert.alert("Hata", "Proje seçimi gereklidir."); return; }
    if (!form.paymentNumber) { Alert.alert("Hata", "Hakediş numarası gereklidir."); return; }
    if (!form.description) { Alert.alert("Hata", "Açıklama gereklidir."); return; }
    if (!form.amount || !form.date) { Alert.alert("Hata", "Tutar ve tarih gereklidir."); return; }
    const lineItemsReady =
      !isUnitPriceContract ||
      (!contractLineItemsLoading &&
        !previousQuantitiesLoading &&
        (!editing || !editingLineItemsLoading));
    if (!lineItemsReady) {
      Alert.alert("Lütfen Bekleyin", "Hakediş iş kalemleri yükleniyor.");
      return;
    }
    try {
      const body: ProgressPaymentPayload = isUnitPriceContract
        ? { ...form, lineItems: buildLineItems() }
        : form;
      if (editing) {
        await updateMutation.mutateAsync({ id: String(editing.id), body });
      } else {
        await createMutation.mutateAsync(body);
      }
      await saveExternalContractItems();
      qc.invalidateQueries({ queryKey: ["progress-payments"] });
      setShowForm(false);
      setEditing(null);
      setForm(EMPTY);
      setLineItemQuantities({});
      resetExternalItems();
    } catch (error: any) {
      Alert.alert("Hata", error?.message ?? "Hakediş kaydedilemedi.");
    }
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

  useEffect(() => {
    if (!isUnitPriceContract || contractLineItems.length === 0) return;
    const next: Record<string, string> = {};
    for (const item of contractLineItems) {
      const saved = editingLineItems.find((line) => line.contractLineItemId === item.id);
      next[item.id] = saved?.currentQuantity ?? "0";
    }
    setLineItemQuantities(next);
  }, [isUnitPriceContract, contractLineItems, editingLineItems]);

  useEffect(() => {
    if (!editing || editingLineItems.length === 0) return;
    setExternalLineItems(
      editingLineItems
        .filter((line) => !line.contractLineItemId)
        .map((line, index) => ({
          id: `saved-${index}`,
          itemName: line.itemName,
          unit: line.unit,
          unitPrice: line.unitPrice,
          currentQuantity: line.currentQuantity,
          persistedToContract: true,
        })),
    );
  }, [editing?.id, editingLineItems]);

  const unitPriceTotal = useMemo(
    () =>
      contractLineItems.reduce(
        (sum, item) =>
          sum + parseFloat(lineItemQuantities[item.id] || "0") * parseFloat(item.unitPrice || "0"),
        0,
      ) +
      externalLineItems.reduce(
        (sum, item) =>
          sum + parseFloat(item.currentQuantity || "0") * parseFloat(item.unitPrice || "0"),
        0,
      ),
    [contractLineItems, lineItemQuantities, externalLineItems],
  );

  const addExternalLineItem = () => {
    const quantity = parseFloat(externalDraft.currentQuantity);
    const unitPrice = parseFloat(externalDraft.unitPrice);
    if (!externalDraft.itemName.trim() || !externalDraft.unit.trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      Alert.alert("Eksik Bilgi", "İş kalemi, birim, pozitif miktar ve geçerli birim fiyat girin.");
      return;
    }
    setExternalLineItems((current) => [
      ...current,
      {
        id: `new-${Date.now()}`,
        itemName: externalDraft.itemName.trim(),
        unit: externalDraft.unit.trim(),
        unitPrice: unitPrice.toString(),
        currentQuantity: quantity.toString(),
      },
    ]);
    setExternalDraft(EMPTY_EXTERNAL_ITEM);
  };

  useEffect(() => {
    if (isUnitPriceContract) {
      setForm((current) => ({ ...current, amount: unitPriceTotal.toFixed(2) }));
    }
  }, [isUnitPriceContract, unitPriceTotal]);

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
      <FormSheet visible={showForm} title={editing ? "Hakedişi Düzenle" : "Yeni Hakediş"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending || (isUnitPriceContract && (contractLineItemsLoading || previousQuantitiesLoading || (!!editing && editingLineItemsLoading)))}>
        <FieldSelect label="Yön" value={form.paymentDirection ?? "Taşeron/Tedarikçiye"} options={DIRECTION_OPTS} onSelect={(v) => setForm({ ...form, paymentDirection: v })} />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} />
        <FieldSelect label="Sözleşme" value={form.contractId ? String(form.contractId) : ""} options={contractOptions} onSelect={(v) => { const c = (contracts ?? []).find((x) => String(x.id) === v); setLineItemQuantities({}); resetExternalItems(); setForm({ ...form, contractId: v || undefined, contractType: c?.contractType ?? form.contractType }); }} />
        {form.paymentDirection === "Müşteriye" ? (
          <FieldSelect label="Müşteri" value={form.customerId ? String(form.customerId) : ""} options={customerOptions} onSelect={(v) => setForm({ ...form, customerId: v || undefined })} />
        ) : (
          <FieldSelect label="Taşeron/Tedarikçi" value={form.subcontractorId ? String(form.subcontractorId) : ""} options={subOptions} onSelect={(v) => setForm({ ...form, subcontractorId: v || undefined })} />
        )}
        <FieldInput label="Hakediş No" value={form.paymentNumber != null ? String(form.paymentNumber) : ""} onChangeText={(v) => setForm({ ...form, paymentNumber: parseInt(v) || undefined })} keyboardType="number-pad" placeholder="1" />
        <FieldInput label="Tarih" value={form.date ?? ""} onChangeText={(v) => setForm({ ...form, date: v })} placeholder="YYYY-MM-DD" required />
        <FieldInput label="Vade Tarihi" value={form.dueDate ?? ""} onChangeText={(v) => setForm({ ...form, dueDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Yapılan İş" value={form.workCompleted ?? ""} onChangeText={(v) => setForm({ ...form, workCompleted: v })} multiline placeholder="Tamamlanan iş açıklaması..." />
        {isUnitPriceContract && (
          <View style={styles.lineItemsSection}>
            <Text style={[styles.lineItemsTitle, { color: colors.foreground }]}>Sözleşme İş Kalemleri</Text>
            {contractLineItems.length === 0 ? (
              <Text style={[styles.lineItemsEmpty, { color: colors.mutedForeground }]}>Bu sözleşmede iş kalemi bulunmuyor.</Text>
            ) : contractLineItems.map((item) => {
              const editingCurrent = parseFloat(
                editingLineItems.find((line) => line.contractLineItemId === item.id)?.currentQuantity || "0",
              );
              const previous = Math.max(0, parseFloat(previousQuantities[item.id] || "0") - editingCurrent);
              return (
                <View key={item.id} style={[styles.lineItemCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.lineItemName, { color: colors.foreground }]}>{item.itemName}</Text>
                  <Text style={[styles.lineItemMeta, { color: colors.mutedForeground }]}>
                    Sözleşme: {item.quantity} {item.unit} · Önceki: {previous} {item.unit} · Birim: {formatCurrency(parseFloat(item.unitPrice))}
                  </Text>
                  <FieldInput
                    label={`Bu Hakediş (${item.unit})`}
                    value={lineItemQuantities[item.id] ?? "0"}
                    onChangeText={(value) => setLineItemQuantities((current) => ({ ...current, [item.id]: value }))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                </View>
              );
            })}
            {externalLineItems.map((item) => (
              <View key={item.id} style={[styles.lineItemCard, { borderColor: colors.warning, backgroundColor: colors.warning + "0D" }]}>
                <View style={styles.externalItemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lineItemName, { color: colors.foreground }]}>{item.itemName}</Text>
                    <Text style={[styles.lineItemMeta, { color: colors.mutedForeground }]}>
                      {item.currentQuantity} {item.unit} × {formatCurrency(parseFloat(item.unitPrice))}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setExternalLineItems((current) => current.filter((entry) => entry.id !== item.id))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Feather name="trash-2" size={17} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            <View style={[styles.externalDraftCard, { borderColor: colors.border }]}>
              <Text style={[styles.lineItemName, { color: colors.foreground }]}>Sözleşme Dışı İş Kalemi</Text>
              <FieldInput label="İş Kalemi" value={externalDraft.itemName} onChangeText={(value) => setExternalDraft((current) => ({ ...current, itemName: value }))} placeholder="Örn: Ek imalat" />
              <View style={styles.externalDraftRow}>
                <FieldInput style={styles.externalDraftInput} label="Birim" value={externalDraft.unit} onChangeText={(value) => setExternalDraft((current) => ({ ...current, unit: value }))} placeholder="m²" />
                <FieldInput style={styles.externalDraftInput} label="Miktar" value={externalDraft.currentQuantity} onChangeText={(value) => setExternalDraft((current) => ({ ...current, currentQuantity: value }))} keyboardType="decimal-pad" placeholder="0" />
              </View>
              <FieldInput label="Birim Fiyat (₺)" value={externalDraft.unitPrice} onChangeText={(value) => setExternalDraft((current) => ({ ...current, unitPrice: value }))} keyboardType="decimal-pad" placeholder="0.00" />
              <TouchableOpacity style={[styles.addExternalButton, { backgroundColor: colors.primary }]} onPress={addExternalLineItem}>
                <Feather name="plus" size={17} color="#fff" />
                <Text style={styles.addExternalText}>İş Kalemini Ekle</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.unitPriceTotal, { backgroundColor: colors.primary + "18" }]}>
              <Text style={[styles.unitPriceLabel, { color: colors.primary }]}>Hesaplanan Tutar</Text>
              <Text style={[styles.unitPriceValue, { color: colors.primary }]}>{formatCurrency(unitPriceTotal)}</Text>
            </View>
          </View>
        )}
        <FieldInput label="Tutar (₺)" value={form.amount ?? ""} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" placeholder="0.00" required editable={!isUnitPriceContract} />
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
  lineItemsSection: { gap: 10 },
  lineItemsTitle: { fontSize: 15, fontWeight: "700" },
  lineItemsEmpty: { fontSize: 13 },
  lineItemCard: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
  lineItemName: { fontSize: 14, fontWeight: "600" },
  lineItemMeta: { fontSize: 12, lineHeight: 17 },
  externalItemHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  externalDraftCard: { borderWidth: 1, borderStyle: "dashed", borderRadius: 10, padding: 12, gap: 8 },
  externalDraftRow: { flexDirection: "row", gap: 8 },
  externalDraftInput: { flex: 1 },
  addExternalButton: { minHeight: 44, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  addExternalText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  unitPriceTotal: { borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  unitPriceLabel: { fontSize: 13, fontWeight: "600" },
  unitPriceValue: { fontSize: 16, fontWeight: "700" },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

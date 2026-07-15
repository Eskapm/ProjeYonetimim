import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, FlatList, Platform, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Customer, Project } from "@/lib/types";

const STATUS_OPTIONS = [
  { label: "Planlama", value: "Planlama" },
  { label: "Devam Ediyor", value: "Devam Ediyor" },
  { label: "Tamamlandı", value: "Tamamlandı" },
  { label: "Askıda", value: "Askıda" },
];
const CONTRACT_TYPE_OPTIONS = [
  { label: "Seçin", value: "" },
  { label: "Anahtar Teslim", value: "Anahtar Teslim" },
  { label: "Maliyet + Kar", value: "Maliyet + Kar" },
  { label: "Birim Fiyatlı", value: "Birim Fiyatlı" },
];
const EMPTY: Partial<Project> = { name: "", status: "Planlama", description: "", location: "" };
type FilterStatus = "Tümü" | "Devam Ediyor" | "Planlama" | "Tamamlandı";

export default function ProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("Tümü");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<Partial<Project>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.get<Project[]>("/projects"),
  });
  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: () => api.get<Customer[]>("/customers"),
  });

  const customerOptions = [
    { label: "Müşteri Seçin", value: "" },
    ...(customers ?? []).map((c) => ({ label: c.companyName ?? c.name, value: String(c.id) })),
  ];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Project>) => api.post("/projects", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Proje oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Project> }) => api.patch(`/projects/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setShowForm(false); setEditing(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });

  const filtered = (data ?? []).filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "Tümü" || p.status === filter;
    return matchSearch && matchFilter;
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (p: Project) => { setEditing(p); setForm({ ...p }); setShowForm(true); };
  const confirmDelete = (p: Project) => {
    Alert.alert("Sil", `"${p.name}" projesini silmek istiyor musunuz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(p.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.name?.trim()) { Alert.alert("Hata", "Proje adı gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  const paddingBottom = Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Proje ara..."
          placeholderTextColor={colors.mutedForeground}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      {/* Status filter tabs */}
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {(["Tümü", "Devam Ediyor", "Planlama", "Tamamlandı"] as FilterStatus[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, { color: filter === f ? colors.primary : colors.mutedForeground, fontWeight: filter === f ? "600" : "400" }]} numberOfLines={1}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.list, { paddingBottom }]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="briefcase" title="Proje bulunamadı" subtitle="Yeni bir proje oluşturmak için + düğmesine dokunun." />}
        renderItem={({ item }) => (
          <Card>
            <TouchableOpacity
              onPress={() => router.push(`/project/${item.id}` as any)}
              onLongPress={() => openEdit(item)}
              activeOpacity={0.85}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.projectName, { color: colors.foreground }]} numberOfLines={2}>{item.name}</Text>
                <View style={styles.cardActions}>
                  <StatusBadge status={item.status} />
                  <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="edit-2" size={15} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>

              {item.description ? (
                <Text style={[styles.description, { color: colors.mutedForeground }]} numberOfLines={2}>{item.description}</Text>
              ) : null}

              <View style={styles.metaRow}>
                {item.location ? (
                  <View style={styles.metaItem}>
                    <Feather name="map-pin" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.location}</Text>
                  </View>
                ) : null}
                {item.startDate ? (
                  <View style={styles.metaItem}>
                    <Feather name="calendar" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.startDate}</Text>
                  </View>
                ) : null}
                {item.contractAmount ? (
                  <View style={styles.metaItem}>
                    <Feather name="dollar-sign" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                      {new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(parseFloat(item.contractAmount))}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={[styles.detailHint, { borderTopColor: colors.border }]}>
                <Text style={[styles.detailHintText, { color: colors.primary }]}>Detayları gör</Text>
                <Feather name="chevron-right" size={14} color={colors.primary} />
              </View>
            </TouchableOpacity>
          </Card>
        )}
      />

      {/* FAB */}
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>

      {/* Create / Edit form */}
      <FormSheet
        visible={showForm}
        title={editing ? "Projeyi Düzenle" : "Yeni Proje"}
        onClose={() => { setShowForm(false); setEditing(null); }}
        onSave={handleSave}
        saving={createMutation.isPending || updateMutation.isPending}
      >
        <FieldInput label="Proje Adı" value={form.name ?? ""} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Proje adı" required />
        <FieldSelect label="Durum" value={form.status ?? "Planlama"} options={STATUS_OPTIONS} onSelect={(v) => setForm({ ...form, status: v })} />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Proje açıklaması..." />
        <FieldInput label="Konum" value={form.location ?? ""} onChangeText={(v) => setForm({ ...form, location: v })} placeholder="Şehir, ilçe..." />
        <FieldInput label="Alan (m²)" value={form.area ?? ""} onChangeText={(v) => setForm({ ...form, area: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldInput label="Başlangıç Tarihi" value={form.startDate ?? ""} onChangeText={(v) => setForm({ ...form, startDate: v })} placeholder="YYYY-MM-DD" />
        <FieldInput label="Bitiş Tarihi" value={form.endDate ?? ""} onChangeText={(v) => setForm({ ...form, endDate: v })} placeholder="YYYY-MM-DD" />
        <FieldSelect label="Sözleşme Türü" value={form.contractType ?? ""} options={CONTRACT_TYPE_OPTIONS} onSelect={(v) => setForm({ ...form, contractType: v })} />
        <FieldInput label="Sözleşme Tutarı (₺)" value={form.contractAmount ?? ""} onChangeText={(v) => setForm({ ...form, contractAmount: v })} keyboardType="decimal-pad" placeholder="0.00" />
        <FieldInput label="Kâr Marjı (%)" value={form.profitMargin ?? ""} onChangeText={(v) => setForm({ ...form, profitMargin: v })} keyboardType="decimal-pad" placeholder="0" />
        <FieldSelect label="Müşteri" value={form.customerId ? String(form.customerId) : ""} options={customerOptions} onSelect={(v) => setForm({ ...form, customerId: v || undefined })} />
        <FieldInput label="Notlar" value={form.notes ?? ""} onChangeText={(v) => setForm({ ...form, notes: v })} multiline placeholder="Notlar..." />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, margin: 16, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 15 },
  filterRow: { flexDirection: "row", paddingHorizontal: 12, borderBottomWidth: 1 },
  filterBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  filterText: { fontSize: 12 },
  list: { paddingHorizontal: 16, paddingTop: 8 },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 6 },
  projectName: { flex: 1, fontSize: 16, fontWeight: "700" },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  description: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  detailHint: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 4, marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
  detailHintText: { fontSize: 13, fontWeight: "500" },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

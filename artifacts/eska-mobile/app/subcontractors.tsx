import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { ContactsEditor } from "@/components/ContactsEditor";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Subcontractor } from "@/lib/types";

const EMPTY: Partial<Subcontractor> = { name: "", specialty: "", type: "Taşeron", contactPerson: "", phone: "", email: "", address: "", contacts: [] };
const TYPE_OPTS = [{ label: "Taşeron", value: "Taşeron" }, { label: "Tedarikçi", value: "Tedarikçi" }];

export default function SubcontractorsScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"Tümü" | "Taşeron" | "Tedarikçi">("Tümü");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Subcontractor | null>(null);
  const [form, setForm] = useState<Partial<Subcontractor>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["subcontractors"], queryFn: () => api.get<Subcontractor[]>("/subcontractors") });

  const createMutation = useMutation({
    mutationFn: (body: Partial<Subcontractor>) => api.post("/subcontractors", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subcontractors"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Subcontractor> }) => api.patch(`/subcontractors/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subcontractors"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/subcontractors/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subcontractors"] }),
  });

  const filtered = (data ?? []).filter((s) => {
    const matchSearch = `${s.name} ${s.specialty ?? ""} ${s.phone ?? ""}`.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === "Tümü" || s.type === typeFilter;
    return matchSearch && matchType;
  });

  const openCreate = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (s: Subcontractor) => { setEditing(s); setForm({ ...s }); setShowForm(true); };
  const confirmDelete = (s: Subcontractor) => {
    Alert.alert("Sil", `"${s.name}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(s.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.name) { Alert.alert("Hata", "İsim gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput style={[styles.searchInput, { color: colors.foreground }]} value={search} onChangeText={setSearch} placeholder="Taşeron ara..." placeholderTextColor={colors.mutedForeground} />
      </View>
      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        {(["Tümü", "Taşeron", "Tedarikçi"] as const).map((f) => (
          <TouchableOpacity key={f} style={[styles.filterBtn, typeFilter === f && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]} onPress={() => setTypeFilter(f)}>
            <Text style={[styles.filterText, { color: typeFilter === f ? colors.primary : colors.mutedForeground, fontWeight: typeFilter === f ? "600" : "400" }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="tool" title="Taşeron bulunamadı" subtitle="Yeni bir taşeron ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.row}>
              <View style={[styles.avatar, { backgroundColor: "#d4820a18" }]}>
                <Text style={[styles.avatarText, { color: "#d4820a" }]}>{(item.name ?? "?")[0].toUpperCase()}</Text>
              </View>
              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: colors.foreground }]}>{item.name}</Text>
                  <View style={[styles.typeBadge, { backgroundColor: item.type === "Taşeron" ? colors.primary + "20" : "#d4820a20" }]}>
                    <Text style={[styles.typeText, { color: item.type === "Taşeron" ? colors.primary : "#d4820a" }]}>{item.type ?? "Taşeron"}</Text>
                  </View>
                </View>
                {item.specialty && <Text style={[styles.specialty, { color: colors.mutedForeground }]}>{item.specialty}</Text>}
                <View style={styles.contacts}>
                  {item.phone && <View style={styles.contact}><Feather name="phone" size={12} color={colors.mutedForeground} /><Text style={[styles.contactText, { color: colors.mutedForeground }]}>{item.phone}</Text></View>}
                  {item.email && <View style={styles.contact}><Feather name="mail" size={12} color={colors.mutedForeground} /><Text style={[styles.contactText, { color: colors.mutedForeground }]}>{item.email}</Text></View>}
                </View>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="edit-2" size={16} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Taşeronu Düzenle" : "Yeni Taşeron"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Firma Adı" value={form.name ?? ""} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Taşeron / şirket adı" required />
        <FieldSelect label="Tür" value={form.type ?? "Taşeron"} options={TYPE_OPTS} onSelect={(v) => setForm({ ...form, type: v })} />
        <FieldInput label="Uzmanlık Alanı" value={form.specialty ?? ""} onChangeText={(v) => setForm({ ...form, specialty: v })} placeholder="İnşaat, Elektrik, Mekanik..." />
        <FieldInput label="İletişim Kişisi" value={form.contactPerson ?? ""} onChangeText={(v) => setForm({ ...form, contactPerson: v })} placeholder="Yetkili adı" />
        <FieldInput label="Firma Telefonu" value={form.phone ?? ""} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" placeholder="+90 5xx xxx xx xx" />
        <FieldInput label="Firma E-posta" value={form.email ?? ""} onChangeText={(v) => setForm({ ...form, email: v })} keyboardType="email-address" placeholder="ornek@email.com" />
        <FieldInput label="Adres" value={form.address ?? ""} onChangeText={(v) => setForm({ ...form, address: v })} multiline placeholder="Adres..." />
        <ContactsEditor contacts={form.contacts ?? []} onChange={(contacts) => setForm({ ...form, contacts })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, margin: 16, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 15 },
  filterRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: 1, marginBottom: 0 },
  filterBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  filterText: { fontSize: 14 },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontWeight: "700" },
  info: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  typeText: { fontSize: 11, fontWeight: "600" },
  specialty: { fontSize: 12, marginBottom: 6 },
  contacts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  contact: { flexDirection: "row", alignItems: "center", gap: 4 },
  contactText: { fontSize: 12 },
  actions: { gap: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

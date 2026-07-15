import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { ContactsEditor } from "@/components/ContactsEditor";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Customer } from "@/lib/types";

const EMPTY: Partial<Customer> = { name: "", companyName: "", contactPerson: "", phone: "", email: "", address: "", contacts: [] };

export default function CustomersScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<Partial<Customer>>(EMPTY);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["customers"], queryFn: () => api.get<Customer[]>("/customers") });

  const createMutation = useMutation({
    mutationFn: (body: Partial<Customer>) => api.post("/customers", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Customer> }) => api.patch(`/customers/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); setShowForm(false); setEditing(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });

  const filtered = (data ?? []).filter((c) => `${c.name} ${c.companyName ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  const openCreate = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (c: Customer) => { setEditing(c); setForm({ ...c }); setShowForm(true); };
  const confirmDelete = (c: Customer) => {
    Alert.alert("Sil", `"${c.companyName ?? c.name}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(c.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.name && !form.companyName) { Alert.alert("Hata", "İsim veya şirket adı gereklidir."); return; }
    if (editing) updateMutation.mutate({ id: String(editing.id), body: form });
    else createMutation.mutate(form);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput style={[styles.searchInput, { color: colors.foreground }]} value={search} onChangeText={setSearch} placeholder="Müşteri ara..." placeholderTextColor={colors.mutedForeground} />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="users" title="Müşteri bulunamadı" subtitle="Yeni bir müşteri ekleyin." />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.row}>
              <View style={[styles.avatar, { backgroundColor: colors.primary + "18" }]}>
                <Text style={[styles.avatarText, { color: colors.primary }]}>{(item.companyName ?? item.name ?? "?")[0].toUpperCase()}</Text>
              </View>
              <View style={styles.info}>
                <Text style={[styles.name, { color: colors.foreground }]}>{item.companyName ?? item.name}</Text>
                {item.contactPerson && <Text style={[styles.sub, { color: colors.mutedForeground }]}>{item.contactPerson}</Text>}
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
      <FormSheet visible={showForm} title={editing ? "Müşteriyi Düzenle" : "Yeni Müşteri"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending}>
        <FieldInput label="Ad Soyad" value={form.name ?? ""} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Müşteri adı" />
        <FieldInput label="Şirket Adı" value={form.companyName ?? ""} onChangeText={(v) => setForm({ ...form, companyName: v })} placeholder="Şirket adı" />
        <FieldInput label="İletişim Kişisi" value={form.contactPerson ?? ""} onChangeText={(v) => setForm({ ...form, contactPerson: v })} placeholder="Yetkili kişi" />
        <FieldInput label="Telefon" value={form.phone ?? ""} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" placeholder="+90 5xx xxx xx xx" />
        <FieldInput label="E-posta" value={form.email ?? ""} onChangeText={(v) => setForm({ ...form, email: v })} keyboardType="email-address" placeholder="ornek@email.com" />
        <FieldInput label="Adres" value={form.address ?? ""} onChangeText={(v) => setForm({ ...form, address: v })} multiline placeholder="Adres" />
        <ContactsEditor contacts={form.contacts ?? []} onChange={(contacts) => setForm({ ...form, contacts })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, margin: 16, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 15 },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontWeight: "700" },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: "600" },
  sub: { fontSize: 12, marginTop: 2 },
  contacts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  contact: { flexDirection: "row", alignItems: "center", gap: 4 },
  contactText: { fontSize: 12 },
  actions: { gap: 12 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

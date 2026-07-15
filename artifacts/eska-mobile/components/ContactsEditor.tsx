import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { FieldInput } from "@/components/FieldInput";
import { useColors } from "@/hooks/useColors";
import { ContactPerson } from "@/lib/types";

interface ContactsEditorProps {
  contacts: ContactPerson[];
  onChange: (contacts: ContactPerson[]) => void;
}

export function ContactsEditor({ contacts, onChange }: ContactsEditorProps) {
  const colors = useColors();

  const update = (index: number, patch: Partial<ContactPerson>) => {
    const next = contacts.map((c, i) => (i === index ? { ...c, ...patch } : c));
    onChange(next);
  };
  const add = () => onChange([...contacts, { name: "", title: "", phone: "", email: "" }]);
  const remove = (index: number) => onChange(contacts.filter((_, i) => i !== index));

  return (
    <View style={styles.wrapper}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>İletişim Kişileri</Text>
        <TouchableOpacity onPress={add} style={styles.addBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="plus" size={16} color={colors.primary} />
          <Text style={[styles.addText, { color: colors.primary }]}>Ekle</Text>
        </TouchableOpacity>
      </View>
      {contacts.length === 0 && (
        <Text style={[styles.empty, { color: colors.mutedForeground }]}>Henüz iletişim kişisi eklenmedi.</Text>
      )}
      {contacts.map((c, i) => (
        <View
          key={i}
          style={[styles.contactCard, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius - 2 }]}
        >
          <View style={styles.contactHeader}>
            <Text style={[styles.contactIndex, { color: colors.mutedForeground }]}>Kişi {i + 1}</Text>
            <TouchableOpacity onPress={() => remove(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="trash-2" size={16} color={colors.destructive} />
            </TouchableOpacity>
          </View>
          <FieldInput label="Ad Soyad" value={c.name ?? ""} onChangeText={(v) => update(i, { name: v })} placeholder="Kişi adı" />
          <FieldInput label="Ünvan" value={c.title ?? ""} onChangeText={(v) => update(i, { title: v })} placeholder="Müdür, Şef, vb." />
          <FieldInput label="Telefon" value={c.phone ?? ""} onChangeText={(v) => update(i, { phone: v })} keyboardType="phone-pad" placeholder="+90 5xx xxx xx xx" />
          <FieldInput label="E-posta" value={c.email ?? ""} onChangeText={(v) => update(i, { email: v })} keyboardType="email-address" placeholder="ornek@email.com" />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 14, fontWeight: "600" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  addText: { fontSize: 13, fontWeight: "600" },
  empty: { fontSize: 12 },
  contactCard: { borderWidth: 1, padding: 12, gap: 10 },
  contactHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  contactIndex: { fontSize: 12, fontWeight: "600" },
});

import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Organization, OrganizationMember } from "@/lib/types";

const ROLE_OPTS = [
  { label: "Proje Yöneticisi", value: "project_manager" },
  { label: "Şantiye Şefi", value: "supervisor" },
  { label: "Muhasebeci", value: "accountant" },
  { label: "Personel", value: "staff" },
];
const ROLE_LABEL: Record<string, string> = { owner: "Sahibi", admin: "Admin", project_manager: "Proje Yöneticisi", supervisor: "Şantiye Şefi", accountant: "Muhasebeci", staff: "Personel" };
const ROLE_COLOR: Record<string, string> = { owner: "#7c3aed", admin: "#dc2626", project_manager: "#0d6dc5", supervisor: "#059669", accountant: "#d4820a", staff: "#6b7a8d" };

export default function TeamScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: "", role: "staff" });

  const { data: org, isLoading: orgLoading } = useQuery({ queryKey: ["organization"], queryFn: () => api.get<Organization>("/organization") });
  const { data: members, isLoading: membersLoading, refetch, isRefetching } = useQuery({
    queryKey: ["members", org?.id],
    queryFn: () => api.get<OrganizationMember[]>(`/organizations/${org?.id}/members`),
    enabled: !!org?.id,
  });
  const { data: invitations } = useQuery({
    queryKey: ["invitations", org?.id],
    queryFn: () => api.get<any[]>(`/organizations/${org?.id}/invitations`),
    enabled: !!org?.id,
  });

  const inviteMutation = useMutation({
    mutationFn: (body: { email: string; role: string }) => api.post(`/organizations/${org?.id}/invitations`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invitations", org?.id] }); setShowInviteForm(false); setInviteForm({ email: "", role: "staff" }); Alert.alert("Başarılı", "Davet gönderildi."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Davet gönderilemedi."),
  });
  const removeMutation = useMutation({
    mutationFn: (memberId: string) => api.delete(`/organizations/${org?.id}/members/${memberId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", org?.id] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Üye kaldırılamadı."),
  });

  const confirmRemove = (m: OrganizationMember) => {
    Alert.alert("Üyeyi Kaldır", `${m.username} üyesini kaldırmak istediğinize emin misiniz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Kaldır", style: "destructive", onPress: () => removeMutation.mutate(m.id) },
    ]);
  };

  if (orgLoading || membersLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Org Card */}
      {org && (
        <View style={[styles.orgCard, { backgroundColor: colors.primary, margin: 16, marginBottom: 8, borderRadius: colors.radius }]}>
          <View style={styles.orgRow}>
            <View style={styles.orgInfo}>
              <Text style={styles.orgName}>{org.name}</Text>
              {org.plan && <Text style={styles.orgPlan}>{org.plan} Plan</Text>}
            </View>
            <View style={styles.orgStats}>
              <Text style={styles.orgStatValue}>{members?.length ?? 0}</Text>
              <Text style={styles.orgStatLabel}>Üye</Text>
            </View>
          </View>
        </View>
      )}

      <FlatList
        data={members ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListHeaderComponent={
          (invitations?.length ?? 0) > 0 ? (
            <View style={[styles.inviteSection, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
              <Text style={[styles.inviteSectionTitle, { color: colors.foreground }]}>
                <Feather name="mail" size={14} /> Bekleyen Davetler ({invitations!.length})
              </Text>
              {invitations!.map((inv: any) => (
                <View key={inv.id} style={styles.inviteRow}>
                  <Text style={[styles.inviteEmail, { color: colors.foreground }]}>{inv.email}</Text>
                  <Text style={[styles.inviteStatus, { color: colors.mutedForeground }]}>Bekliyor</Text>
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={<EmptyState icon="users" title="Üye bulunamadı" subtitle="Takıma üye davet edin." />}
        renderItem={({ item }) => {
          const roleColor = ROLE_COLOR[item.role] ?? colors.primary;
          const isOwner = item.role === "owner";
          return (
            <Card>
              <View style={styles.memberRow}>
                <View style={[styles.memberAvatar, { backgroundColor: roleColor + "20" }]}>
                  <Text style={[styles.memberAvatarText, { color: roleColor }]}>{(item.username ?? "?")[0].toUpperCase()}</Text>
                </View>
                <View style={styles.memberInfo}>
                  <Text style={[styles.memberName, { color: colors.foreground }]}>{item.username}</Text>
                  {item.email && <Text style={[styles.memberEmail, { color: colors.mutedForeground }]}>{item.email}</Text>}
                  <View style={[styles.roleBadge, { backgroundColor: roleColor + "18" }]}>
                    <Text style={[styles.roleText, { color: roleColor }]}>{ROLE_LABEL[item.role] ?? item.role}</Text>
                  </View>
                </View>
                {!isOwner && (
                  <TouchableOpacity onPress={() => confirmRemove(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="user-minus" size={18} color={colors.destructive} />
                  </TouchableOpacity>
                )}
              </View>
            </Card>
          );
        }}
      />

      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={() => setShowInviteForm(true)}>
        <Feather name="user-plus" size={22} color="#fff" />
      </TouchableOpacity>

      <FormSheet visible={showInviteForm} title="Üye Davet Et" onClose={() => setShowInviteForm(false)} onSave={() => {
        if (!inviteForm.email) { Alert.alert("Hata", "E-posta adresi gereklidir."); return; }
        inviteMutation.mutate(inviteForm);
      }} saving={inviteMutation.isPending}>
        <FieldInput label="E-posta Adresi" value={inviteForm.email} onChangeText={(v) => setInviteForm({ ...inviteForm, email: v })} keyboardType="email-address" placeholder="kullanici@email.com" required />
        <FieldSelect label="Rol" value={inviteForm.role} options={ROLE_OPTS} onSelect={(v) => setInviteForm({ ...inviteForm, role: v })} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orgCard: { padding: 18 },
  orgRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orgInfo: { flex: 1 },
  orgName: { fontSize: 18, fontWeight: "700", color: "#fff" },
  orgPlan: { fontSize: 13, color: "rgba(255,255,255,0.75)", marginTop: 3 },
  orgStats: { alignItems: "center" },
  orgStatValue: { fontSize: 24, fontWeight: "700", color: "#fff" },
  orgStatLabel: { fontSize: 12, color: "rgba(255,255,255,0.75)" },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120 },
  inviteSection: { borderWidth: 1, padding: 14, marginBottom: 12 },
  inviteSectionTitle: { fontSize: 14, fontWeight: "600", marginBottom: 10 },
  inviteRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  inviteEmail: { fontSize: 14 },
  inviteStatus: { fontSize: 12 },
  memberRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  memberAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  memberAvatarText: { fontSize: 18, fontWeight: "700" },
  memberInfo: { flex: 1, gap: 3 },
  memberName: { fontSize: 15, fontWeight: "600" },
  memberEmail: { fontSize: 12 },
  roleBadge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20, marginTop: 4 },
  roleText: { fontSize: 11, fontWeight: "600" },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

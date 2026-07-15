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
import { Invitation, OrganizationContext, OrganizationMember } from "@/lib/types";

const ROLE_OPTS = [
  { label: "Proje Yöneticisi", value: "project_manager" },
  { label: "Şantiye Şefi", value: "site_supervisor" },
  { label: "Muhasebeci", value: "accountant" },
  { label: "Saha Personeli", value: "field_staff" },
];
const ROLE_LABEL: Record<string, string> = {
  owner: "Sahibi",
  admin: "Admin",
  project_manager: "Proje Yöneticisi",
  site_supervisor: "Şantiye Şefi",
  accountant: "Muhasebeci",
  field_staff: "Saha Personeli",
};
const ROLE_COLOR: Record<string, string> = {
  owner: "#7c3aed",
  admin: "#dc2626",
  project_manager: "#0d6dc5",
  site_supervisor: "#059669",
  accountant: "#d4820a",
  field_staff: "#6b7a8d",
};

export default function TeamScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [showOrgForm, setShowOrgForm] = useState(false);
  const [orgForm, setOrgForm] = useState({ name: "", plan: "pro" });
  const [inviteForm, setInviteForm] = useState({ email: "", role: "field_staff" });
  const [editingMember, setEditingMember] = useState<OrganizationMember | null>(null);
  const [editRole, setEditRole] = useState("field_staff");

  const { data: orgCtx, isLoading: orgLoading } = useQuery({
    queryKey: ["organization"],
    queryFn: () => api.get<OrganizationContext | null>("/organization"),
  });
  const org = orgCtx?.organization;
  const myRole = orgCtx?.membership?.role;
  const canManage = myRole === "owner" || myRole === "project_manager";

  const { data: members, isLoading: membersLoading, refetch, isRefetching } = useQuery({
    queryKey: ["members", org?.id],
    queryFn: () => api.get<OrganizationMember[]>(`/organizations/${org?.id}/members`),
    enabled: !!org?.id,
  });
  const { data: invitations } = useQuery({
    queryKey: ["invitations", org?.id],
    queryFn: () => api.get<Invitation[]>(`/organizations/${org?.id}/invitations`),
    enabled: !!org?.id,
  });

  const pendingInvitations = (invitations ?? []).filter((i) => i.status === "Bekliyor");

  const createOrgMutation = useMutation({
    mutationFn: (body: { name: string; plan: string }) => api.post("/organizations", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["organization"] }); setShowOrgForm(false); setOrgForm({ name: "", plan: "pro" }); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Organizasyon oluşturulamadı."),
  });

  const inviteMutation = useMutation({
    mutationFn: (body: { email: string; role: string }) => api.post(`/organizations/${org?.id}/invitations`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invitations", org?.id] }); setShowInviteForm(false); setInviteForm({ email: "", role: "field_staff" }); Alert.alert("Başarılı", "Davet gönderildi."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Davet gönderilemedi."),
  });
  const removeMutation = useMutation({
    mutationFn: (memberId: string) => api.delete(`/organizations/${org?.id}/members/${memberId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members", org?.id] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Üye kaldırılamadı."),
  });
  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: string }) => api.patch(`/organizations/${org?.id}/members/${memberId}`, { role }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["members", org?.id] }); setEditingMember(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Rol güncellenemedi."),
  });
  const cancelInviteMutation = useMutation({
    mutationFn: (invitationId: string) => api.delete(`/invitations/${invitationId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations", org?.id] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Davet iptal edilemedi."),
  });

  const confirmRemove = (m: OrganizationMember) => {
    const name = m.user?.username ?? m.userId;
    Alert.alert("Üyeyi Kaldır", `${name} üyesini kaldırmak istediğinize emin misiniz?`, [
      { text: "İptal", style: "cancel" },
      { text: "Kaldır", style: "destructive", onPress: () => removeMutation.mutate(m.id) },
    ]);
  };
  const confirmCancelInvite = (inv: Invitation) => {
    Alert.alert("Daveti İptal Et", `${inv.email} davetini iptal etmek istediğinize emin misiniz?`, [
      { text: "Vazgeç", style: "cancel" },
      { text: "İptal Et", style: "destructive", onPress: () => cancelInviteMutation.mutate(inv.id) },
    ]);
  };
  const openEditRole = (m: OrganizationMember) => { setEditingMember(m); setEditRole(m.role); };

  if (orgLoading) return <LoadingScreen />;

  if (!org) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={styles.emptyOrg}>
          <EmptyState icon="users" title="Organizasyon yok" subtitle="Takım yönetimi için bir organizasyon oluşturun." />
          <TouchableOpacity style={[styles.createOrgBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]} onPress={() => setShowOrgForm(true)}>
            <Feather name="plus" size={18} color="#fff" />
            <Text style={styles.createOrgText}>Organizasyon Oluştur</Text>
          </TouchableOpacity>
        </View>
        <FormSheet visible={showOrgForm} title="Organizasyon Oluştur" onClose={() => setShowOrgForm(false)} onSave={() => {
          if (!orgForm.name) { Alert.alert("Hata", "Organizasyon adı gereklidir."); return; }
          createOrgMutation.mutate(orgForm);
        }} saving={createOrgMutation.isPending}>
          <FieldInput label="Organizasyon Adı" value={orgForm.name} onChangeText={(v) => setOrgForm({ ...orgForm, name: v })} placeholder="Firma / ekip adı" required />
          <FieldSelect label="Plan" value={orgForm.plan} options={[{ label: "Pro", value: "pro" }, { label: "Enterprise", value: "enterprise" }]} onSelect={(v) => setOrgForm({ ...orgForm, plan: v })} />
        </FormSheet>
      </View>
    );
  }

  if (membersLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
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

      <FlatList
        data={members ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListHeaderComponent={
          pendingInvitations.length > 0 ? (
            <View style={[styles.inviteSection, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
              <Text style={[styles.inviteSectionTitle, { color: colors.foreground }]}>
                <Feather name="mail" size={14} /> Bekleyen Davetler ({pendingInvitations.length})
              </Text>
              {pendingInvitations.map((inv) => (
                <View key={inv.id} style={styles.inviteRow}>
                  <View style={styles.inviteInfo}>
                    <Text style={[styles.inviteEmail, { color: colors.foreground }]}>{inv.email}</Text>
                    <Text style={[styles.inviteMeta, { color: colors.mutedForeground }]}>
                      {ROLE_LABEL[inv.role] ?? inv.role}
                      {inv.expiresAt ? ` • Son: ${new Date(inv.expiresAt).toLocaleDateString("tr-TR")}` : ""}
                    </Text>
                  </View>
                  <View style={styles.inviteRight}>
                    <Text style={[styles.inviteStatus, { color: colors.mutedForeground }]}>Bekliyor</Text>
                    {canManage && (
                      <TouchableOpacity onPress={() => confirmCancelInvite(inv)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Feather name="x-circle" size={18} color={colors.destructive} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={<EmptyState icon="users" title="Üye bulunamadı" subtitle="Takıma üye davet edin." />}
        renderItem={({ item }) => {
          const roleColor = ROLE_COLOR[item.role] ?? colors.primary;
          const isOwner = item.role === "owner";
          const displayName = item.user?.username ?? item.userId;
          return (
            <Card>
              <View style={styles.memberRow}>
                <View style={[styles.memberAvatar, { backgroundColor: roleColor + "20" }]}>
                  <Text style={[styles.memberAvatarText, { color: roleColor }]}>{(displayName ?? "?")[0].toUpperCase()}</Text>
                </View>
                <View style={styles.memberInfo}>
                  <Text style={[styles.memberName, { color: colors.foreground }]}>{item.user?.fullName || displayName}</Text>
                  {item.user?.email && <Text style={[styles.memberEmail, { color: colors.mutedForeground }]}>{item.user.email}</Text>}
                  <View style={[styles.roleBadge, { backgroundColor: roleColor + "18" }]}>
                    <Text style={[styles.roleText, { color: roleColor }]}>{ROLE_LABEL[item.role] ?? item.role}</Text>
                  </View>
                </View>
                {!isOwner && canManage && (
                  <View style={styles.memberActions}>
                    <TouchableOpacity onPress={() => openEditRole(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="edit-2" size={18} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => confirmRemove(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="user-minus" size={18} color={colors.destructive} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </Card>
          );
        }}
      />

      {canManage && (
        <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={() => setShowInviteForm(true)}>
          <Feather name="user-plus" size={22} color="#fff" />
        </TouchableOpacity>
      )}

      <FormSheet visible={showInviteForm} title="Üye Davet Et" onClose={() => setShowInviteForm(false)} onSave={() => {
        if (!inviteForm.email) { Alert.alert("Hata", "E-posta adresi gereklidir."); return; }
        inviteMutation.mutate(inviteForm);
      }} saving={inviteMutation.isPending}>
        <FieldInput label="E-posta Adresi" value={inviteForm.email} onChangeText={(v) => setInviteForm({ ...inviteForm, email: v })} keyboardType="email-address" placeholder="kullanici@email.com" required />
        <FieldSelect label="Rol" value={inviteForm.role} options={ROLE_OPTS} onSelect={(v) => setInviteForm({ ...inviteForm, role: v })} />
      </FormSheet>

      <FormSheet visible={!!editingMember} title="Rolü Düzenle" onClose={() => setEditingMember(null)} onSave={() => {
        if (editingMember) updateRoleMutation.mutate({ memberId: editingMember.id, role: editRole });
      }} saving={updateRoleMutation.isPending}>
        {editingMember && (
          <FieldInput label="Üye" value={editingMember.user?.username ?? editingMember.userId} onChangeText={() => {}} editable={false} />
        )}
        <FieldSelect label="Rol" value={editRole} options={ROLE_OPTS} onSelect={setEditRole} />
      </FormSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  emptyOrg: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  createOrgBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
  createOrgText: { color: "#fff", fontSize: 15, fontWeight: "600" },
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
  inviteRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, gap: 8 },
  inviteInfo: { flex: 1 },
  inviteEmail: { fontSize: 14 },
  inviteMeta: { fontSize: 12, marginTop: 2 },
  inviteRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  inviteStatus: { fontSize: 12 },
  memberRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  memberAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  memberAvatarText: { fontSize: 18, fontWeight: "700" },
  memberInfo: { flex: 1, gap: 3 },
  memberName: { fontSize: 15, fontWeight: "600" },
  memberEmail: { fontSize: 12 },
  roleBadge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20, marginTop: 4 },
  roleText: { fontSize: 11, fontWeight: "600" },
  memberActions: { flexDirection: "row", gap: 14 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { AdminNotification, AdminUser, EnterpriseRequest, SubscriptionRequest } from "@/lib/types";

const PLAN_LABEL: Record<string, string> = { starter: "Starter", pro: "Pro", enterprise: "Enterprise" };
const PERIOD_LABEL: Record<string, string> = { monthly: "Aylık", yearly: "Yıllık" };
const ROLE_LABEL: Record<string, string> = { admin: "Yönetici", subscriber: "Abone", demo: "Demo" };
const ROLE_OPTS = [
  { label: "Demo", value: "demo" },
  { label: "Abone", value: "subscriber" },
  { label: "Yönetici", value: "admin" },
];

export default function AdminScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editRole, setEditRole] = useState("demo");

  const { data: users, isLoading: usersLoading, refetch: refetchUsers, isRefetching } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => api.get<AdminUser[]>("/admin/users"),
  });
  const { data: subRequests, isLoading: subLoading } = useQuery({
    queryKey: ["admin-subscription-requests"],
    queryFn: () => api.get<SubscriptionRequest[]>("/admin/subscription-requests"),
  });
  const { data: enterpriseRequests } = useQuery({
    queryKey: ["admin-enterprise-requests"],
    queryFn: () => api.get<EnterpriseRequest[]>("/admin/enterprise-requests"),
  });
  const { data: notifications } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => api.get<AdminNotification[]>("/admin/notifications"),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/subscription-requests/${id}/approve`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-subscription-requests"] }); qc.invalidateQueries({ queryKey: ["admin-users"] }); Alert.alert("Başarılı", "Abonelik talebi onaylandı."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Onaylama başarısız."),
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/subscription-requests/${id}/reject`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-subscription-requests"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Reddetme başarısız."),
  });
  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.patch(`/admin/users/${id}/role`, { role }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); setEditingUser(null); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Rol güncellenemedi."),
  });
  const deleteUserMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Kullanıcı silinemedi."),
  });
  const enterpriseMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/admin/enterprise-requests/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-enterprise-requests"] }),
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });

  const confirmApprove = (req: SubscriptionRequest) => {
    Alert.alert("Onayla", `${req.user?.username ?? "Kullanıcı"} için ${PLAN_LABEL[req.plan] ?? req.plan} planı onaylansın mı?`, [
      { text: "İptal", style: "cancel" },
      { text: "Onayla", onPress: () => approveMutation.mutate(req.id) },
    ]);
  };
  const confirmReject = (req: SubscriptionRequest) => {
    Alert.alert("Reddet", "Bu talep reddedilsin mi?", [
      { text: "İptal", style: "cancel" },
      { text: "Reddet", style: "destructive", onPress: () => rejectMutation.mutate(req.id) },
    ]);
  };
  const confirmDeleteUser = (u: AdminUser) => {
    Alert.alert("Kullanıcıyı Sil", `${u.username} silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteUserMutation.mutate(u.id) },
    ]);
  };
  const openEditRole = (u: AdminUser) => { setEditingUser(u); setEditRole(u.role); };

  const pendingRequests = (subRequests ?? []).filter((r) => r.status === "Bekliyor");
  const pendingEnterprise = (enterpriseRequests ?? []).filter((r) => r.status === "Bekliyor");
  const unreadNotifs = (notifications ?? []).filter((n) => n.isRead === "false").length;

  if (usersLoading || subLoading) return <LoadingScreen />;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetchUsers} tintColor={colors.primary} />}
    >
      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: colors.primary + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.statValue, { color: colors.primary }]}>{users?.length ?? 0}</Text>
          <Text style={[styles.statLabel, { color: colors.primary }]}>Kullanıcı</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: colors.destructive + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.statValue, { color: colors.destructive }]}>{pendingRequests.length}</Text>
          <Text style={[styles.statLabel, { color: colors.destructive }]}>Bekleyen Talep</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: "#d4820a18", borderRadius: colors.radius }]}>
          <Text style={[styles.statValue, { color: "#d4820a" }]}>{unreadNotifs}</Text>
          <Text style={[styles.statLabel, { color: "#d4820a" }]}>Bildirim</Text>
        </View>
      </View>

      {/* Pending subscription requests */}
      {pendingRequests.length > 0 && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Bekleyen Abonelik Talepleri ({pendingRequests.length})</Text>
          {pendingRequests.map((req) => (
            <View key={req.id} style={[styles.requestItem, { borderColor: colors.border }]}>
              <View style={styles.requestInfo}>
                <Text style={[styles.requestUser, { color: colors.foreground }]}>{req.user?.fullName || req.user?.username || "Kullanıcı"}</Text>
                <View style={[styles.planBadge, { backgroundColor: colors.primary + "18" }]}>
                  <Text style={[styles.planBadgeText, { color: colors.primary }]}>{PLAN_LABEL[req.plan] ?? req.plan}</Text>
                </View>
              </View>
              <Text style={[styles.requestMeta, { color: colors.mutedForeground }]}>
                {PERIOD_LABEL[req.period] ?? req.period} • {Number(req.amount).toLocaleString("tr-TR")} TL
              </Text>
              {req.notes && <Text style={[styles.requestNote, { color: colors.mutedForeground }]} numberOfLines={2}>{req.notes}</Text>}
              <View style={styles.requestActions}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.success + "18", borderRadius: 8 }]} onPress={() => confirmApprove(req)}>
                  <Feather name="check" size={16} color={colors.success} />
                  <Text style={[styles.actionBtnText, { color: colors.success }]}>Onayla</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.destructive + "18", borderRadius: 8 }]} onPress={() => confirmReject(req)}>
                  <Feather name="x" size={16} color={colors.destructive} />
                  <Text style={[styles.actionBtnText, { color: colors.destructive }]}>Reddet</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </Card>
      )}

      {/* Enterprise requests */}
      {pendingEnterprise.length > 0 && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Enterprise Talepleri ({pendingEnterprise.length})</Text>
          {pendingEnterprise.map((req) => (
            <View key={req.id} style={[styles.requestItem, { borderColor: colors.border }]}>
              <Text style={[styles.requestUser, { color: colors.foreground }]}>{req.user?.companyName || req.user?.fullName || req.user?.username || "Kullanıcı"}</Text>
              {req.user?.email && <Text style={[styles.requestMeta, { color: colors.mutedForeground }]}>{req.user.email}</Text>}
              <View style={styles.requestActions}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.success + "18", borderRadius: 8 }]} onPress={() => enterpriseMutation.mutate({ id: req.id, status: "İletişime Geçildi" })}>
                  <Feather name="phone" size={16} color={colors.success} />
                  <Text style={[styles.actionBtnText, { color: colors.success }]}>İletişime Geçildi</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.destructive + "18", borderRadius: 8 }]} onPress={() => enterpriseMutation.mutate({ id: req.id, status: "İptal" })}>
                  <Feather name="x" size={16} color={colors.destructive} />
                  <Text style={[styles.actionBtnText, { color: colors.destructive }]}>İptal</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </Card>
      )}

      {/* Users list */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Kullanıcılar ({users?.length ?? 0})</Text>
        {(users ?? []).map((u) => (
          <View key={u.id} style={[styles.userItem, { borderBottomColor: colors.border }]}>
            <View style={[styles.userAvatar, { backgroundColor: colors.primary + "18" }]}>
              <Text style={[styles.userAvatarText, { color: colors.primary }]}>{(u.username ?? "?")[0].toUpperCase()}</Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.foreground }]}>{u.fullName || u.username}</Text>
              {u.email && <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{u.email}</Text>}
              {u.companyName && <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{u.companyName}</Text>}
            </View>
            <View style={styles.userRight}>
              <View style={[styles.roleBadge, { backgroundColor: colors.accent }]}>
                <Text style={[styles.roleText, { color: colors.mutedForeground }]}>{ROLE_LABEL[u.role] ?? u.role}</Text>
              </View>
              <View style={styles.userActions}>
                <TouchableOpacity onPress={() => openEditRole(u)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="edit-2" size={16} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDeleteUser(u)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </Card>

      <FormSheet visible={!!editingUser} title="Rolü Düzenle" onClose={() => setEditingUser(null)} onSave={() => {
        if (editingUser) updateRoleMutation.mutate({ id: editingUser.id, role: editRole });
      }} saving={updateRoleMutation.isPending}>
        {editingUser && (
          <Text style={[styles.editUserName, { color: colors.foreground }]}>{editingUser.fullName || editingUser.username}</Text>
        )}
        <FieldSelect label="Rol" value={editRole} options={ROLE_OPTS} onSelect={setEditRole} />
      </FormSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, padding: 14, alignItems: "center" },
  statValue: { fontSize: 28, fontWeight: "700" },
  statLabel: { fontSize: 11, fontWeight: "500", marginTop: 4, textAlign: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginBottom: 14 },
  requestItem: { borderTopWidth: 1, paddingTop: 12, marginTop: 8 },
  requestInfo: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  requestUser: { flex: 1, fontSize: 14, fontWeight: "600" },
  requestMeta: { fontSize: 13, marginBottom: 6 },
  planBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  planBadgeText: { fontSize: 12, fontWeight: "600" },
  requestNote: { fontSize: 13, marginBottom: 10 },
  requestActions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 10 },
  actionBtnText: { fontSize: 14, fontWeight: "600" },
  userItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1 },
  userAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  userAvatarText: { fontSize: 16, fontWeight: "700" },
  userInfo: { flex: 1 },
  userName: { fontSize: 14, fontWeight: "600" },
  userEmail: { fontSize: 12, marginTop: 2 },
  userRight: { alignItems: "flex-end", gap: 8 },
  userActions: { flexDirection: "row", gap: 14 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  roleText: { fontSize: 11, fontWeight: "600" },
  editUserName: { fontSize: 16, fontWeight: "600" },
});

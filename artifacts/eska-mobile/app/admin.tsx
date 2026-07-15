import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { Alert, FlatList, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

export default function AdminScreen() {
  const colors = useColors();
  const qc = useQueryClient();

  const { data: users, isLoading: usersLoading, refetch: refetchUsers, isRefetching: refetchingUsers } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => api.get<any[]>("/admin/users"),
  });
  const { data: subRequests, isLoading: subLoading, refetch: refetchSubs, isRefetching: refetchingSubs } = useQuery({
    queryKey: ["admin-subscription-requests"],
    queryFn: () => api.get<any[]>("/admin/subscription-requests"),
  });
  const { data: notifications } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => api.get<any[]>("/admin/notifications"),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/subscription-requests/${id}/approve`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-subscription-requests"] }); Alert.alert("Başarılı", "Abonelik talebi onaylandı."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Onaylama başarısız."),
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/subscription-requests/${id}/reject`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-subscription-requests"] }),
  });

  const confirmApprove = (req: any) => {
    Alert.alert("Onayla", `${req.userId} için ${req.requestedPlan} planı onaylansın mı?`, [
      { text: "İptal", style: "cancel" },
      { text: "Onayla", onPress: () => approveMutation.mutate(req.id) },
    ]);
  };
  const confirmReject = (req: any) => {
    Alert.alert("Reddet", "Bu talep reddedilsin mi?", [
      { text: "İptal", style: "cancel" },
      { text: "Reddet", style: "destructive", onPress: () => rejectMutation.mutate(req.id) },
    ]);
  };

  const pendingRequests = (subRequests ?? []).filter((r) => r.status === "pending");
  const unreadNotifs = (notifications ?? []).filter((n) => !n.isRead).length;

  if (usersLoading || subLoading) return <LoadingScreen />;

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.container}>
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
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Bekleyen Abonelik Talepleri ({pendingRequests.length})
          </Text>
          {pendingRequests.map((req) => (
            <View key={req.id} style={[styles.requestItem, { borderColor: colors.border }]}>
              <View style={styles.requestInfo}>
                <Text style={[styles.requestUser, { color: colors.foreground }]}>{req.userId ?? "Kullanıcı"}</Text>
                <View style={[styles.planBadge, { backgroundColor: colors.primary + "18" }]}>
                  <Text style={[styles.planBadgeText, { color: colors.primary }]}>{req.requestedPlan}</Text>
                </View>
              </View>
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

      {/* Users list */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Kullanıcılar ({users?.length ?? 0})</Text>
        {(users ?? []).map((u) => (
          <View key={u.id} style={[styles.userItem, { borderBottomColor: colors.border }]}>
            <View style={[styles.userAvatar, { backgroundColor: colors.primary + "18" }]}>
              <Text style={[styles.userAvatarText, { color: colors.primary }]}>{(u.username ?? "?")[0].toUpperCase()}</Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.foreground }]}>{u.username}</Text>
              {u.email && <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{u.email}</Text>}
            </View>
            <View style={[styles.roleBadge, { backgroundColor: colors.accent }]}>
              <Text style={[styles.roleText, { color: colors.mutedForeground }]}>{u.role}</Text>
            </View>
          </View>
        ))}
      </Card>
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
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  roleText: { fontSize: 11, fontWeight: "600" },
});

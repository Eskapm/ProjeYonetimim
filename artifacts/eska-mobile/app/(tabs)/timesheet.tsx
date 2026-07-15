import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { HubMenuItem } from "@/components/HubMenuItem";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

export default function MoreHub() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: () => api.get<any[]>("/customers"),
  });
  const { data: subcontractors } = useQuery({
    queryKey: ["subcontractors"],
    queryFn: () => api.get<any[]>("/subcontractors"),
  });

  const paddingBottom = Platform.OS === "web" ? 34 + 84 : insets.bottom + 90;

  const handleLogout = () => {
    Alert.alert("Çıkış", "Oturumu kapatmak istediğinize emin misiniz?", [
      { text: "İptal", style: "cancel" },
      { text: "Çıkış Yap", style: "destructive", onPress: logout },
    ]);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.container, { paddingBottom }]}
    >
      {/* User Card */}
      <View
        style={[
          styles.userCard,
          {
            backgroundColor: colors.primary,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View style={styles.userAvatar}>
          <Text style={styles.userAvatarText}>
            {(user?.firstName?.[0] ?? user?.username?.[0] ?? "E").toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>
            {user?.firstName
              ? `${user.firstName} ${user?.lastName ?? ""}`
              : user?.username ?? "Kullanıcı"}
          </Text>
          <Text style={styles.userRole}>{user?.email ?? ""}</Text>
        </View>
      </View>

      <Text style={[styles.section, { color: colors.foreground }]}>
        Kişiler
      </Text>

      <HubMenuItem
        icon="users"
        label="Müşteriler"
        subtitle="Müşteri yönetimi"
        route="/customers"
        color={colors.primary}
        badge={customers?.length}
      />
      <HubMenuItem
        icon="tool"
        label="Taşeronlar"
        subtitle="Taşeron ve tedarikçi yönetimi"
        route="/subcontractors"
        color="#d4820a"
        badge={subcontractors?.length}
      />

      <Text style={[styles.section, { color: colors.foreground }]}>
        Diğer
      </Text>

      <HubMenuItem
        icon="folder"
        label="Dokümanlar"
        subtitle="Proje dosya ve belgeleri"
        route="/documents"
        color="#0891b2"
      />
      <HubMenuItem
        icon="pie-chart"
        label="Raporlar"
        subtitle="Analitik ve grafikler"
        route="/reports"
        color="#7c3aed"
      />
      <HubMenuItem
        icon="users"
        label="Takım"
        subtitle="Organizasyon ve ekip yönetimi"
        route="/team"
        color="#059669"
      />
      <HubMenuItem
        icon="credit-card"
        label="Abonelik"
        subtitle="Plan ve fatura bilgileri"
        route="/subscription"
        color="#dc2626"
      />

      {user?.role === "admin" && (
        <>
          <Text style={[styles.section, { color: colors.foreground }]}>
            Yönetim
          </Text>
          <HubMenuItem
            icon="settings"
            label="Admin Paneli"
            subtitle="Sistem yönetimi"
            route="/admin"
            color="#6b7a8d"
          />
        </>
      )}

      {/* Logout */}
      <TouchableOpacity
        style={[
          styles.logoutBtn,
          { borderColor: colors.destructive + "40", borderRadius: colors.radius },
        ]}
        onPress={handleLogout}
        activeOpacity={0.75}
      >
        <Feather name="log-out" size={18} color={colors.destructive} />
        <Text style={[styles.logoutText, { color: colors.destructive }]}>
          Çıkış Yap
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 0 },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    marginBottom: 20,
    gap: 14,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: { fontSize: 20, fontWeight: "700", color: "#fff" },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: "600", color: "#fff" },
  userRole: { fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 },
  section: { fontSize: 13, fontWeight: "600", marginBottom: 10, marginTop: 8, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 14,
    borderWidth: 1,
    marginTop: 16,
  },
  logoutText: { fontSize: 15, fontWeight: "600" },
});

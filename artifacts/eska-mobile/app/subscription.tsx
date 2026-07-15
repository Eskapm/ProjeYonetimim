import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { FieldInput } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

const PLAN_FEATURES: Record<string, string[]> = {
  demo: ["5 proje limiti", "Temel modüller", "Sınırlı işlem kaydı"],
  starter: ["20 proje", "Tüm modüller", "Raporlar", "E-posta desteği"],
  pro: ["Sınırsız proje", "Tüm modüller", "Öncelikli destek", "API erişimi"],
  enterprise: ["Özel çözümler", "Sınırsız her şey", "Özel entegrasyon", "Dedicated destek"],
};
const PLAN_LABEL: Record<string, string> = { demo: "Demo", starter: "Starter", pro: "Pro", enterprise: "Enterprise" };
const PLAN_COLOR: Record<string, string> = { demo: "#6b7a8d", starter: "#0891b2", pro: "#0d6dc5", enterprise: "#7c3aed" };

export default function SubscriptionScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestNote, setRequestNote] = useState("");
  const [targetPlan, setTargetPlan] = useState("pro");

  const { data: requests, isLoading } = useQuery({
    queryKey: ["subscription-requests"],
    queryFn: () => api.get<any[]>("/subscription-requests"),
  });

  const requestMutation = useMutation({
    mutationFn: (body: { requestedPlan: string; notes?: string }) => api.post("/subscription-requests", body),
    onSuccess: () => { setShowRequestForm(false); setRequestNote(""); Alert.alert("Başarılı", "Abonelik talebiniz iletildi. Yönetici inceleyecek."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Talep gönderilemedi."),
  });

  if (isLoading) return <LoadingScreen />;

  const currentPlan = user?.role === "admin" ? "pro" : (user?.role === "demo" ? "demo" : "starter");
  const planColor = PLAN_COLOR[currentPlan] ?? colors.primary;
  const features = PLAN_FEATURES[currentPlan] ?? [];
  const pendingRequest = (requests ?? []).find((r) => r.status === "pending");

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.container}>
      {/* Current plan */}
      <View style={[styles.currentPlanCard, { backgroundColor: planColor, borderRadius: colors.radius }]}>
        <View style={styles.planHeader}>
          <View>
            <Text style={styles.planHeaderLabel}>Mevcut Plan</Text>
            <Text style={styles.planHeaderName}>{PLAN_LABEL[currentPlan] ?? currentPlan}</Text>
          </View>
          <View style={styles.planBadge}>
            <Feather name="check-circle" size={22} color="#fff" />
          </View>
        </View>
        <View style={styles.featureList}>
          {features.map((f) => (
            <View key={f} style={styles.featureRow}>
              <Feather name="check" size={14} color="rgba(255,255,255,0.9)" />
              <Text style={styles.featureText}>{f}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Pending request notice */}
      {pendingRequest && (
        <View style={[styles.pendingCard, { backgroundColor: "#d4820a18", borderColor: "#d4820a40", borderRadius: colors.radius }]}>
          <Feather name="clock" size={18} color="#d4820a" />
          <Text style={[styles.pendingText, { color: "#d4820a" }]}>
            "{PLAN_LABEL[pendingRequest.requestedPlan] ?? pendingRequest.requestedPlan}" planı için talebiniz inceleniyor.
          </Text>
        </View>
      )}

      {/* Plan options */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Planlar</Text>
        {(["starter", "pro", "enterprise"] as const).map((plan) => {
          const isCurrentPlan = plan === currentPlan;
          const pColor = PLAN_COLOR[plan];
          return (
            <TouchableOpacity
              key={plan}
              style={[styles.planOption, { borderColor: isCurrentPlan ? pColor : colors.border, borderRadius: colors.radius }, isCurrentPlan && { backgroundColor: pColor + "10" }]}
              onPress={() => { if (!isCurrentPlan && !pendingRequest) { setTargetPlan(plan); setShowRequestForm(true); } }}
              activeOpacity={isCurrentPlan ? 1 : 0.75}
            >
              <View style={styles.planOptionRow}>
                <View style={[styles.planDot, { backgroundColor: pColor }]} />
                <Text style={[styles.planOptionName, { color: colors.foreground }]}>{PLAN_LABEL[plan]}</Text>
                {isCurrentPlan && (
                  <View style={[styles.currentBadge, { backgroundColor: pColor + "20" }]}>
                    <Text style={[styles.currentBadgeText, { color: pColor }]}>Mevcut</Text>
                  </View>
                )}
                {!isCurrentPlan && !pendingRequest && (
                  <Text style={[styles.upgradeText, { color: pColor }]}>Yükselt →</Text>
                )}
              </View>
              <View style={styles.planFeatures}>
                {PLAN_FEATURES[plan].slice(0, 2).map((f) => (
                  <Text key={f} style={[styles.planFeatureItem, { color: colors.mutedForeground }]}>• {f}</Text>
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </Card>

      <FormSheet visible={showRequestForm} title="Plan Yükseltme Talebi" onClose={() => setShowRequestForm(false)} onSave={() => requestMutation.mutate({ requestedPlan: targetPlan, notes: requestNote })} saving={requestMutation.isPending}>
        <View style={[styles.planSummary, { backgroundColor: (PLAN_COLOR[targetPlan] ?? colors.primary) + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.planSummaryLabel, { color: colors.mutedForeground }]}>Talep edilen plan</Text>
          <Text style={[styles.planSummaryValue, { color: PLAN_COLOR[targetPlan] ?? colors.primary }]}>{PLAN_LABEL[targetPlan] ?? targetPlan}</Text>
        </View>
        <FieldInput label="Notlar (isteğe bağlı)" value={requestNote} onChangeText={setRequestNote} multiline placeholder="Neden bu plana geçmek istiyorsunuz?" />
      </FormSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  currentPlanCard: { padding: 20 },
  planHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  planHeaderLabel: { fontSize: 13, color: "rgba(255,255,255,0.75)", fontWeight: "500" },
  planHeaderName: { fontSize: 26, fontWeight: "700", color: "#fff", marginTop: 2 },
  planBadge: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  featureList: { gap: 8 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureText: { color: "rgba(255,255,255,0.9)", fontSize: 14 },
  pendingCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderWidth: 1 },
  pendingText: { flex: 1, fontSize: 14, fontWeight: "500" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 14 },
  planOption: { borderWidth: 1.5, padding: 14, marginBottom: 10 },
  planOptionRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  planDot: { width: 10, height: 10, borderRadius: 5 },
  planOptionName: { flex: 1, fontSize: 16, fontWeight: "600" },
  currentBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  currentBadgeText: { fontSize: 12, fontWeight: "600" },
  upgradeText: { fontSize: 13, fontWeight: "600" },
  planFeatures: { gap: 4 },
  planFeatureItem: { fontSize: 12 },
  planSummary: { padding: 14, gap: 4 },
  planSummaryLabel: { fontSize: 12 },
  planSummaryValue: { fontSize: 20, fontWeight: "700" },
});

import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { SubscriptionRequest } from "@/lib/types";

const PLAN_FEATURES: Record<string, string[]> = {
  demo: ["5 proje limiti", "Temel modüller", "Sınırlı işlem kaydı"],
  starter: ["20 proje", "Tüm modüller", "Raporlar", "E-posta desteği"],
  pro: ["Sınırsız proje", "Tüm modüller", "Öncelikli destek", "API erişimi"],
  enterprise: ["Özel çözümler", "Sınırsız her şey", "Özel entegrasyon", "Dedicated destek"],
};
const PLAN_LABEL: Record<string, string> = { demo: "Demo", starter: "Starter", pro: "Pro", enterprise: "Enterprise" };
const PLAN_COLOR: Record<string, string> = { demo: "#6b7a8d", starter: "#0891b2", pro: "#0d6dc5", enterprise: "#7c3aed" };
const PERIOD_LABEL: Record<string, string> = { monthly: "Aylık", yearly: "Yıllık" };
const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  starter: { monthly: 499, yearly: 4990 },
  pro: { monthly: 1499, yearly: 14990 },
  enterprise: { monthly: 0, yearly: 0 },
};
const STATUS_LABEL: Record<string, string> = {
  Bekliyor: "Bekliyor",
  Onaylandı: "Onaylandı",
  Reddedildi: "Reddedildi",
  İptal: "İptal Edildi",
};
const STATUS_COLOR: Record<string, string> = {
  Bekliyor: "#d4820a",
  Onaylandı: "#059669",
  Reddedildi: "#dc2626",
  İptal: "#6b7a8d",
};

const BANK_INFO = {
  bankName: "Ziraat Bankası",
  accountHolder: "Eska Yapı Mühendislik İnşaat Ltd. Şti.",
  iban: "TR12 0001 0012 3456 7890 1234 56",
  branch: "Kadıköy Şubesi",
};

export default function SubscriptionScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestNote, setRequestNote] = useState("");
  const [targetPlan, setTargetPlan] = useState("pro");
  const [targetPeriod, setTargetPeriod] = useState("monthly");

  const { data: requests, isLoading } = useQuery({
    queryKey: ["subscription-requests"],
    queryFn: () => api.get<SubscriptionRequest[]>("/subscription-requests"),
  });

  const requestMutation = useMutation({
    mutationFn: (body: { plan: string; period: string; amount: string; notes?: string }) => api.post("/subscription-requests", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subscription-requests"] }); setShowRequestForm(false); setRequestNote(""); Alert.alert("Başarılı", "Abonelik talebiniz iletildi. Yönetici inceleyecek."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Talep gönderilemedi."),
  });
  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/subscription-requests/${id}/cancel`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subscription-requests"] }); Alert.alert("Talep İptal Edildi", "Abonelik talebiniz iptal edildi."); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "İptal edilemedi."),
  });

  if (isLoading) return <LoadingScreen />;

  const currentPlan = user?.role === "admin" ? "pro" : (user?.role === "demo" ? "demo" : (user as any)?.subscriptionPlan || "starter");
  const planColor = PLAN_COLOR[currentPlan] ?? colors.primary;
  const features = PLAN_FEATURES[currentPlan] ?? [];
  const pendingRequest = (requests ?? []).find((r) => r.status === "Bekliyor");
  const historyRequests = (requests ?? []).filter((r) => r.status !== "Bekliyor");
  const targetAmount = PLAN_PRICES[targetPlan]?.[targetPeriod as "monthly" | "yearly"] ?? 0;

  const confirmCancel = (id: string) => {
    Alert.alert("Talebi İptal Et", "Bekleyen talebiniz iptal edilsin mi?", [
      { text: "Vazgeç", style: "cancel" },
      { text: "İptal Et", style: "destructive", onPress: () => cancelMutation.mutate(id) },
    ]);
  };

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

      {/* Pending request with bank info */}
      {pendingRequest && (
        <Card>
          <View style={styles.pendingHeader}>
            <Feather name="clock" size={18} color="#d4820a" />
            <Text style={[styles.pendingTitle, { color: colors.foreground }]}>Bekleyen Abonelik Talebi</Text>
          </View>
          <View style={styles.pendingGrid}>
            <View style={styles.pendingCell}>
              <Text style={[styles.pendingLabel, { color: colors.mutedForeground }]}>Plan</Text>
              <Text style={[styles.pendingValue, { color: colors.foreground }]}>{PLAN_LABEL[pendingRequest.plan] ?? pendingRequest.plan}</Text>
            </View>
            <View style={styles.pendingCell}>
              <Text style={[styles.pendingLabel, { color: colors.mutedForeground }]}>Periyot</Text>
              <Text style={[styles.pendingValue, { color: colors.foreground }]}>{PERIOD_LABEL[pendingRequest.period] ?? pendingRequest.period}</Text>
            </View>
            <View style={styles.pendingCell}>
              <Text style={[styles.pendingLabel, { color: colors.mutedForeground }]}>Tutar</Text>
              <Text style={[styles.pendingValue, { color: colors.foreground }]}>{Number(pendingRequest.amount).toLocaleString("tr-TR")} TL</Text>
            </View>
          </View>

          <View style={[styles.bankBox, { backgroundColor: colors.accent, borderRadius: colors.radius - 2 }]}>
            <Text style={[styles.bankTitle, { color: colors.foreground }]}>Banka Havale Bilgileri</Text>
            <BankRow label="Banka" value={BANK_INFO.bankName} colors={colors} />
            <BankRow label="Hesap Sahibi" value={BANK_INFO.accountHolder} colors={colors} />
            <BankRow label="IBAN" value={BANK_INFO.iban} colors={colors} />
            <BankRow label="Şube" value={BANK_INFO.branch} colors={colors} />
            <Text style={[styles.bankNote, { color: "#d4820a" }]}>
              Havale açıklamasına kullanıcı adınızı yazınız: {user?.username}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.cancelBtn, { borderColor: colors.destructive, borderRadius: colors.radius - 2 }]}
            onPress={() => confirmCancel(pendingRequest.id)}
            disabled={cancelMutation.isPending}
          >
            <Feather name="x-circle" size={16} color={colors.destructive} />
            <Text style={[styles.cancelBtnText, { color: colors.destructive }]}>Talebi İptal Et</Text>
          </TouchableOpacity>
        </Card>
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
              onPress={() => { if (!isCurrentPlan && !pendingRequest) { setTargetPlan(plan); setTargetPeriod("monthly"); setShowRequestForm(true); } }}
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
              {plan !== "enterprise" && (
                <Text style={[styles.planPrice, { color: colors.mutedForeground }]}>
                  {PLAN_PRICES[plan].monthly.toLocaleString("tr-TR")} TL/ay • {PLAN_PRICES[plan].yearly.toLocaleString("tr-TR")} TL/yıl
                </Text>
              )}
              <View style={styles.planFeatures}>
                {PLAN_FEATURES[plan].slice(0, 2).map((f) => (
                  <Text key={f} style={[styles.planFeatureItem, { color: colors.mutedForeground }]}>• {f}</Text>
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </Card>

      {/* Request history */}
      {historyRequests.length > 0 && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Talep Geçmişi</Text>
          {historyRequests.map((req) => (
            <View key={req.id} style={[styles.historyItem, { borderBottomColor: colors.border }]}>
              <View style={styles.historyInfo}>
                <Text style={[styles.historyPlan, { color: colors.foreground }]}>
                  {PLAN_LABEL[req.plan] ?? req.plan} - {PERIOD_LABEL[req.period] ?? req.period}
                </Text>
                <Text style={[styles.historyMeta, { color: colors.mutedForeground }]}>
                  {req.createdAt ? new Date(req.createdAt).toLocaleDateString("tr-TR") : ""} • {Number(req.amount).toLocaleString("tr-TR")} TL
                </Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLOR[req.status] ?? colors.mutedForeground) + "18" }]}>
                <Text style={[styles.statusText, { color: STATUS_COLOR[req.status] ?? colors.mutedForeground }]}>{STATUS_LABEL[req.status] ?? req.status}</Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      <FormSheet
        visible={showRequestForm}
        title="Plan Yükseltme Talebi"
        onClose={() => setShowRequestForm(false)}
        onSave={() => requestMutation.mutate({ plan: targetPlan, period: targetPeriod, amount: String(targetAmount), notes: requestNote })}
        saving={requestMutation.isPending}
      >
        <View style={[styles.planSummary, { backgroundColor: (PLAN_COLOR[targetPlan] ?? colors.primary) + "18", borderRadius: colors.radius }]}>
          <Text style={[styles.planSummaryLabel, { color: colors.mutedForeground }]}>Talep edilen plan</Text>
          <Text style={[styles.planSummaryValue, { color: PLAN_COLOR[targetPlan] ?? colors.primary }]}>{PLAN_LABEL[targetPlan] ?? targetPlan}</Text>
        </View>
        <FieldSelect
          label="Periyot"
          value={targetPeriod}
          options={[{ label: "Aylık", value: "monthly" }, { label: "Yıllık", value: "yearly" }]}
          onSelect={setTargetPeriod}
        />
        <View style={[styles.amountBox, { backgroundColor: colors.accent, borderRadius: colors.radius - 2 }]}>
          <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Tutar</Text>
          <Text style={[styles.amountValue, { color: colors.foreground }]}>{targetAmount.toLocaleString("tr-TR")} TL</Text>
        </View>
        <FieldInput label="Notlar (isteğe bağlı)" value={requestNote} onChangeText={setRequestNote} multiline placeholder="Havale açıklaması, notunuz..." />
      </FormSheet>
    </ScrollView>
  );
}

function BankRow({ label, value, colors }: { label: string; value: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.bankRow}>
      <Text style={[styles.bankLabel, { color: colors.mutedForeground }]}>{label}:</Text>
      <Text style={[styles.bankValue, { color: colors.foreground }]}>{value}</Text>
    </View>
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
  pendingHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  pendingTitle: { fontSize: 15, fontWeight: "700" },
  pendingGrid: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginBottom: 14 },
  pendingCell: { minWidth: 90 },
  pendingLabel: { fontSize: 12 },
  pendingValue: { fontSize: 15, fontWeight: "600", marginTop: 2 },
  bankBox: { padding: 14, gap: 8, marginBottom: 12 },
  bankTitle: { fontSize: 14, fontWeight: "600", marginBottom: 4 },
  bankRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  bankLabel: { fontSize: 13 },
  bankValue: { fontSize: 13, fontWeight: "500", flexShrink: 1, textAlign: "right" },
  bankNote: { fontSize: 12, marginTop: 6, fontWeight: "500" },
  cancelBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, paddingVertical: 12 },
  cancelBtnText: { fontSize: 14, fontWeight: "600" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 14 },
  planOption: { borderWidth: 1.5, padding: 14, marginBottom: 10 },
  planOptionRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  planDot: { width: 10, height: 10, borderRadius: 5 },
  planOptionName: { flex: 1, fontSize: 16, fontWeight: "600" },
  currentBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  currentBadgeText: { fontSize: 12, fontWeight: "600" },
  upgradeText: { fontSize: 13, fontWeight: "600" },
  planPrice: { fontSize: 12, marginBottom: 6 },
  planFeatures: { gap: 4 },
  planFeatureItem: { fontSize: 12 },
  historyItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  historyInfo: { flex: 1 },
  historyPlan: { fontSize: 14, fontWeight: "600" },
  historyMeta: { fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: "600" },
  planSummary: { padding: 14, gap: 4 },
  planSummaryLabel: { fontSize: 12 },
  planSummaryValue: { fontSize: 20, fontWeight: "700" },
  amountBox: { padding: 14, gap: 4 },
  amountLabel: { fontSize: 12 },
  amountValue: { fontSize: 18, fontWeight: "700" },
});

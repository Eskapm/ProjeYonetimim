import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { Customer, Project, Transaction } from "@/lib/types";

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_OPTIONS = [
  { label: "Planlama", value: "Planlama" },
  { label: "Devam Ediyor", value: "Devam Ediyor" },
  { label: "Tamamlandı", value: "Tamamlandı" },
  { label: "Askıda", value: "Askıda" },
];

const EMPTY_FORM: Partial<Project> = {
  name: "",
  status: "Planlama",
  location: "",
  area: "",
  startDate: "",
  endDate: "",
  description: "",
  notes: "",
  customerId: "",
};

type Tab = "projects" | "transactions";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<Tab>("projects");
  const { activeProjectId, setActiveProjectId } = useProjectContext();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<Partial<Project>>(EMPTY_FORM);

  const {
    data: projects,
    isLoading: projectsLoading,
    refetch: refetchProjects,
    isRefetching: refetchingProjects,
  } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.get<Project[]>("/projects"),
  });

  const {
    data: transactions,
    isLoading: txLoading,
    refetch: refetchTx,
    isRefetching: refetchingTx,
  } = useQuery({
    queryKey: ["transactions"],
    queryFn: () => api.get<Transaction[]>("/transactions"),
  });

  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: () => api.get<Customer[]>("/customers"),
  });

  const isLoading = projectsLoading || txLoading;
  const isRefreshing = refetchingProjects || refetchingTx;

  const createMutation = useMutation({
    mutationFn: (body: Partial<Project>) => api.post("/projects", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setShowForm(false);
      setForm(EMPTY_FORM);
      setEditing(null);
    },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Proje oluşturulamadı."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Project> }) =>
      api.patch(`/projects/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setShowForm(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Güncelleme başarısız."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      if (activeProjectId === id) setActiveProjectId(null);
    },
  });

  const activeProject = (projects ?? []).find((p) => String(p.id) === activeProjectId);
  const totalProjects = projects?.length ?? 0;
  const activeCount = (projects ?? []).filter((p) => p.status === "Devam Ediyor").length;
  const completedCount = (projects ?? []).filter((p) => p.status === "Tamamlandı").length;

  const recentProjects = [...(projects ?? [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const recentTransactions = [...(transactions ?? [])]
    .sort((a, b) => {
      const aDate = (a as any).createdAt ?? a.date ?? "";
      const bDate = (b as any).createdAt ?? b.date ?? "";
      return new Date(bDate).getTime() - new Date(aDate).getTime();
    })
    .slice(0, 10);

  const customerOptions = [
    { label: "Müşteri Seçin", value: "" },
    ...(customers ?? []).map((c) => ({
      label: c.companyName ?? c.name,
      value: String(c.id),
    })),
  ];

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({ ...p });
    setShowForm(true);
  };

  const confirmDelete = (p: Project) => {
    Alert.alert("Sil", `"${p.name}" projesini silmek istiyor musunuz?`, [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => deleteMutation.mutate(p.id),
      },
    ]);
  };

  const handleSave = () => {
    if (!form.name?.trim()) {
      Alert.alert("Hata", "Proje adı zorunludur.");
      return;
    }
    const body: Partial<Project> = {
      ...form,
      customerId: form.customerId && form.customerId !== "" ? form.customerId : undefined,
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, body });
    } else {
      createMutation.mutate(body);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const paddingBottom = Platform.OS === "web" ? 34 : insets.bottom;

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: paddingBottom + 90 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              refetchProjects();
              refetchTx();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
              Hoş geldiniz,
            </Text>
            <Text style={[styles.userName, { color: colors.foreground }]}>
              {user?.firstName ?? user?.username ?? "Kullanıcı"}
            </Text>
          </View>
          <TouchableOpacity
            onPress={logout}
            style={[styles.iconBtn, { borderColor: colors.border }]}
          >
            <Feather name="log-out" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* Aktif Proje Seçici */}
        <View
          style={[
            styles.projectSelector,
            {
              backgroundColor: colors.primary + "10",
              borderColor: colors.primary + "30",
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={styles.projectSelectorTop}>
            <View style={styles.projectSelectorLeft}>
              <View
                style={[
                  styles.projectSelectorIcon,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Feather name="briefcase" size={20} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.projectSelectorLabel, { color: colors.mutedForeground }]}>
                  Aktif Proje
                </Text>
                <Text
                  style={[
                    styles.projectSelectorName,
                    { color: activeProject ? colors.foreground : colors.mutedForeground },
                  ]}
                >
                  {activeProject ? activeProject.name : "Proje seçilmedi"}
                </Text>
              </View>
            </View>
            <View style={styles.projectSelectorActions}>
              <TouchableOpacity
                style={[
                  styles.selectBtn,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: colors.radius - 4,
                  },
                ]}
                onPress={() => setPickerOpen(true)}
              >
                <Feather name="chevron-down" size={14} color="#fff" />
                <Text style={styles.selectBtnText}>Seçin</Text>
              </TouchableOpacity>
              {activeProject && (
                <TouchableOpacity
                  style={[
                    styles.clearBtn,
                    { borderColor: colors.border, borderRadius: colors.radius - 4 },
                  ]}
                  onPress={() => setActiveProjectId(null)}
                >
                  <Feather name="x" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          {activeProject && (
            <Text style={[styles.projectSelectorHint, { color: colors.mutedForeground }]}>
              Tüm modüllerde (Gelir/Gider, Şantiye Defteri, Hakediş) bu proje otomatik olarak seçili olacak.
            </Text>
          )}
        </View>

        {/* İstatistik Kartı */}
        <Card style={{ ...styles.statsCard, borderRadius: colors.radius }}>
          <View style={styles.statsRow}>
            <View
              style={[styles.statsIcon, { backgroundColor: colors.primary + "15" }]}
            >
              <Feather name="folder" size={22} color={colors.primary} />
            </View>
            <View style={styles.statsContent}>
              <Text style={[styles.statsValue, { color: colors.foreground }]}>
                {totalProjects}
              </Text>
              <Text style={[styles.statsTitle, { color: colors.foreground }]}>
                Toplam Proje
              </Text>
              <Text style={[styles.statsDesc, { color: colors.mutedForeground }]}>
                Aktif: {activeCount}  ·  Tamamlanan: {completedCount}
              </Text>
            </View>
          </View>
        </Card>

        {/* Sekme Başlıkları */}
        <View
          style={[
            styles.tabBar,
            { backgroundColor: colors.muted, borderRadius: colors.radius },
          ]}
        >
          {(
            [
              { key: "projects", label: "Son Eklenen Projeler" },
              { key: "transactions", label: "Son İşlemler" },
            ] as { key: Tab; label: string }[]
          ).map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[
                styles.tabItem,
                {
                  backgroundColor:
                    activeTab === t.key ? colors.card : "transparent",
                  borderRadius: colors.radius - 4,
                },
              ]}
              onPress={() => setActiveTab(t.key)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color:
                      activeTab === t.key ? colors.foreground : colors.mutedForeground,
                    fontWeight: activeTab === t.key ? "600" : "400",
                  },
                ]}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sekme İçerikleri */}
        {activeTab === "projects" ? (
          <View style={styles.tabContent}>
            {recentProjects.length === 0 ? (
              <EmptyState
                icon="briefcase"
                title="Henüz proje yok"
                subtitle='Yeni proje eklemek için + düğmesine basın'
              />
            ) : (
              recentProjects.map((p) => (
                <Card key={p.id} style={{ ...styles.projectCard, borderRadius: colors.radius }}>
                  {/* Proje Başlık */}
                  <View style={styles.projectCardHeader}>
                    <Text
                      style={[styles.projectName, { color: colors.foreground }]}
                      numberOfLines={1}
                    >
                      {p.name}
                    </Text>
                    <StatusBadge status={p.status} />
                  </View>

                  {/* Detaylar */}
                  <View style={styles.projectMeta}>
                    {p.location ? (
                      <View style={styles.metaRow}>
                        <Feather name="map-pin" size={12} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {p.location}
                        </Text>
                      </View>
                    ) : null}
                    {p.area ? (
                      <View style={styles.metaRow}>
                        <Feather name="maximize-2" size={12} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {p.area} m²
                        </Text>
                      </View>
                    ) : null}
                    {(p.startDate || p.endDate) ? (
                      <View style={styles.metaRow}>
                        <Feather name="calendar" size={12} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {p.startDate ?? "-"} → {p.endDate ?? "-"}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Aksiyonlar */}
                  <View style={[styles.projectActions, { borderTopColor: colors.border }]}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => router.push(`/project/${p.id}` as any)}
                    >
                      <Feather name="eye" size={14} color={colors.primary} />
                      <Text style={[styles.actionBtnText, { color: colors.primary }]}>
                        Görüntüle
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => openEdit(p)}>
                      <Feather name="edit-2" size={14} color={colors.mutedForeground} />
                      <Text style={[styles.actionBtnText, { color: colors.mutedForeground }]}>
                        Düzenle
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => confirmDelete(p)}
                    >
                      <Feather name="trash-2" size={14} color={colors.destructive} />
                      <Text style={[styles.actionBtnText, { color: colors.destructive }]}>
                        Sil
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )}
          </View>
        ) : (
          <View style={styles.tabContent}>
            {recentTransactions.length === 0 ? (
              <EmptyState
                icon="dollar-sign"
                title="Henüz işlem yok"
                subtitle="Gelir/gider eklemek için Mali sekmesini kullanın"
              />
            ) : (
              recentTransactions.map((tx, i) => (
                <Card key={tx.id ?? i} style={{ ...styles.txCard, borderRadius: colors.radius }}>
                  <View style={styles.txRow}>
                    <View
                      style={[
                        styles.txIcon,
                        {
                          backgroundColor:
                            tx.type === "Gelir"
                              ? colors.success + "20"
                              : colors.destructive + "20",
                        },
                      ]}
                    >
                      <Feather
                        name={tx.type === "Gelir" ? "trending-up" : "trending-down"}
                        size={16}
                        color={
                          tx.type === "Gelir" ? colors.success : colors.destructive
                        }
                      />
                    </View>
                    <View style={styles.txInfo}>
                      <Text
                        style={[styles.txDesc, { color: colors.foreground }]}
                        numberOfLines={1}
                      >
                        {tx.description}
                      </Text>
                      <Text style={[styles.txDate, { color: colors.mutedForeground }]}>
                        {tx.date}
                      </Text>
                    </View>
                    <View style={styles.txRight}>
                      <Text
                        style={[
                          styles.txAmount,
                          {
                            color:
                              tx.type === "Gelir" ? colors.success : colors.destructive,
                          },
                        ]}
                      >
                        {tx.type === "Gelir" ? "+" : "-"}
                        {formatCurrency(parseFloat(tx.amount ?? "0"))}
                      </Text>
                      <View
                        style={[
                          styles.txTypeBadge,
                          {
                            backgroundColor:
                              tx.type === "Gelir"
                                ? colors.success + "15"
                                : colors.destructive + "15",
                            borderRadius: 4,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.txTypeText,
                            {
                              color:
                                tx.type === "Gelir" ? colors.success : colors.destructive,
                            },
                          ]}
                        >
                          {tx.type}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Card>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Yeni Proje FAB */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            bottom: paddingBottom + 90,
          },
        ]}
        onPress={openCreate}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Proje Seçici Modal */}
      <Modal
        visible={pickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerOpen(false)}
      >
        <ProjectPickerModal
          projects={projects ?? []}
          selectedId={activeProjectId}
          onSelect={(id) => {
            setActiveProjectId(id);
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      </Modal>

      {/* Proje Form */}
      <FormSheet
        visible={showForm}
        title={editing ? "Projeyi Düzenle" : "Yeni Proje"}
        onClose={() => {
          setShowForm(false);
          setEditing(null);
          setForm(EMPTY_FORM);
        }}
        onSave={handleSave}
        saving={isSaving}
      >
        <FieldInput
          label="Proje Adı"
          required
          value={form.name ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
          placeholder="Proje adını girin"
        />
        <FieldSelect
          label="Müşteri"
          value={form.customerId ?? ""}
          options={customerOptions}
          onSelect={(v) => setForm((f) => ({ ...f, customerId: v }))}
        />
        <FieldInput
          label="Konum"
          value={form.location ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, location: v }))}
          placeholder="Şehir / İlçe"
        />
        <FieldInput
          label="Alan (m²)"
          value={form.area ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, area: v }))}
          keyboardType="numeric"
          placeholder="0"
        />
        <FieldInput
          label="Başlangıç Tarihi"
          value={form.startDate ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, startDate: v }))}
          placeholder="YYYY-AA-GG"
        />
        <FieldInput
          label="Bitiş Tarihi"
          value={form.endDate ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, endDate: v }))}
          placeholder="YYYY-AA-GG"
        />
        <FieldSelect
          label="Durum"
          required
          value={form.status ?? "Planlama"}
          options={STATUS_OPTIONS}
          onSelect={(v) => setForm((f) => ({ ...f, status: v }))}
        />
        <FieldInput
          label="Açıklama"
          value={form.description ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
          placeholder="Proje açıklaması..."
          multiline
        />
        <FieldInput
          label="Notlar"
          value={form.notes ?? ""}
          onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))}
          placeholder="İç notlar..."
          multiline
        />
      </FormSheet>
    </View>
  );
}

function ProjectPickerModal({
  projects,
  selectedId,
  onSelect,
  onClose,
}: {
  projects: Project[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[pickerStyles.root, { backgroundColor: colors.background }]}>
      <View
        style={[
          pickerStyles.header,
          {
            paddingTop: insets.top + 16,
            borderBottomColor: colors.border,
            backgroundColor: colors.card,
          },
        ]}
      >
        <Text style={[pickerStyles.title, { color: colors.foreground }]}>
          Aktif Proje Seçin
        </Text>
        <TouchableOpacity onPress={onClose}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={projects}
        keyExtractor={(item) => item.id}
        contentContainerStyle={pickerStyles.list}
        ListHeaderComponent={
          <TouchableOpacity
            style={[
              pickerStyles.item,
              {
                backgroundColor: selectedId === null ? colors.primary + "10" : colors.card,
                borderColor: selectedId === null ? colors.primary : colors.border,
                borderRadius: colors.radius,
              },
            ]}
            onPress={() => onSelect(null)}
          >
            <Feather
              name="x-circle"
              size={18}
              color={selectedId === null ? colors.primary : colors.mutedForeground}
            />
            <Text
              style={[
                pickerStyles.itemName,
                { color: selectedId === null ? colors.primary : colors.mutedForeground },
              ]}
            >
              Proje seçimi kaldır
            </Text>
          </TouchableOpacity>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              pickerStyles.item,
              {
                backgroundColor:
                  selectedId === item.id ? colors.primary + "10" : colors.card,
                borderColor: selectedId === item.id ? colors.primary : colors.border,
                borderRadius: colors.radius,
              },
            ]}
            onPress={() => onSelect(item.id)}
          >
            <Feather
              name="briefcase"
              size={18}
              color={selectedId === item.id ? colors.primary : colors.mutedForeground}
            />
            <View style={pickerStyles.itemContent}>
              <Text
                style={[
                  pickerStyles.itemName,
                  {
                    color:
                      selectedId === item.id ? colors.primary : colors.foreground,
                  },
                ]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <Text style={[pickerStyles.itemStatus, { color: colors.mutedForeground }]}>
                {item.status}
              </Text>
            </View>
            {selectedId === item.id && (
              <Feather name="check" size={18} color={colors.primary} />
            )}
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 16, paddingTop: 12 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 8,
  },
  greeting: { fontSize: 13 },
  userName: { fontSize: 22, fontWeight: "700" },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  projectSelector: {
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  projectSelectorTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  projectSelectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  projectSelectorIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  projectSelectorLabel: { fontSize: 11, fontWeight: "500" },
  projectSelectorName: { fontSize: 16, fontWeight: "600", marginTop: 2 },
  projectSelectorActions: { flexDirection: "row", gap: 6, alignItems: "center" },
  selectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  clearBtn: {
    width: 30,
    height: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  projectSelectorHint: {
    fontSize: 11,
    marginTop: 10,
    lineHeight: 15,
  },
  statsCard: { padding: 16, marginBottom: 16 },
  statsRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  statsIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  statsContent: { flex: 1 },
  statsValue: { fontSize: 28, fontWeight: "700", lineHeight: 32 },
  statsTitle: { fontSize: 14, fontWeight: "600", marginTop: 2 },
  statsDesc: { fontSize: 12, marginTop: 2 },
  tabBar: {
    flexDirection: "row",
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  tabLabel: { fontSize: 12 },
  tabContent: { gap: 10 },
  projectCard: { padding: 14 },
  projectCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
    gap: 8,
  },
  projectName: { fontSize: 15, fontWeight: "600", flex: 1 },
  projectMeta: { gap: 5, marginBottom: 12 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontSize: 12 },
  projectActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 4,
  },
  actionBtnText: { fontSize: 12, fontWeight: "500" },
  txCard: { padding: 12 },
  txRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txDate: { fontSize: 11, marginTop: 1 },
  txRight: { alignItems: "flex-end", gap: 4 },
  txAmount: { fontSize: 13, fontWeight: "700" },
  txTypeBadge: { paddingHorizontal: 6, paddingVertical: 2 },
  txTypeText: { fontSize: 10, fontWeight: "600" },
  fab: {
    position: "absolute",
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
});

const pickerStyles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: "700" },
  list: { padding: 16, gap: 8 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  itemContent: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: "600" },
  itemStatus: { fontSize: 12, marginTop: 2 },
});

import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { Alert, FlatList, Linking, Platform, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FieldInput, FieldSelect } from "@/components/FieldInput";
import { FormSheet } from "@/components/FormSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useProjectContext } from "@/context/ProjectContext";
import { useColors } from "@/hooks/useColors";
import { api, clearSession, getSessionHeaders, resolveApiUrl, triggerSessionExpired } from "@/lib/api";
import { Document, Project } from "@/lib/types";

const EMPTY: Partial<Document> = { name: "", category: "Diğer", description: "", fileUrl: "", fileType: "" };
const CATEGORY_OPTS = [
  { label: "Sözleşme", value: "Sözleşme" },
  { label: "Proje", value: "Proje" },
  { label: "Hakediş", value: "Hakediş" },
  { label: "Fatura", value: "Fatura" },
  { label: "Teknik Çizim", value: "Teknik Çizim" },
  { label: "Fotoğraf", value: "Fotoğraf" },
  { label: "Rapor", value: "Rapor" },
  { label: "Diğer", value: "Diğer" },
];
const CATEGORY_ICON: Record<string, string> = {
  "Sözleşme": "file-text", "Proje": "briefcase", "Hakediş": "dollar-sign", "Fatura": "credit-card",
  "Teknik Çizim": "map", "Fotoğraf": "image", "Rapor": "bar-chart-2", "Diğer": "file",
};
const CATEGORY_COLOR: Record<string, string> = {
  "Sözleşme": "#0891b2", "Proje": "#0d6dc5", "Hakediş": "#059669", "Fatura": "#d4820a",
  "Teknik Çizim": "#7c3aed", "Fotoğraf": "#db2777", "Rapor": "#7c3aed", "Diğer": "#6b7a8d",
};

export default function DocumentsScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { activeProjectId } = useProjectContext();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Document | null>(null);
  const [form, setForm] = useState<Partial<Document>>(EMPTY);
  const [uploading, setUploading] = useState(false);

  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ["documents"], queryFn: () => api.get<Document[]>("/documents") });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects") });
  const projectOptions = [{ label: "Proje Seçin", value: "" }, ...(projects ?? []).map((p) => ({ label: p.name, value: String(p.id) }))];

  const createMutation = useMutation({
    mutationFn: (body: Partial<Document>) => api.post("/documents", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents"] }); setShowForm(false); setForm(EMPTY); },
    onError: (e: any) => Alert.alert("Hata", e?.message ?? "Oluşturulamadı."),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Document> }) => api.patch(`/documents/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents"] }); setShowForm(false); setEditing(null); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/documents/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const filtered = (data ?? []).filter((d) => `${d.name} ${d.category ?? ""} ${d.description ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, projectId: activeProjectId || undefined }); setShowForm(true); };
  const openEdit = (d: Document) => { setEditing(d); setForm({ ...d }); setShowForm(true); };
  const confirmDelete = (d: Document) => {
    Alert.alert("Sil", `"${d.name}" silinsin mi?`, [
      { text: "İptal", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => deleteMutation.mutate(String(d.id)) },
    ]);
  };
  const handleSave = () => {
    if (!form.name) { Alert.alert("Hata", "Belge adı gereklidir."); return; }
    if (!form.projectId) { Alert.alert("Hata", "Proje seçilmelidir."); return; }
    if (!form.fileUrl) { Alert.alert("Hata", "Dosya URL gereklidir."); return; }
    const body: any = { ...form, fileType: form.fileType || null, description: form.description || null };
    if (editing) updateMutation.mutate({ id: String(editing.id), body });
    else createMutation.mutate(body);
  };

  const pickAndUpload = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled) return;
      const file = picked.assets[0];
      setUploading(true);
      const uploaded = await api.upload<{
        fileUrl: string;
        fileName: string;
        fileType: string;
        fileSize: number;
      }>("/upload", {
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType,
        file: file.file,
      });
      setForm((current) => ({
        ...current,
        name: current.name || uploaded.fileName,
        fileUrl: uploaded.fileUrl,
        fileType: uploaded.fileType,
        fileSize: uploaded.fileSize,
      }));
    } catch (error: any) {
      Alert.alert("Yükleme Hatası", error?.message ?? "Dosya yüklenemedi.");
    } finally {
      setUploading(false);
    }
  };

  const openDocument = async (item: Document) => {
    const downloadUrl = resolveApiUrl(`/api/documents/${item.id}/download`);
    try {
      if (Platform.OS === "web") {
        await Linking.openURL(downloadUrl);
        return;
      }
      const storedName = item.fileUrl?.split("?")[0].split("/").pop() || `document-${item.id}`;
      const localUri = `${FileSystem.cacheDirectory}${storedName}`;
      const result = await FileSystem.downloadAsync(downloadUrl, localUri, {
        headers: getSessionHeaders(),
      });
      if (result.status === 401) {
        await clearSession();
        triggerSessionExpired();
        throw new Error("Oturumunuz sona erdi. Lütfen tekrar giriş yapın.");
      }
      if (result.status < 200 || result.status >= 300) {
        throw new Error(`Dosya indirilemedi (HTTP ${result.status}).`);
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, {
          mimeType: item.fileType || undefined,
          dialogTitle: item.name,
        });
      } else {
        await Linking.openURL(result.uri);
      }
    } catch (error: any) {
      Alert.alert("Dosya Hatası", error?.message ?? "Dosya açılamadı.");
    }
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput style={[styles.searchInput, { color: colors.foreground }]} value={search} onChangeText={setSearch} placeholder="Doküman ara..." placeholderTextColor={colors.mutedForeground} />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="folder" title="Doküman bulunamadı" subtitle="Yeni bir doküman ekleyin." />}
        renderItem={({ item }) => {
          const iconName = CATEGORY_ICON[item.category ?? "Diğer"] ?? "file";
          const iconColor = CATEGORY_COLOR[item.category ?? "Diğer"] ?? colors.primary;
          return (
            <Card>
              <View style={styles.row}>
                <View style={[styles.iconBox, { backgroundColor: iconColor + "18" }]}>
                  <Feather name={iconName as any} size={22} color={iconColor} />
                </View>
                <View style={styles.info}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={2}>{item.name}</Text>
                  {item.category && (
                    <View style={[styles.catBadge, { backgroundColor: iconColor + "18" }]}>
                      <Text style={[styles.catText, { color: iconColor }]}>{item.category}</Text>
                    </View>
                  )}
                  {item.description && <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={1}>{item.description}</Text>}
                  {(projects?.find(p => p.id === item.projectId)?.name ?? item.projectName) && <Text style={[styles.project, { color: colors.mutedForeground }]}>{projects?.find(p => p.id === item.projectId)?.name ?? item.projectName}</Text>}
                </View>
                <View style={styles.actions}>
                  {item.fileUrl && (
                    <TouchableOpacity onPress={() => openDocument(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="external-link" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => openEdit(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="edit-2" size={16} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="trash-2" size={16} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          );
        }}
      />
      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={openCreate}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
      <FormSheet visible={showForm} title={editing ? "Dokümanı Düzenle" : "Yeni Doküman"} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} saving={createMutation.isPending || updateMutation.isPending || uploading}>
        <FieldInput label="Belge Adı" value={form.name ?? ""} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Belge adı" required />
        <FieldSelect label="Proje" value={form.projectId ? String(form.projectId) : ""} options={projectOptions} onSelect={(v) => setForm({ ...form, projectId: v || undefined })} required />
        <FieldSelect label="Kategori" value={form.category ?? "Diğer"} options={CATEGORY_OPTS} onSelect={(v) => setForm({ ...form, category: v })} required />
        <TouchableOpacity
          style={[styles.uploadButton, { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
          onPress={pickAndUpload}
          disabled={uploading}
        >
          <Feather name={form.fileUrl ? "check-circle" : "upload"} size={18} color={colors.primary} />
          <Text style={[styles.uploadText, { color: colors.primary }]}>
            {uploading ? "Yükleniyor..." : form.fileUrl ? "Dosya yüklendi · Değiştir" : "Cihazdan dosya seç"}
          </Text>
        </TouchableOpacity>
        {form.fileUrl ? <Text style={[styles.fileName, { color: colors.mutedForeground }]}>{form.fileUrl.split("/").pop()}</Text> : null}
        <FieldInput label="Dosya Türü" value={form.fileType ?? ""} onChangeText={(v) => setForm({ ...form, fileType: v })} placeholder="pdf, jpg, doc..." />
        <FieldInput label="Açıklama" value={form.description ?? ""} onChangeText={(v) => setForm({ ...form, description: v })} multiline placeholder="Belge açıklaması..." />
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
  iconBox: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  info: { flex: 1, gap: 4 },
  name: { fontSize: 15, fontWeight: "600" },
  catBadge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  catText: { fontSize: 11, fontWeight: "600" },
  desc: { fontSize: 12 },
  project: { fontSize: 12 },
  actions: { gap: 12 },
  uploadButton: { minHeight: 48, borderWidth: 1, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14 },
  uploadText: { fontSize: 14, fontWeight: "600" },
  fileName: { fontSize: 12, marginTop: -10 },
  fab: { position: "absolute", right: 20, bottom: 32, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
});

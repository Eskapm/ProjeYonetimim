import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  FlatList,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

// Türkiye şehirleri + yaygın ülkeler
const COUNTRIES = [
  { code: "TR", name: "Türkiye", cities: ["Adana","Adıyaman","Afyonkarahisar","Ağrı","Aksaray","Amasya","Ankara","Antalya","Ardahan","Artvin","Aydın","Balıkesir","Bartın","Batman","Bayburt","Bilecik","Bingöl","Bitlis","Bolu","Burdur","Bursa","Çanakkale","Çankırı","Çorum","Denizli","Diyarbakır","Düzce","Edirne","Elazığ","Erzincan","Erzurum","Eskişehir","Gaziantep","Giresun","Gümüşhane","Hakkari","Hatay","Iğdır","Isparta","İstanbul","İzmir","Kahramanmaraş","Karabük","Karaman","Kars","Kastamonu","Kayseri","Kırıkkale","Kırklareli","Kırşehir","Kilis","Kocaeli","Konya","Kütahya","Malatya","Manisa","Mardin","Mersin","Muğla","Muş","Nevşehir","Niğde","Ordu","Osmaniye","Rize","Sakarya","Samsun","Siirt","Sinop","Sivas","Şanlıurfa","Şırnak","Tekirdağ","Tokat","Trabzon","Tunceli","Uşak","Van","Yalova","Yozgat","Zonguldak"] },
  { code: "DE", name: "Almanya", cities: ["Berlin","Hamburg","Münih","Köln","Frankfurt","Stuttgart","Düsseldorf","Dortmund","Essen","Leipzig"] },
  { code: "NL", name: "Hollanda", cities: ["Amsterdam","Rotterdam","Lahey","Utrecht","Eindhoven"] },
  { code: "FR", name: "Fransa", cities: ["Paris","Marsilya","Lyon","Toulouse","Nice"] },
  { code: "GB", name: "İngiltere", cities: ["Londra","Manchester","Birmingham","Liverpool","Bristol"] },
  { code: "US", name: "Amerika", cities: ["New York","Los Angeles","Chicago","Houston","Phoenix"] },
  { code: "AE", name: "BAE", cities: ["Dubai","Abu Dabi","Şarjah","Ajman"] },
  { code: "SA", name: "Suudi Arabistan", cities: ["Riyad","Cidde","Mekke","Medine"] },
];

type Screen = "login" | "register";

interface UsernameStatus {
  available: boolean | null;
  checking: boolean;
  message: string;
}

// ---------------------------------------------------------------------------
// InputField and SelectField are top-level components (NOT nested inside
// LoginScreen). Defining them inside a component creates a new function
// reference on every render, which makes React unmount+remount the TextInput,
// dismissing the keyboard after every character typed.
// ---------------------------------------------------------------------------

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  rightIcon?: string;
  onRightIconPress?: () => void;
  required?: boolean;
  hint?: string;
  hintColor?: string;
  hintIcon?: string;
}

const InputField = React.memo(function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  rightIcon,
  onRightIconPress,
  required,
  hint,
  hintColor,
  hintIcon,
}: InputFieldProps) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>
        {label}
        {required && <Text style={{ color: colors.destructive }}> *</Text>}
      </Text>
      <View style={[styles.inputWrapper, { backgroundColor: colors.background, borderColor: colors.border, borderRadius: colors.radius - 2 }]}>
        <TextInput
          style={[styles.input, { color: colors.foreground }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType ?? "default"}
          autoCapitalize={autoCapitalize ?? "sentences"}
          autoCorrect={false}
        />
        {rightIcon && (
          <TouchableOpacity onPress={onRightIconPress} style={styles.inputRight}>
            <Feather name={rightIcon as any} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>
      {hint && (
        <View style={styles.hintRow}>
          {hintIcon && <Feather name={hintIcon as any} size={12} color={hintColor ?? colors.mutedForeground} />}
          <Text style={[styles.hint, { color: hintColor ?? colors.mutedForeground }]}>{hint}</Text>
        </View>
      )}
    </View>
  );
});

interface SelectFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  required?: boolean;
}

const SelectField = React.memo(function SelectField({
  label,
  value,
  placeholder,
  onPress,
  required,
}: SelectFieldProps) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>
        {label}
        {required && <Text style={{ color: colors.destructive }}> *</Text>}
      </Text>
      <TouchableOpacity
        style={[styles.selectTrigger, { backgroundColor: colors.background, borderColor: colors.border, borderRadius: colors.radius - 2 }]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={[styles.selectText, { color: value ? colors.foreground : colors.mutedForeground }]}>
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>
    </View>
  );
});

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { login, sessionExpired } = useAuth();

  const [screen, setScreen] = useState<Screen>("login");

  // Login state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [regUsername, setRegUsername] = useState("");
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regCompanyName, setRegCompanyName] = useState("");
  const [regCountry, setRegCountry] = useState("");
  const [regCity, setRegCity] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>({ available: null, checking: false, message: "" });
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Country/City picker
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);

  const selectedCountryData = COUNTRIES.find((c) => c.name === regCountry);
  const cities = selectedCountryData?.cities ?? [];

  useEffect(() => {
    if (regUsername.length < 3) {
      setUsernameStatus({ available: null, checking: false, message: "" });
      return;
    }
    if (usernameTimer.current) clearTimeout(usernameTimer.current);
    setUsernameStatus({ available: null, checking: true, message: "" });
    usernameTimer.current = setTimeout(async () => {
      try {
        const res = await api.get<{ available: boolean; message: string }>(`/check-username/${regUsername}`);
        setUsernameStatus({ available: res.available, checking: false, message: res.message });
      } catch {
        setUsernameStatus({ available: null, checking: false, message: "" });
      }
    }, 600);
    return () => { if (usernameTimer.current) clearTimeout(usernameTimer.current); };
  }, [regUsername]);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert("Hata", "Kullanıcı adı ve şifre gereklidir.");
      return;
    }
    setLoginLoading(true);
    try {
      await login(username.trim(), password);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Giriş Başarısız", err?.message ?? "Hatalı kullanıcı adı veya şifre.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!regUsername.trim() || !regFullName.trim() || !regEmail.trim() || !regPassword) {
      Alert.alert("Hata", "Kullanıcı adı, ad soyad, e-posta ve şifre zorunludur.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      Alert.alert("Hata", "Şifreler eşleşmiyor.");
      return;
    }
    if (regPassword.length < 6) {
      Alert.alert("Hata", "Şifre en az 6 karakter olmalıdır.");
      return;
    }
    if (usernameStatus.available === false) {
      Alert.alert("Hata", "Bu kullanıcı adı zaten kullanılıyor.");
      return;
    }
    setRegLoading(true);
    try {
      await api.post("/register", {
        username: regUsername.trim(),
        password: regPassword,
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim() || undefined,
        companyName: regCompanyName.trim() || undefined,
        country: regCountry || undefined,
        city: regCity || undefined,
      });
      await login(regUsername.trim(), regPassword);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Kayıt Başarısız", err?.message ?? "Kayıt sırasında bir hata oluştu.");
    } finally {
      setRegLoading(false);
    }
  };

  const getUsernameHint = () => {
    if (usernameStatus.checking) return { hint: "Kontrol ediliyor...", hintColor: colors.mutedForeground, hintIcon: "loader" };
    if (usernameStatus.available === true) return { hint: usernameStatus.message || "Kullanıcı adı uygun", hintColor: colors.success, hintIcon: "check-circle" };
    if (usernameStatus.available === false) return { hint: usernameStatus.message || "Kullanıcı adı kullanımda", hintColor: colors.destructive, hintIcon: "x-circle" };
    return {};
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={styles.logoArea}>
          <Image
            source={require("@/assets/images/logo.png")}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            İnşaat Proje Yönetim Sistemi
          </Text>
        </View>

        {/* Session expired banner */}
        {sessionExpired ? (
          <View style={[styles.sessionBanner, { backgroundColor: "#fff3cd", borderColor: "#ffc107" }]}>
            <Feather name="alert-triangle" size={16} color="#856404" />
            <Text style={styles.sessionBannerText}>
              Oturumunuz sona erdi. Lütfen tekrar giriş yapın.
            </Text>
          </View>
        ) : null}

        {/* Tab Switcher */}
        <View style={[styles.tabBar, { backgroundColor: colors.muted, borderRadius: colors.radius }]}>
          {(["login", "register"] as Screen[]).map((s) => (
            <TouchableOpacity
              key={s}
              style={[
                styles.tabItem,
                { backgroundColor: screen === s ? colors.card : "transparent", borderRadius: colors.radius - 4 },
              ]}
              onPress={() => setScreen(s)}
            >
              <Text style={[styles.tabText, { color: screen === s ? colors.foreground : colors.mutedForeground, fontWeight: screen === s ? "600" : "400" }]}>
                {s === "login" ? "Giriş Yap" : "Kayıt Ol"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* LOGIN FORM */}
        {screen === "login" ? (
          <View style={[styles.form, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
            <InputField
              label="Kullanıcı Adı"
              value={username}
              onChangeText={setUsername}
              placeholder="Kullanıcı adınızı girin"
              autoCapitalize="none"
              required
            />
            <InputField
              label="Şifre"
              value={password}
              onChangeText={setPassword}
              placeholder="Şifrenizi girin"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              rightIcon={showPassword ? "eye-off" : "eye"}
              onRightIconPress={() => setShowPassword((v) => !v)}
              required
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary, borderRadius: colors.radius - 2, opacity: loginLoading ? 0.7 : 1 }]}
              onPress={handleLogin}
              disabled={loginLoading}
              activeOpacity={0.8}
            >
              {loginLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>Giriş Yap</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setScreen("register")} style={styles.switchLink}>
              <Text style={[styles.switchLinkText, { color: colors.mutedForeground }]}>
                Hesabınız yok mu?{" "}
                <Text style={{ color: colors.primary, fontWeight: "600" }}>Kayıt Olun</Text>
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* REGISTER FORM */
          <View style={[styles.form, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
            <Text style={[styles.formTitle, { color: colors.foreground }]}>Yeni Hesap Oluşturun</Text>

            {(() => {
              const uh = getUsernameHint();
              return (
                <InputField
                  label="Kullanıcı Adı"
                  value={regUsername}
                  onChangeText={setRegUsername}
                  placeholder="Kullanıcı adı seçin"
                  autoCapitalize="none"
                  required
                  hint={uh.hint}
                  hintColor={uh.hintColor}
                  hintIcon={uh.hintIcon}
                />
              );
            })()}

            <InputField
              label="Ad Soyad"
              value={regFullName}
              onChangeText={setRegFullName}
              placeholder="Adınız ve soyadınız"
              required
            />
            <InputField
              label="E-posta"
              value={regEmail}
              onChangeText={setRegEmail}
              placeholder="ornek@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              required
            />
            <InputField
              label="Telefon"
              value={regPhone}
              onChangeText={setRegPhone}
              placeholder="+90 5XX XXX XX XX"
              keyboardType="phone-pad"
            />
            <InputField
              label="Şifre"
              value={regPassword}
              onChangeText={setRegPassword}
              placeholder="En az 6 karakter"
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
              rightIcon={showRegPassword ? "eye-off" : "eye"}
              onRightIconPress={() => setShowRegPassword((v) => !v)}
              required
            />
            <InputField
              label="Şifre Tekrar"
              value={regConfirmPassword}
              onChangeText={setRegConfirmPassword}
              placeholder="Şifrenizi tekrar girin"
              secureTextEntry={!showRegConfirm}
              autoCapitalize="none"
              rightIcon={showRegConfirm ? "eye-off" : "eye"}
              onRightIconPress={() => setShowRegConfirm((v) => !v)}
              required
              hint={regConfirmPassword.length > 0 ? (regPassword === regConfirmPassword ? "Şifreler eşleşiyor" : "Şifreler eşleşmiyor") : undefined}
              hintColor={regPassword === regConfirmPassword ? colors.success : colors.destructive}
              hintIcon={regPassword === regConfirmPassword ? "check-circle" : "x-circle"}
            />

            <View style={[styles.divider, { borderTopColor: colors.border }]} />
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Şirket Bilgileri (İsteğe Bağlı)</Text>

            <InputField
              label="Şirket Adı"
              value={regCompanyName}
              onChangeText={setRegCompanyName}
              placeholder="Şirket / Firma adı"
            />

            <SelectField
              label="Ülke"
              value={regCountry}
              placeholder="Ülke seçin"
              onPress={() => setCountryPickerOpen(true)}
            />
            <SelectField
              label="Şehir"
              value={regCity}
              placeholder={regCountry ? "Şehir seçin" : "Önce ülke seçin"}
              onPress={() => { if (regCountry) setCityPickerOpen(true); }}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary, borderRadius: colors.radius - 2, opacity: regLoading ? 0.7 : 1 }]}
              onPress={handleRegister}
              disabled={regLoading}
              activeOpacity={0.8}
            >
              {regLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>Kayıt Ol</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setScreen("login")} style={styles.switchLink}>
              <Text style={[styles.switchLinkText, { color: colors.mutedForeground }]}>
                Zaten hesabınız var mı?{" "}
                <Text style={{ color: colors.primary, fontWeight: "600" }}>Giriş Yapın</Text>
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          Eska Yapı Mühendislik İnşaat Ltd. Şti.
        </Text>
      </ScrollView>

      {/* Country Picker */}
      <Modal visible={countryPickerOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCountryPickerOpen(false)}>
        <ListPickerModal
          title="Ülke Seçin"
          items={COUNTRIES.map((c) => ({ label: c.name, value: c.name }))}
          selected={regCountry}
          onSelect={(v) => { setRegCountry(v); setRegCity(""); setCountryPickerOpen(false); }}
          onClose={() => setCountryPickerOpen(false)}
        />
      </Modal>

      {/* City Picker */}
      <Modal visible={cityPickerOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCityPickerOpen(false)}>
        <ListPickerModal
          title="Şehir Seçin"
          items={cities.map((c) => ({ label: c, value: c }))}
          selected={regCity}
          onSelect={(v) => { setRegCity(v); setCityPickerOpen(false); }}
          onClose={() => setCityPickerOpen(false)}
        />
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ListPickerModal({
  title,
  items,
  selected,
  onSelect,
  onClose,
}: {
  title: string;
  items: { label: string; value: string }[];
  selected: string;
  onSelect: (v: string) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[pickerStyles.root, { backgroundColor: colors.background }]}>
      <View style={[pickerStyles.header, { paddingTop: insets.top + 16, borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <Text style={[pickerStyles.title, { color: colors.foreground }]}>{title}</Text>
        <TouchableOpacity onPress={onClose}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.value}
        contentContainerStyle={pickerStyles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[pickerStyles.item, { borderBottomColor: colors.border, backgroundColor: selected === item.value ? colors.primary + "10" : "transparent" }]}
            onPress={() => onSelect(item.value)}
          >
            <Text style={[pickerStyles.itemText, { color: selected === item.value ? colors.primary : colors.foreground, fontWeight: selected === item.value ? "600" : "400" }]}>
              {item.label}
            </Text>
            {selected === item.value && <Feather name="check" size={16} color={colors.primary} />}
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 24, gap: 20 },
  logoArea: { alignItems: "center", gap: 8 },
  logo: { width: 160, height: 160 },
  appName: { fontSize: 26, fontWeight: "700" },
  subtitle: { fontSize: 13 },
  tabBar: { flexDirection: "row", padding: 4, gap: 4 },
  tabItem: { flex: 1, paddingVertical: 10, alignItems: "center" },
  tabText: { fontSize: 14 },
  form: { padding: 22, borderWidth: 1, gap: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3 },
  formTitle: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  field: { gap: 5 },
  label: { fontSize: 13, fontWeight: "500" },
  inputWrapper: { flexDirection: "row", alignItems: "center", borderWidth: 1 },
  input: { flex: 1, height: 46, paddingHorizontal: 14, fontSize: 15 },
  inputRight: { paddingHorizontal: 14, height: 46, justifyContent: "center" },
  hintRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  hint: { fontSize: 11 },
  selectTrigger: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 46, paddingHorizontal: 14, borderWidth: 1 },
  selectText: { fontSize: 15, flex: 1 },
  divider: { borderTopWidth: 1, marginVertical: 2 },
  sectionLabel: { fontSize: 12, fontWeight: "500", textTransform: "uppercase", letterSpacing: 0.5 },
  submitBtn: { height: 50, alignItems: "center", justifyContent: "center", marginTop: 4 },
  submitBtnText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  switchLink: { alignItems: "center" },
  switchLinkText: { fontSize: 13, textAlign: "center" },
  footer: { textAlign: "center", fontSize: 11 },
  sessionBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  sessionBannerText: {
    fontSize: 13,
    color: "#856404",
    flex: 1,
    lineHeight: 18,
  },
});

const pickerStyles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 17, fontWeight: "700" },
  list: { paddingVertical: 8 },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  itemText: { fontSize: 15 },
});

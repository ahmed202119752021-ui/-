import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Image,
  StyleSheet, Platform, ActivityIndicator, I18nManager,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

// تفعيل الكتابة والتصفح من اليمين إلى اليسار (يدعم العربية)
I18nManager.forceRTL(true);

/* ===================== الألوان ===================== */
const COLORS = {
  primary: "#0E7C6B",
  primaryDark: "#095B4E",
  accent: "#C9A24B",
  bg: "#F6F5F2",
  card: "#FFFFFF",
  text: "#1C2B27",
  textMuted: "#6B7A76",
  danger: "#B3492F",
};

const SECRET_CODE = "1234";
const TAP_COUNT_NEEDED = 5;
const TAP_WINDOW_MS = 2500;

const seedMedicines = [
  { id: "m1", name: "أباكافير", altNames: "Ziagen, Kivexa, Trizivir", info: "دواء مضاد للفيروسات القهقرية يُستخدم في علاج فيروس نقص المناعة البشرية (HIV).", image: null },
  { id: "m2", name: "أباتاسبت", altNames: "Orencia", info: "دواء مثبط للمناعة يُستخدم في علاج التهاب المفاصل الروماتويدي.", image: null },
  { id: "m3", name: "أباراتيرون أسيتات", altNames: "Zytiga", info: "يُستخدم في علاج سرطان البروستاتا المتقدم.", image: null },
  { id: "m4", name: "أكاربوز", altNames: "Precose", info: "دواء لعلاج داء السكري من النوع الثاني.", image: null },
  { id: "m5", name: "باراسيتامول", altNames: "Panadol, Paramol, Abimol, Cetamol", info: "مسكن للألم وخافض للحرارة.", image: null },
];

const seedTests = [
  { id: "t1", name: "تحليل صورة الدم الكاملة CBC", image: null },
  { id: "t2", name: "تحليل وظائف الكبد", image: null },
  { id: "t3", name: "تحليل وظائف الكلى", image: null },
  { id: "t4", name: "تحليل السكر التراكمي HbA1c", image: null },
  { id: "t5", name: "تحليل هرمونات الغدة الدرقية", image: null },
];

/* ===================== تخزين محلي ===================== */
async function loadState() {
  try {
    const raw = await AsyncStorage.getItem("sydalia-data");
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}
async function saveState(data) {
  try {
    await AsyncStorage.setItem("sydalia-data", JSON.stringify(data));
  } catch (e) {}
}

async function pickImage() {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.6,
    base64: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return `data:image/jpeg;base64,${asset.base64}`;
}

/* ===================== شاشة تحميل ===================== */
function LoadingScreen() {
  return (
    <View style={[styles.center, { flex: 1, backgroundColor: COLORS.primary }]}>
      <View style={styles.loadingIcon}>
        <Ionicons name="medkit" size={28} color="#fff" />
      </View>
      <Text style={{ color: "#fff", marginTop: 14 }}>جاري تحميل صيدليتي...</Text>
    </View>
  );
}

/* ===================== شاشة القفل السري ===================== */
function SecretGate({ onSuccess, onCancel }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);

  const submit = () => {
    if (code === SECRET_CODE) {
      onSuccess();
    } else {
      setError(true);
      setCode("");
      setTimeout(() => setError(false), 900);
    }
  };

  return (
    <View style={styles.gateOverlay}>
      <View style={styles.gateBox}>
        <View style={styles.gateIconWrap}>
          <Ionicons name="lock-closed" size={22} color={COLORS.primary} />
        </View>
        <Text style={styles.gateTitle}>الدخول المخفي</Text>
        <Text style={styles.gateSubtitle}>أدخل الرمز السري للمتابعة</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          secureTextEntry
          keyboardType="number-pad"
          autoFocus
          maxLength={8}
          placeholder="••••"
          style={[styles.gateInput, error && { borderColor: COLORS.danger }]}
        />
        {error && <Text style={{ color: COLORS.danger, marginBottom: 10 }}>رمز غير صحيح</Text>}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity onPress={onCancel} style={[styles.gateBtn, { backgroundColor: "#EFEDE7" }]}>
            <Text style={{ color: COLORS.textMuted, fontWeight: "600" }}>إلغاء</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={submit} style={[styles.gateBtn, { backgroundColor: COLORS.primary }]}>
            <Text style={{ color: "#fff", fontWeight: "600" }}>دخول</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/* ===================== الصفحة الرئيسية ===================== */
function HomePage({ onOpenMeds, onOpenTests, onSecretTap }) {
  const tapTimes = useRef([]);

  const handleHiddenTap = () => {
    const now = Date.now();
    tapTimes.current = [...tapTimes.current, now].filter((t) => now - t < TAP_WINDOW_MS);
    if (tapTimes.current.length >= TAP_COUNT_NEEDED) {
      tapTimes.current = [];
      onSecretTap();
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.headerIcon}>
            <Ionicons name="medkit" size={22} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>صيدليتي</Text>
            <Text style={styles.headerSubtitle}>دليلك الطبي في جيبك</Text>
          </View>
        </View>
      </View>

      <View style={styles.gridRow}>
        <TouchableOpacity style={styles.gridCard} onPress={onOpenMeds}>
          <View style={[styles.gridIconWrap, { backgroundColor: `${COLORS.primary}15` }]}>
            <Ionicons name="medical" size={24} color={COLORS.primary} />
          </View>
          <Text style={styles.gridLabel}>أدوية</Text>
          <Text style={styles.gridSub}>كل الأدوية</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.gridCard} onPress={onOpenTests}>
          <View style={[styles.gridIconWrap, { backgroundColor: `${COLORS.accent}1F` }]}>
            <Ionicons name="flask" size={24} color={COLORS.accent} />
          </View>
          <Text style={styles.gridLabel}>تحاليل</Text>
          <Text style={styles.gridSub}>كل التحاليل</Text>
        </TouchableOpacity>
      </View>

      {/* منطقة النقر المخفية */}
      <TouchableOpacity activeOpacity={1} onPress={handleHiddenTap} style={{ height: 250, width: "100%" }} />
    </ScrollView>
  );
}

/* ===================== قائمة عامة ===================== */
function ListPage({ title, items, onBack, onSelect, favorites, onToggleFav, searchPlaceholder }) {
  const [query, setQuery] = useState("");
  const filtered = items.filter(
    (it) => it.name.includes(query) || (it.altNames && it.altNames.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{title}</Text>
      </View>

      <View style={{ padding: 16, paddingBottom: 4 }}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            style={styles.searchInput}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        {filtered.length === 0 && (
          <Text style={{ textAlign: "center", color: COLORS.textMuted, marginTop: 30 }}>لا توجد نتائج مطابقة</Text>
        )}
        {filtered.map((item) => (
          <TouchableOpacity key={item.id} style={styles.listItem} onPress={() => onSelect(item)}>
            {onToggleFav && (
              <TouchableOpacity onPress={() => onToggleFav(item.id)} style={{ padding: 4 }}>
                <Ionicons
                  name={favorites.includes(item.id) ? "heart" : "heart-outline"}
                  size={20}
                  color={favorites.includes(item.id) ? COLORS.danger : COLORS.textMuted}
                />
              </TouchableOpacity>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.listItemName}>{item.name}</Text>
              {item.altNames ? <Text style={styles.listItemAlt} numberOfLines={1}>{item.altNames}</Text> : null}
            </View>
            {item.image && <Image source={{ uri: item.image }} style={styles.listItemImg} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

/* ===================== تفاصيل الدواء ===================== */
function MedicineDetail({ med, onBack }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{med.name}</Text>
      </View>
      <View style={{ padding: 18 }}>
        <View style={styles.detailCard}>
          {med.image ? (
            <Image source={{ uri: med.image }} style={styles.detailImg} />
          ) : (
            <View style={[styles.detailImg, styles.center, { backgroundColor: `${COLORS.primary}12` }]}>
              <Ionicons name="medical" size={40} color={COLORS.primary} />
            </View>
          )}
          <View style={{ padding: 18 }}>
            <Text style={styles.detailName}>{med.name}</Text>
            {med.altNames ? <Text style={styles.detailAlt}>{med.altNames}</Text> : null}
            <Text style={styles.detailInfo}>{med.info || "لا توجد معلومات مضافة بعد لهذا الدواء."}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

/* ===================== تفاصيل التحليل ===================== */
function TestDetail({ test, onBack }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{test.name}</Text>
      </View>
      <View style={{ padding: 18 }}>
        <View style={[styles.detailCard, styles.center, { minHeight: 260 }]}>
          {test.image ? (
            <Image source={{ uri: test.image }} style={{ width: "100%", height: 300 }} resizeMode="contain" />
          ) : (
            <View style={{ padding: 40, alignItems: "center" }}>
              <Ionicons name="flask" size={40} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: 10 }}>لا توجد صورة مضافة لهذا التحليل بعد</Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

/* ===================== لوحة التحكم السرية ===================== */
function AdminPanel({ medicines, tests, setMedicines, setTests, onExit }) {
  const [tab, setTab] = useState("meds");
  const [editingId, setEditingId] = useState(null);

  const list = tab === "meds" ? medicines : tests;
  const setList = tab === "meds" ? setMedicines : setTests;

  const addNew = () => {
    const id = (tab === "meds" ? "m" : "t") + Date.now();
    const newItem = tab === "meds"
      ? { id, name: "دواء جديد", altNames: "", info: "", image: null }
      : { id, name: "تحليل جديد", image: null };
    setList([newItem, ...list]);
    setEditingId(id);
  };

  const updateItem = (id, patch) => {
    setList(list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const deleteItem = (id) => {
    setList(list.filter((it) => it.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handlePickImage = async (id) => {
    const uri = await pickImage();
    if (uri) updateItem(id, { image: uri });
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0E1614" }}>
      <View style={styles.adminHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={styles.adminHeaderIcon}>
            <Ionicons name="lock-closed" size={16} color={COLORS.accent} />
          </View>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15.5 }}>لوحة التحكم</Text>
        </View>
        <TouchableOpacity onPress={onExit} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="log-out" size={16} color="#E7A99A" />
          <Text style={{ color: "#E7A99A" }}>خروج</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: "row", padding: 16, paddingBottom: 0, gap: 8 }}>
        {[{ key: "meds", label: "الأدوية", icon: "medical" }, { key: "tests", label: "التحاليل", icon: "flask" }].map((t) => (
          <TouchableOpacity
            key={t.key}
            onPress={() => { setTab(t.key); setEditingId(null); }}
            style={[styles.adminTab, { backgroundColor: tab === t.key ? COLORS.primary : "#182B26" }]}
          >
            <Ionicons name={t.icon} size={15} color={tab === t.key ? "#fff" : "#7FA79C"} />
            <Text style={{ color: tab === t.key ? "#fff" : "#7FA79C", fontWeight: "600", marginRight: 6 }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <TouchableOpacity onPress={addNew} style={styles.addBtn}>
          <Ionicons name="add" size={16} color={COLORS.accent} />
          <Text style={{ color: COLORS.accent, fontWeight: "600", marginRight: 6 }}>
            إضافة {tab === "meds" ? "دواء" : "تحليل"} جديد
          </Text>
        </TouchableOpacity>

        {list.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <View key={item.id} style={[styles.adminItem, isEditing && { borderColor: COLORS.primary }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <TouchableOpacity onPress={() => handlePickImage(item.id)} style={styles.adminThumb}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={{ width: "100%", height: "100%", borderRadius: 10 }} />
                  ) : (
                    <Ionicons name="image" size={17} color="#5C8579" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={{ flex: 1 }} onPress={() => setEditingId(isEditing ? null : item.id)}>
                  <Text style={{ color: "#fff", fontWeight: "600" }} numberOfLines={1}>{item.name}</Text>
                  {item.altNames !== undefined && (
                    <Text style={{ color: "#6F9086", fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
                      {item.altNames || "بدون أسماء بديلة"}
                    </Text>
                  )}
                </TouchableOpacity>

                {item.image && (
                  <TouchableOpacity onPress={() => updateItem(item.id, { image: null })} style={{ padding: 6 }}>
                    <Ionicons name="close" size={16} color="#8FA79E" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => deleteItem(item.id)} style={{ padding: 6 }}>
                  <Ionicons name="trash" size={16} color="#C97463" />
                </TouchableOpacity>
              </View>

              {isEditing && (
                <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#1F3B34", gap: 10 }}>
                  <View>
                    <Text style={styles.adminLabel}>الاسم</Text>
                    <TextInput
                      value={item.name}
                      onChangeText={(v) => updateItem(item.id, { name: v })}
                      style={styles.adminInput}
                    />
                  </View>
                  {tab === "meds" && (
                    <>
                      <View>
                        <Text style={styles.adminLabel}>الأسماء التجارية البديلة</Text>
                        <TextInput
                          value={item.altNames || ""}
                          onChangeText={(v) => updateItem(item.id, { altNames: v })}
                          style={styles.adminInput}
                        />
                      </View>
                      <View>
                        <Text style={styles.adminLabel}>معلومات الدواء</Text>
                        <TextInput
                          value={item.info || ""}
                          onChangeText={(v) => updateItem(item.id, { info: v })}
                          multiline
                          numberOfLines={4}
                          style={[styles.adminInput, { height: 90, textAlignVertical: "top" }]}
                        />
                      </View>
                    </>
                  )}
                  <TouchableOpacity onPress={() => setEditingId(null)} style={styles.adminSaveBtn}>
                    <Ionicons name="checkmark" size={14} color="#fff" />
                    <Text style={{ color: "#fff", fontWeight: "600", marginRight: 6 }}>تم</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/* ===================== التطبيق الرئيسي ===================== */
export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [medicines, setMedicines] = useState(seedMedicines);
  const [tests, setTests] = useState(seedTests);
  const [favorites, setFavorites] = useState([]);
  const [screen, setScreen] = useState("home");
  const [selectedMed, setSelectedMed] = useState(null);
  const [selectedTest, setSelectedTest] = useState(null);
  const [showGate, setShowGate] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await loadState();
      if (saved) {
        if (saved.medicines) setMedicines(saved.medicines);
        if (saved.tests) setTests(saved.tests);
        if (saved.favorites) setFavorites(saved.favorites);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveState({ medicines, tests, favorites });
  }, [medicines, tests, favorites, loaded]);

  const toggleFav = useCallback((id) => {
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }, []);

  if (!loaded) return <LoadingScreen />;

  // إدارة التنقل المصلحة بين الشاشات
  if (screen === "home") {
    return (
      <>
        <HomePage 
          onOpenMeds={() => setScreen("meds")} 
          onOpenTests={() => setScreen("tests")} 
          onSecretTap={() => setShowGate(true)} 
        />
        {showGate && (
          <SecretGate 
            onCancel={() => setShowGate(false)} 
            onSuccess={() => { setShowGate(false); setScreen("admin"); }} 
          />
        )}
      </>
    );
  }
  if (screen === "meds") {
    return (
      <ListPage
        title="أدوية"
        items={medicines}
        favorites={favorites}
        onToggleFav={toggleFav}
        onBack={() => setScreen("home")}
        onSelect={(m) => { setSelectedMed(m); setScreen("medDetail"); }}
        searchPlaceholder="ابحث عن اسم الدواء أو اسم المرض"
      />
    );
  }
  if (screen === "tests") {
    return (
      <ListPage
        title="تحاليل"
        items={tests}
        favorites={[]}
        onToggleFav={null}
        onBack={() => setScreen("home")}
        onSelect={(t) => { setSelectedTest(t); setScreen("testDetail"); }}
        searchPlaceholder="ابحث عن اسم التحليل"
      />
    );
  }
  if (screen === "medDetail" && selectedMed) {
    return <MedicineDetail med={medicines.find((m) => m.id === selectedMed.id) || selectedMed} onBack={() => setScreen("meds")} />;
  }
  if (screen === "testDetail" && selectedTest) {
    return <TestDetail test={tests.find((t) => t.id === selectedTest.id) || selectedTest} onBack={() => setScreen("tests")} />;
  }
  if (screen === "admin") {
    return (
      <AdminPanel 
        medicines={medicines} 
        tests={tests} 
        setMedicines={setMedicines} 
        setTests={setTests} 
        onExit={() => setScreen("home")} 
      />
    );
  }

  return <LoadingScreen />;
}

/* ===================== الأنماط ===================== */
const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  loadingIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  header: { backgroundColor: COLORS.primary, padding: 20, paddingTop: Platform.OS === "ios" ? 60 : 40, paddingBottom: 40, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontWeight: "800", fontSize: 22 },
  headerSubtitle: { color: "rgba(255,255,255,0.75)", fontSize: 12.5 },
  gridRow: { flexDirection: "row", gap: 14, padding: 18, marginTop: -22 },
  gridCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: 18, padding: 24, alignItems: "center", gap: 10, elevation: 3 },
  gridIconWrap: { width: 54, height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  gridLabel: { fontWeight: "700", fontSize: 15.5, color: COLORS.text },
  gridSub: { fontSize: 11.5, color: COLORS.textMuted },
  subHeader: { backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", gap: 12, padding: 18, paddingTop: Platform.OS === "ios" ? 55 : 35, paddingBottom: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  backBtn: { backgroundColor: "rgba(255,255,255,0.18)", width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  subHeaderTitle: { color: "#fff", fontWeight: "800", fontSize: 18 },
  searchBox: { backgroundColor: COLORS.card, borderRadius: 14, flexDirection: "row", alignItems: "center", padding: 12, gap: 8, elevation: 2 },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  listItem: { backgroundColor: COLORS.card, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, elevation: 1 },
  listItemName: { fontWeight: "700", fontSize: 15, color: COLORS.text },
  listItemAlt: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  listItemImg: { width: 42, height: 42, borderRadius: 10 },
  detailCard: { backgroundColor: COLORS.card, borderRadius: 18, overflow: "hidden", elevation: 2 },
  detailImg: { width: "100%", height: 200 },
  detailName: { fontWeight: "800", fontSize: 18, color: COLORS.text, marginBottom: 4 },
  detailAlt: { fontSize: 12.5, color: COLORS.accent, marginBottom: 14, fontWeight: "600" },
  detailInfo: { fontSize: 14, lineHeight: 24, color: COLORS.text },
  gateOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(10,20,18,0.92)", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 200 },
  gateBox: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, width: "100%", maxWidth: 320, alignItems: "center" },
  gateIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: `${COLORS.primary}1A`, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  gateTitle: { fontWeight: "700", fontSize: 16, color: COLORS.text, marginBottom: 4 },
  gateSubtitle: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 18 },
  gateInput: { width: "100%", textAlign: "center", fontSize: 22, letterSpacing: 8, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: "#E2E0DA", marginBottom: 16, color: COLORS.text },
  gateBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: "center" },
  adminHeader: { backgroundColor: "#132420", padding: 20, paddingTop: Platform.OS === "ios" ? 55 : 35, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#1F3B34" },
  adminHeaderIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: `${COLORS.accent}22`, alignItems: "center", justifyContent: "center" },
  adminTab: { flex: 1, paddingVertical: 10, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  addBtn: { paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: `${COLORS.accent}66`, borderStyle: "dashed", flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  adminItem: { backgroundColor: "#152520", borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: "transparent", marginBottom: 10 },
  adminThumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: "#0E1B18", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#24443B" },
  adminLabel: { color: "#7FA79C", fontSize: 11, marginBottom: 4 },
  adminInput: { backgroundColor: "#0E1B18", borderWidth: 1, borderColor: "#24443B", borderRadius: 9, padding: 10, color: "#fff", fontSize: 13.5 },
  adminSaveBtn: { backgroundColor: COLORS.primary, borderRadius: 9, paddingVertical: 9, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
      <Text style={{ color: "#fff", marginTop: 14 }}>جاري تحميل صيدليتي...</Text>
    </View>
  );
}

/* ===================== شاشة القفل السري ===================== */
function SecretGate({ onSuccess, onCancel }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);

  const submit = () => {
    if (code === SECRET_CODE) {
      onSuccess();
    } else {
      setError(true);
      setCode("");
      setTimeout(() => setError(false), 900);
    }
  };

  return (
    <View style={styles.gateOverlay}>
      <View style={styles.gateBox}>
        <View style={styles.gateIconWrap}>
          <Ionicons name="lock-closed" size={22} color={COLORS.primary} />
        </View>
        <Text style={styles.gateTitle}>الدخول المخفي</Text>
        <Text style={styles.gateSubtitle}>أدخل الرمز السري للمتابعة</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          secureTextEntry
          keyboardType="number-pad"
          autoFocus
          maxLength={8}
          placeholder="••••"
          style={[styles.gateInput, error && { borderColor: COLORS.danger }]}
        />
        {error && <Text style={{ color: COLORS.danger, marginBottom: 10 }}>رمز غير صحيح</Text>}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity onPress={onCancel} style={[styles.gateBtn, { backgroundColor: "#EFEDE7" }]}>
            <Text style={{ color: COLORS.textMuted, fontWeight: "600" }}>إلغاء</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={submit} style={[styles.gateBtn, { backgroundColor: COLORS.primary }]}>
            <Text style={{ color: "#fff", fontWeight: "600" }}>دخول</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/* ===================== الصفحة الرئيسية ===================== */
function HomePage({ onOpenMeds, onOpenTests, onSecretTap }) {
  const tapTimes = useRef([]);

  const handleHiddenTap = () => {
    const now = Date.now();
    tapTimes.current = [...tapTimes.current, now].filter((t) => now - t < TAP_WINDOW_MS);
    if (tapTimes.current.length >= TAP_COUNT_NEEDED) {
      tapTimes.current = [];
      onSecretTap();
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={styles.headerIcon}>
            <Ionicons name="medkit" size={22} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>صيدليتي</Text>
            <Text style={styles.headerSubtitle}>دليلك الطبي في جيبك</Text>
          </View>
        </View>
      </View>

      <View style={styles.gridRow}>
        <TouchableOpacity style={styles.gridCard} onPress={onOpenMeds}>
          <View style={[styles.gridIconWrap, { backgroundColor: `${COLORS.primary}15` }]}>
            <Ionicons name="medical" size={24} color={COLORS.primary} />
          </View>
          <Text style={styles.gridLabel}>أدوية</Text>
          <Text style={styles.gridSub}>كل الأدوية</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.gridCard} onPress={onOpenTests}>
          <View style={[styles.gridIconWrap, { backgroundColor: `${COLORS.accent}1F` }]}>
            <Ionicons name="flask" size={24} color={COLORS.accent} />
          </View>
          <Text style={styles.gridLabel}>تحاليل</Text>
          <Text style={styles.gridSub}>كل التحاليل</Text>
        </TouchableOpacity>
      </View>

      {/* منطقة النقر المخفية */}
      <TouchableOpacity activeOpacity={1} onPress={handleHiddenTap} style={{ height: 250, width: "100%" }} />
    </ScrollView>
  );
}

/* ===================== قائمة عامة ===================== */
function ListPage({ title, items, onBack, onSelect, favorites, onToggleFav, searchPlaceholder }) {
  const [query, setQuery] = useState("");
  const filtered = items.filter(
    (it) => it.name.includes(query) || (it.altNames && it.altNames.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{title}</Text>
      </View>

      <View style={{ padding: 16, paddingBottom: 4 }}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            style={styles.searchInput}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        {filtered.length === 0 && (
          <Text style={{ textAlign: "center", color: COLORS.textMuted, marginTop: 30 }}>لا توجد نتائج مطابقة</Text>
        )}
        {filtered.map((item) => (
          <TouchableOpacity key={item.id} style={styles.listItem} onPress={() => onSelect(item)}>
            {onToggleFav && (
              <TouchableOpacity onPress={() => onToggleFav(item.id)} style={{ padding: 4 }}>
                <Ionicons
                  name={favorites.includes(item.id) ? "heart" : "heart-outline"}
                  size={20}
                  color={favorites.includes(item.id) ? COLORS.danger : COLORS.textMuted}
                />
              </TouchableOpacity>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.listItemName}>{item.name}</Text>
              {item.altNames ? <Text style={styles.listItemAlt} numberOfLines={1}>{item.altNames}</Text> : null}
            </View>
            {item.image && <Image source={{ uri: item.image }} style={styles.listItemImg} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

/* ===================== تفاصيل الدواء ===================== */
function MedicineDetail({ med, onBack }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{med.name}</Text>
      </View>
      <View style={{ padding: 18 }}>
        <View style={styles.detailCard}>
          {med.image ? (
            <Image source={{ uri: med.image }} style={styles.detailImg} />
          ) : (
            <View style={[styles.detailImg, styles.center, { backgroundColor: `${COLORS.primary}12` }]}>
              <Ionicons name="medical" size={40} color={COLORS.primary} />
            </View>
          )}
          <View style={{ padding: 18 }}>
            <Text style={styles.detailName}>{med.name}</Text>
            {med.altNames ? <Text style={styles.detailAlt}>{med.altNames}</Text> : null}
            <Text style={styles.detailInfo}>{med.info || "لا توجد معلومات مضافة بعد لهذا الدواء."}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

/* ===================== تفاصيل التحليل ===================== */
function TestDetail({ test, onBack }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{test.name}</Text>
      </View>
      <View style={{ padding: 18 }}>
        <View style={[styles.detailCard, styles.center, { minHeight: 260 }]}>
          {test.image ? (
            <Image source={{ uri: test.image }} style={{ width: "100%", height: 300 }} resizeMode="contain" />
          ) : (
            <View style={{ padding: 40, alignItems: "center" }}>
              <Ionicons name="flask" size={40} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: 10 }}>لا توجد صورة مضافة لهذا التحليل بعد</Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

/* ===================== لوحة التحكم السرية ===================== */
function AdminPanel({ medicines, tests, setMedicines, setTests, onExit }) {
  const [tab, setTab] = useState("meds");
  const [editingId, setEditingId] = useState(null);

  const list = tab === "meds" ? medicines : tests;
  const setList = tab === "meds" ? setMedicines : setTests;

  const addNew = () => {
    const id = (tab === "meds" ? "m" : "t") + Date.now();
    const newItem = tab === "meds"
      ? { id, name: "دواء جديد", altNames: "", info: "", image: null }
      : { id, name: "تحليل جديد", image: null };
    setList([newItem, ...list]);
    setEditingId(id);
  };

  const updateItem = (id, patch) => {
    setList(list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const deleteItem = (id) => {
    setList(list.filter((it) => it.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handlePickImage = async (id) => {
    const uri = await pickImage();
    if (uri) updateItem(id, { image: uri });
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0E1614" }}>
      <View style={styles.adminHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={styles.adminHeaderIcon}>
            <Ionicons name="lock-closed" size={16} color={COLORS.accent} />
          </View>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15.5 }}>لوحة التحكم</Text>
        </View>
        <TouchableOpacity onPress={onExit} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="log-out" size={16} color="#E7A99A" />
          <Text style={{ color: "#E7A99A" }}>خروج</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: "row", padding: 16, paddingBottom: 0, gap: 8 }}>
        {[{ key: "meds", label: "الأدوية", icon: "medical" }, { key: "tests", label: "التحاليل", icon: "flask" }].map((t) => (
          <TouchableOpacity
            key={t.key}
            onPress={() => { setTab(t.key); setEditingId(null); }}
            style={[styles.adminTab, { backgroundColor: tab === t.key ? COLORS.primary : "#182B26" }]}
          >
            <Ionicons name={t.icon} size={15} color={tab === t.key ? "#fff" : "#7FA79C"} />
            <Text style={{ color: tab === t.key ? "#fff" : "#7FA79C", fontWeight: "600", marginRight: 6 }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <TouchableOpacity onPress={addNew} style={styles.addBtn}>
          <Ionicons name="add" size={16} color={COLORS.accent} />
          <Text style={{ color: COLORS.accent, fontWeight: "600", marginRight: 6 }}>
            إضافة {tab === "meds" ? "دواء" : "تحليل"} جديد
          </Text>
        </TouchableOpacity>

        {list.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <View key={item.id} style={[styles.adminItem, isEditing && { borderColor: COLORS.primary }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <TouchableOpacity onPress={() => handlePickImage(item.id)} style={styles.adminThumb}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={{ width: "100%", height: "100%", borderRadius: 10 }} />
                  ) : (
                    <Ionicons name="image" size={17} color="#5C8579" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={{ flex: 1 }} onPress={() => setEditingId(isEditing ? null : item.id)}>
                  <Text style={{ color: "#fff", fontWeight: "600" }} numberOfLines={1}>{item.name}</Text>
                  {item.altNames !== undefined && (
                    <Text style={{ color: "#6F9086", fontSize: 11.5, marginTop: 2 }} numberOfLines={1}>
                      {item.altNames || "بدون أسماء بديلة"}
                    </Text>
                  )}
                </TouchableOpacity>

                {item.image && (
                  <TouchableOpacity onPress={() => updateItem(item.id, { image: null })} style={{ padding: 6 }}>
                    <Ionicons name="close" size={16} color="#8FA79E" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => deleteItem(item.id)} style={{ padding: 6 }}>
                  <Ionicons name="trash" size={16} color="#C97463" />
                </TouchableOpacity>
              </View>

              {isEditing && (
                <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#1F3B34", gap: 10 }}>
                  <View>
                    <Text style={styles.adminLabel}>الاسم</Text>
                    <TextInput
                      value={item.name}
                      onChangeText={(v) => updateItem(item.id, { name: v })}
                      style={styles.adminInput}
                    />
                  </View>
                  {tab === "meds" && (
                    <>
                      <View>
                        <Text style={styles.adminLabel}>الأسماء التجارية البديلة</Text>
                        <TextInput
                          value={item.altNames || ""}
                          onChangeText={(v) => updateItem(item.id, { altNames: v })}
                          style={styles.adminInput}
                        />
                      </View>
                      <View>
                        <Text style={styles.adminLabel}>معلومات الدواء</Text>
                        <TextInput
                          value={item.info || ""}
                          onChangeText={(v) => updateItem(item.id, { info: v })}
                          multiline
                          numberOfLines={4}
                          style={[styles.adminInput, { height: 90, textAlignVertical: "top" }]}
                        />
                      </View>
                    </>
                  )}
                  <TouchableOpacity onPress={() => setEditingId(null)} style={styles.adminSaveBtn}>
                    <Ionicons name="checkmark" size={14} color="#fff" />
                    <Text style={{ color: "#fff", fontWeight: "600", marginRight: 6 }}>تم</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/* ===================== التطبيق الرئيسي ===================== */
export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [medicines, setMedicines] = useState(seedMedicines);
  const [tests, setTests] = useState(seedTests);
  const [favorites, setFavorites] = useState([]);
  const [screen, setScreen] = useState("home");
  const [selectedMed, setSelectedMed] = useState(null);
  const [selectedTest, setSelectedTest] = useState(null);
  const [showGate, setShowGate] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await loadState();
      if (saved) {
        if (saved.medicines) setMedicines(saved.medicines);
        if (saved.tests) setTests(saved.tests);
        if (saved.favorites) setFavorites(saved.favorites);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveState({ medicines, tests, favorites });
  }, [medicines, tests, favorites, loaded]);

  const toggleFav = useCallback((id) => {
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }, []);

  if (!loaded) return <LoadingScreen />;

  if (screen === "home") {
    return <HomePage onOpenMeds={() => setScreen("meds")} onOpenTests={() => setScreen("tests")} onSecretTap={() => setShowGate(true)} />;
  }
  if (screen === "meds") {
    return (
      <ListPage
        title="أدوية"
        items={medicines}
        favorites={favorites}
        onToggleFav={toggleFav}
        onBack={() => setScreen("home")}
        onSelect={(m) => { setSelectedMed(m); setScreen("medDetail"); }}
        searchPlaceholder="ابحث عن اسم الدواء أو اسم المرض"
      />
    );
  }
  if (screen === "tests") {
    return (
      <ListPage
        title="تحاليل"
        items={tests}
        favorites={[]}
        onToggleFav={null}
        onBack={() => setScreen("home")}
        onSelect={(t) => { setSelectedTest(t); setScreen("testDetail"); }}
        searchPlaceholder="ابحث عن اسم التحليل"
      />
    );
  }
  if (screen === "medDetail" && selectedMed) {
    return <MedicineDetail med={medicines.find((m) => m.id === selectedMed.id) || selectedMed} onBack={() => setScreen("meds")} />;
  }
  if (screen === "testDetail" && selectedTest) {
    return <TestDetail test={tests.find((t) => t.id === selectedTest.id) || selectedTest} onBack={() => setScreen("tests")} />;
  }
  if (screen === "admin") {
    return (
      <>
        <AdminPanel medicines={medicines} tests={tests} setMedicines={setMedicines} setTests={setTests} onExit={() => setScreen("home")} />
        {showGate && <SecretGate onCancel={() => setShowGate(false)} onSuccess={() => setShowGate(false)} />}
      </>
    );
  }

  return (
    <>
      <HomePage onOpenMeds={() => setScreen("meds")} onOpenTests={() => setScreen("tests")} onSecretTap={() => setShowGate(true)} />
      {showGate && <SecretGate onCancel={() => setShowGate(false)} onSuccess={() => { setShowGate(false); setScreen("admin"); }} />}
    </>
  );
}

/* ===================== الأنماط ===================== */
const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  loadingIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  header: { backgroundColor: COLORS.primary, padding: 20, paddingTop: Platform.OS === "ios" ? 60 : 40, paddingBottom: 40, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontWeight: "800", fontSize: 22 },
  headerSubtitle: { color: "rgba(255,255,255,0.75)", fontSize: 12.5 },
  gridRow: { flexDirection: "row", gap: 14, padding: 18, marginTop: -22 },
  gridCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: 18, padding: 24, alignItems: "center", gap: 10, elevation: 3 },
  gridIconWrap: { width: 54, height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  gridLabel: { fontWeight: "700", fontSize: 15.5, color: COLORS.text },
  gridSub: { fontSize: 11.5, color: COLORS.textMuted },
  subHeader: { backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", gap: 12, padding: 18, paddingTop: Platform.OS === "ios" ? 55 : 35, paddingBottom: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  backBtn: { backgroundColor: "rgba(255,255,255,0.18)", width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  subHeaderTitle: { color: "#fff", fontWeight: "800", fontSize: 18 },
  searchBox: { backgroundColor: COLORS.card, borderRadius: 14, flexDirection: "row", alignItems: "center", padding: 12, gap: 8, elevation: 2 },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  listItem: { backgroundColor: COLORS.card, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, elevation: 1 },
  listItemName: { fontWeight: "700", fontSize: 15, color: COLORS.text },
  listItemAlt: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  listItemImg: { width: 42, height: 42, borderRadius: 10 },
  detailCard: { backgroundColor: COLORS.card, borderRadius: 18, overflow: "hidden", elevation: 2 },
  detailImg: { width: "100%", height: 200 },
  detailName: { fontWeight: "800", fontSize: 18, color: COLORS.text, marginBottom: 4 },
  detailAlt: { fontSize: 12.5, color: COLORS.accent, marginBottom: 14, fontWeight: "600" },
  detailInfo: { fontSize: 14, lineHeight: 24, color: COLORS.text },
  gateOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(10,20,18,0.92)", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 200 },
  gateBox: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, width: "100%", maxWidth: 320, alignItems: "center" },
  gateIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: `${COLORS.primary}1A`, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  gateTitle: { fontWeight: "700", fontSize: 16, color: COLORS.text, marginBottom: 4 },
  gateSubtitle: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 18 },
  gateInput: { width: "100%", textAlign: "center", fontSize: 22, letterSpacing: 8, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: "#E2E0DA", marginBottom: 16, color: COLORS.text },
  gateBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: "center" },
  adminHeader: { backgroundColor: "#132420", padding: 20, paddingTop: Platform.OS === "ios" ? 55 : 35, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#1F3B34" },
  adminHeaderIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: `${COLORS.accent}22`, alignItems: "center", justifyContent: "center" },
  adminTab: { flex: 1, paddingVertical: 10, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  addBtn: { paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: `${COLORS.accent}66`, borderStyle: "dashed", flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  adminItem: { backgroundColor: "#152520", borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: "transparent", marginBottom: 10 },
  adminThumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: "#0E1B18", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#24443B" },
  adminLabel: { color: "#7FA79C", fontSize: 11, marginBottom: 4 },
  adminInput: { backgroundColor: "#0E1B18", borderWidth: 1, borderColor: "#24443B", borderRadius: 9, padding: 10, color: "#fff", fontSize: 13.5 },
  adminSaveBtn: { backgroundColor: COLORS.primary, borderRadius: 9, paddingVertical: 9, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});

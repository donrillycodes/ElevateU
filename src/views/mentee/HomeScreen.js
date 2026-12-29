import React, { useState } from "react";
import { SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert, StatusBar, Platform, } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { resetTo } from "../../services/navigationService";
import { auth } from "../../services/firebaseClient";
import { useDirectory } from "../../hooks/useMentorships";
import { useMentorActions } from "../../hooks/useMentorActions";
import { rankMentors } from "../../lib/matching";
import MentorCard from "../../components/MentorCard";

const PRIMARY = "#1A73E8";
const BORDER = "#E5E7EB";
const PAGE_BG = "#FFFFFF";
const MUTED = "#6B7280";
const TEXT = "#0C223A";

const CATEGORIES = [
  { id: "all", label: "All", icon: "apps-outline" },
  { id: "Product Management", label: "Product", icon: "briefcase-outline" },
  { id: "Software Engineering", label: "Tech", icon: "hardware-chip-outline" },
  { id: "Data Science", label: "Data", icon: "analytics-outline" },
  { id: "UI/UX Design", label: "Design", icon: "color-palette-outline" },
  { id: "Marketing", label: "Marketing", icon: "megaphone-outline" },
  { id: "Finance", label: "Finance", icon: "cash-outline" },
];

export default function HomeScreen({ navigation }) {
  const { rows, loading, error } = useDirectory();
  const { actions, error: requestError } = useMentorActions(navigation);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [matching, setMatching] = useState(false);
  const mentors = rows.filter(m => activeCat === "all" || m.field === activeCat);
  const term = searchQuery.trim().toLowerCase();
  const filteredMentors = matching && term ? rankMentors(mentors, term)
    : mentors.filter(m => [m.name, m.title, m.field, m.bio, ...m.skills]
        .some(value => value?.toLowerCase().includes(term)));

  // Handle logout
  const handleLogout = async () => {
    try {
      await auth.signOut();
      resetTo("Login");
    } catch (err) {
      console.error("Logout error:", err);
      Alert.alert("Logout error", err?.message ?? "Failed to log out.");
    }
  };

  const listHeader = (
    <View>
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={MUTED} />
        <TextInput
          style={styles.searchInput}
          placeholder={matching ? "e.g. Learn React Native and Firebase" : "Search mentors, skills, or industries"}
          placeholderTextColor="#9AA0A6"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingVertical: 10 }}
        ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
        renderItem={({ item }) => {
          const active = item.id === activeCat;
          return (
            <TouchableOpacity
              style={[
                styles.catChip,
                active ? styles.catChipActive : styles.catChipInactive,
              ]}
              onPress={() => setActiveCat(item.id)}
            >
              <Ionicons
                name={item.icon}
                size={16}
                color={active ? "#fff" : MUTED}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[styles.catText, { color: active ? "#fff" : MUTED }]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      <View style={styles.promo}>
        <View style={styles.promoIcon}>
          <Ionicons name="flash-outline" size={18} color="#fff" />
        </View>
        <Text style={styles.promoTitle}>{matching ? "What do you want to learn?" : "Match by goal"}</Text>
        <Text style={styles.promoSub}>
          {matching ? "Enter a goal above. Matches use listed skills, titles, fields and bios. Your goal stays on this device."
            : "Describe a skill you want to learn and see why each mentor fits."}
        </Text>
        <TouchableOpacity
          style={styles.promoBtn}
          onPress={() => { setMatching(value => !value); setSearchQuery(""); setActiveCat("all"); }}
        >
          <Text style={styles.promoBtnText}>{matching ? "Return to search" : "Try goal matching"}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>{matching && term ? "Suggested mentors" : "Mentors"}</Text>
    </View>
  );

  const renderMentor = ({ item }) => {
    const action = actions(item);
    return (
      <View>
        {!!item.reason && <Text style={{ color: "#4C1D95", marginBottom: 6 }}>{item.reason}</Text>}
        <MentorCard mentor={item} isRequested={action.disabled} requestLabel={action.label}
          isMatched={action.accepted} onRequest={action.activate} onChat={action.activate}
          onViewProfile={() => navigation.navigate("ProfileDetails", { userId: item.id })} />
      </View>
    );
  };

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: "#fff",
        paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
      }}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Home</Text>
        <TouchableOpacity
          onPress={handleLogout}
          style={{ position: "absolute", right: 16 }}
        >
          <Ionicons name="log-out-outline" size={22} color={TEXT} />
        </TouchableOpacity>
      </View>

      {!!requestError && <Text accessibilityRole="alert">{requestError}</Text>}
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={filteredMentors}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={listHeader}
        renderItem={renderMentor}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 90, paddingHorizontal: 16 }}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          <Text style={{ textAlign: "center", marginTop: 20, color: MUTED }}>
            {error || (loading ? "Loading…" : "No mentors found. Try another category or skill.")}
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PAGE_BG },
  header: {
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: TEXT },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: "#fff",
    marginTop: 12,
  },
  searchInput: { flex: 1, marginLeft: 8 },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
  },
  catChipInactive: { borderColor: BORDER, backgroundColor: "#fff" },
  catChipActive: { borderColor: PRIMARY, backgroundColor: PRIMARY },
  catText: { fontWeight: "700", fontSize: 12 },
  promo: {
    marginTop: 12,
    backgroundColor: "#4C1D95",
    borderRadius: 14,
    padding: 16,
  },
  promoIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  promoTitle: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 16,
    marginBottom: 6,
  },
  promoSub: {
    color: "#EDE9FE",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  promoBtn: {
    backgroundColor: "#8B5CF6",
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  promoBtnText: { color: "#fff", fontWeight: "800" },
  sectionTitle: {
    marginTop: 14,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
});

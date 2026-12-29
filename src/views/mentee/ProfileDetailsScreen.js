import React from 'react';
import { SafeAreaView, View, Text, StyleSheet, TouchableOpacity, FlatList, Image, StatusBar, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDirectory } from '../../hooks/useMentorships';
import { useMentorActions } from '../../hooks/useMentorActions';

export default function ProfileDetailsScreen({ navigation, route }) {
  const { rows, error, loading } = useDirectory();
  const { actions, error: requestError } = useMentorActions(navigation);
  const profile = rows.find(m => m.id === route.params.userId);
  const action = profile && actions(profile);
  const sections = profile ? [
    { type: 'profileCard' },
    { type: 'about', content: profile.bio },
    { type: 'skills', content: profile.skills },
  ] : [];

  const renderItem = ({ item }) => {
    switch (item.type) {
      case 'profileCard':
        return (
          <View style={styles.card}>
            {profile.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: '#F3D1E5' }]} />
            )}
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.subtitle}>{profile.title || 'Mentor'}</Text>
            <Text style={styles.location}>{profile.field}</Text>
            <View style={styles.actionRow}>
              <TouchableOpacity style={[styles.primaryBtn, { opacity: action.disabled ? 0.55 : 1 }]}
                disabled={action.disabled} onPress={action.activate}>
                <Text style={styles.primaryBtnText}>{action.label}</Text>
              </TouchableOpacity>
              {!!requestError && <Text>{requestError}</Text>}
            </View>
          </View>
        );
      case 'about':
        return item.content ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About Me</Text>
            <Text style={styles.body}>{item.content}</Text>
          </View>
        ) : null;
      case 'skills':
        return Array.isArray(item.content) && item.content.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            <View style={styles.chipWrap}>
              {item.content.map((s, i) => (
                <View key={i} style={[styles.chip, i < item.content.length - 1 && { marginRight: 8 }]}>
                  <Text style={styles.chipText}>{s}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "#fff",
            paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
          }}
        >
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name='chevron-back' size={26} color='#111827' />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile Details</Text>
        <View style={{ width: 26 }} />
      </View>

      <FlatList
        data={sections}
        ListEmptyComponent={<Text>{error || (loading ? 'Loading…' : 'Mentor unavailable.')}</Text>}
        renderItem={renderItem}
        keyExtractor={(_, index) => index.toString()}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 96 }}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 4,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignSelf: 'center',
    marginVertical: 12,
  },
  name: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 4 },
  location: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 2 },
  actionRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 14, gap: 12 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A73E8',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#1A73E8',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  outlineBtnText: { color: '#1A73E8', fontWeight: '700' },
  section: {
    backgroundColor: '#F6F7F9',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 8 },
  body: { fontSize: 14, lineHeight: 20 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#E8F0FE', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { color: '#1F4DB3', fontWeight: '700', fontSize: 12 },
  expRole: { fontSize: 16, fontWeight: '800' },
  expMeta: { fontSize: 13, color: '#6B7280', marginBottom: 4 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  contactText: { fontSize: 14 },
});

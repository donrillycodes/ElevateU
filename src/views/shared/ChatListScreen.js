import React from 'react';
import { SafeAreaView, View, Text, StyleSheet, Platform, TouchableOpacity, FlatList, StatusBar } from 'react-native';
import { useMentorships } from '../../hooks/useMentorships';
import { auth } from '../../services/firebaseClient';
import { chatParams } from '../../lib/mentorship';

const PRIMARY = '#1677C8';
const BORDER = '#98C0DF';
const PAGE_BG = '#FFFFFF';
const TEXT = '#0C223A';
const MUTED = '#6B7280';
const time = pair => pair.lastTimestamp ?? pair.decidedAt;

export default function ChatListScreen({ navigation, route }) {
  const role = route.params.role;
  const { rows, loading, error } = useMentorships(role);
  const uid = auth.currentUser?.uid;
  const chats = uid ? rows.filter(p => p.status === 'accepted')
    .sort((a, b) => time(b).toMillis() - time(a).toMillis()) : [];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PAGE_BG,
      paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
      <View style={styles.header}><Text style={styles.headerTitle}>Chats</Text></View>
      <FlatList data={chats} keyExtractor={p => p.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={<Text style={{ color: MUTED }}>{error || (loading ? 'Loading…' : 'No accepted mentorships yet.')}</Text>}
        renderItem={({ item }) => {
          const params = chatParams(item, uid);
          const unread = item[role + 'Unread'] ?? 0;
          return (
            <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('ChatRoom', params)}>
              <View style={styles.avatar}><Text style={styles.name}>{params.name[0]}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{params.name}</Text>
                <Text style={styles.last} numberOfLines={1}>{item.lastMessage || 'Start a conversation'}</Text>
              </View>
              <View style={styles.rightCol}>
                <Text style={styles.time}>{formatTime(time(item).toDate())}</Text>
                {unread > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unread}</Text></View>}
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

function formatTime(d) {
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString();
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PAGE_BG },
  header: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1.6,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
  },
  name: { fontSize: 15, fontWeight: '800', color: TEXT },
  last: { fontSize: 13, color: MUTED, marginTop: 2 },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 10,
  },
  time: { fontSize: 12, color: MUTED, marginBottom: 6 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});

// chatlist screen
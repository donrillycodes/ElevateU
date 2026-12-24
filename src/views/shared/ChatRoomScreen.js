import React, { useEffect, useRef, useState } from 'react';
import { AppState, SafeAreaView, View, Text, StyleSheet, TouchableOpacity, FlatList,
  TextInput, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { watchMessages, watchPair, markRead, sendMessage } from '../../services/mentorshipService';
import { auth } from '../../services/firebaseClient';
import { chatParams, side, messageStatus } from '../../lib/mentorship';
import MessageBubble from '../../components/MessageBubble';

const PRIMARY = '#1A73E8';
const BORDER = '#E5E7EB';
const TEXT = '#0C223A';
const MUTED = '#6B7280';

export default function ChatRoomScreen({ navigation, route }) {
  const id = route.params?.chatId;
  const uid = auth.currentUser?.uid;
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [pair, setPair] = useState(null);
  const [messages, setMessages] = useState([]);
  const [visible, setVisible] = useState(null);
  const [count, setCount] = useState(40);
  const [more, setMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const list = useRef(null);
  const trackVisible = useRef(({ viewableItems }) => {
    setVisible(viewableItems.find(v => v.index === 0)?.item.id ?? null);
  }).current;

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!id || !uid) return;
    const unavailable = () => setFailure('This conversation is unavailable. Return to Chats and try again.');
    return watchPair(id, p => {
      if (p?.status !== 'accepted' || ![p.mentorId, p.menteeId].includes(uid)) unavailable();
      else setPair(p);
    }, unavailable);
  }, [id, uid]);

  const ready = !!uid && !!id && pair?.id === id && [pair.mentorId, pair.menteeId].includes(uid) && !failure;
  useEffect(() => {
    if (!ready) return;
    return watchMessages(id, count, (rows, hasMore) => {
      setMessages(rows);
      setMore(hasMore);
      setLoaded(true);
    }, () => setFailure('Could not load messages. Reopen this chat to retry.'));
  }, [id, ready, count]);

  const myRole = ready ? side(pair, uid) : null;
  const unread = pair?.[myRole + 'Unread'];
  useEffect(() => {
    if (ready && active && focused && unread && visible && visible === pair.lastMessageId) {
      markRead(id, visible).catch(() => setNotice('Could not update read status.'));
    }
  }, [ready, active, focused, id, visible, unread, pair?.lastMessageId]);

  async function send() {
    if (sendingRef.current || !input.trim() || !ready) return;
    sendingRef.current = true;
    setSending(true);
    setNotice('');
    try {
      await sendMessage(pair, input);
      setInput('');
      list.current?.scrollToOffset({ offset: 0, animated: true });
    } catch {
      setNotice('Message failed. Your draft is here. Check your connection and try again.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const peerUnread = myRole === 'mentor' ? pair?.menteeUnread : pair?.mentorUnread;
  return (
    <SafeAreaView style={[styles.safe, { paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }]}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Back" onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color={TEXT} />
        </TouchableOpacity>
        <Text style={styles.name}>{ready ? chatParams(pair, uid).name : 'Chat'}</Text>
        <View style={{ width: 26 }} />
      </View>
      {!ready ? <Text style={{ padding: 20 }}>{failure || (!id || !uid ? 'Chat unavailable.' : 'Loading…')}</Text> :
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList ref={list} inverted data={messages} keyExtractor={m => m.id}
            onViewableItemsChanged={trackVisible}
            contentContainerStyle={{ padding: 12 }}
            ListEmptyComponent={<Text>{loaded ? 'You’re connected. Say hello!' : 'Loading…'}</Text>}
            ListFooterComponent={more ? <TouchableOpacity onPress={() => setCount(n => n + 40)}>
              <Text style={{ color: PRIMARY, padding: 12, textAlign: 'center' }}>Load older messages</Text>
            </TouchableOpacity> : null}
            renderItem={({ item }) => {
              const mine = item.senderId === uid;
              const status = messageStatus(item, uid, pair.lastMessageId, peerUnread);
              const receipt = status ? ' · ' + status : '';
              const time = item.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '';
              return <MessageBubble isMine={mine} message={{ ...item, timestamp: time + receipt }} />;
            }}
          />
          {!!notice && <Text accessibilityRole="alert" style={{ color: '#9B2525', padding: 10 }}>{notice}</Text>}
          <View style={styles.inputBar}>
            <TextInput style={styles.textInput} placeholder="Send a message" value={input}
              maxLength={2000} onChangeText={setInput} editable={!sending} multiline />
            <TouchableOpacity accessibilityLabel="Send" onPress={send} disabled={sending || !input.trim()}
              style={[styles.sendBtn, { opacity: sending || !input.trim() ? 0.5 : 1 }]}>
              <Ionicons name={sending ? 'time-outline' : 'send'} size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  name: { fontSize: 16, fontWeight: '800', color: TEXT },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: BORDER,
    padding: 10,
    gap: 8,
    backgroundColor: '#fff',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

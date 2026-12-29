import {
  collection, doc, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, where, writeBatch, increment,
} from 'firebase/firestore';
import { auth, db } from './firebaseClient';
import { pairId } from '../lib/mentorship';
import { decideIn, sendIn, readIn } from '../lib/transactions';
import { getUser } from './userService';

function currentUid() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in again.');
  return uid;
}

const ref = id => doc(db, 'mentorshipsV2', id);
const row = snap => ({ ...snap.data({ serverTimestamps: 'estimate' }), id: snap.id });

export function watchDirectory(next, fail) {
  return onSnapshot(collection(db, 'mentorDirectoryV2'), snap => {
    next(snap.docs.map(row).map(m => ({
      ...m, skills: m.skills.filter(skill => typeof skill === 'string'),
      avatarUrl: m.avatarUrl.startsWith('https://') ? m.avatarUrl : '',
    })));
  }, fail);
}

export function watchPairs(role, next, fail) {
  const q = query(collection(db, 'mentorshipsV2'), where(role + 'Id', '==', currentUid()));
  return onSnapshot(q, snap => next(snap.docs.map(row)), fail);
}

export async function requestMentor(mentor) {
  const menteeId = currentUid();
  const id = pairId(menteeId, mentor.id);
  const me = await getUser(menteeId);
  if (me?.role !== 'mentee') throw new Error('A mentee profile is required.');
  // Create only. Rules reject a second set that would overwrite an existing decision.
  await setDoc(ref(id), {
    menteeId, mentorId: mentor.id, menteeName: me.name, mentorName: mentor.name,
    status: 'pending', requestedAt: serverTimestamp(),
    message: `I’m interested in mentorship with ${mentor.name}.`,
  });
}

export async function decide(id, status) {
  const uid = currentUid();
  return runTransaction(db, tx => decideIn(tx, ref(id), uid, status, serverTimestamp()));
}

export function watchPair(id, next, fail) {
  return onSnapshot(ref(id), snap => next(snap.exists() ? row(snap) : null), fail);
}

export function watchMessages(id, count, next, fail) {
  // Inverted FlatList puts element zero at the bottom. Grow one continuous window
  // to avoid gaps when new messages arrive while older ones are visible.
  const q = query(collection(ref(id), 'messages'), orderBy('timestamp', 'desc'), limit(count + 1));
  return onSnapshot(q, { includeMetadataChanges: true }, snap => {
    next(snap.docs.slice(0, count).map(doc => ({
      ...row(doc), pending: doc.metadata.hasPendingWrites,
    })), snap.size > count);
  }, fail);
}

export async function sendMessage(pair, text) {
  const parent = ref(pair.id);
  const message = doc(collection(parent, 'messages'));
  const batch = writeBatch(db);
  sendIn(batch, pair, parent, message, currentUid(), text, serverTimestamp(), increment(1));
  await batch.commit();
}

export function markRead(id, visibleId) {
  const uid = currentUid();
  return runTransaction(db, tx => readIn(tx, ref(id), uid, visibleId));
}

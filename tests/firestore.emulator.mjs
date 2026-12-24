// This suite is restricted to an isolated demo project on the local emulator.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, doc, connectFirestoreEmulator, getFirestore, getDocFromServer, getDocsFromServer,
  query, where, setDoc, serverTimestamp, updateDoc, writeBatch, deleteDoc, increment, terminate, setLogLevel,
} from 'firebase/firestore';
import { sendIn } from '../src/lib/transactions.js';
import { listing, readFields, sendFields } from '../src/lib/mentorship.js';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080', 'Use npm run test:rules');
// Expected rejections are asserted individually. Let unexpected failures throw.
setLogLevel('silent');
const apps = [];
const salt = 't' + Date.now();
function client(uid) {
  const app = initializeApp({ projectId: 'demo-elevateu', apiKey: 'demo-key' }, uid || 'guest');
  const db = getFirestore(app);
  apps.push([app, db]);
  connectFirestoreEmulator(db, '127.0.0.1', 8080, uid ? { mockUserToken: { sub: uid } } : {});
  return db;
}
const a = salt + 'mentor', b = salt + 'mentee', c = salt + 'other';
const mentor = client(a), mentee = client(b), third = client(c), guest = client();
const denied = promise => assert.rejects(promise, e => e.code === 'permission-denied');
const id = b + ':' + a;
const ref = db => doc(db, 'mentorshipsV2', id);
const messages = db => collection(ref(db), 'messages');
const profile = (name, role) => ({ name, role, email: name + '@example.org', field: 'Design' });
const pending = { mentorId: a, menteeId: b, mentorName: 'Ada', menteeName: 'Ben',
  message: 'Please mentor me', status: 'pending', requestedAt: serverTimestamp() };
async function send(db, sender, text, corrupt = false) {
  const msg = doc(messages(db));
  const pair = (await getDocFromServer(ref(db))).data();
  const batch = writeBatch(db);
  if (corrupt) {
    const fields = sendFields(pair, sender, text, msg.id, serverTimestamp(), increment(1));
    batch.set(msg, fields.message);
    batch.update(ref(db), { ...fields.preview, lastMessage: 'wrong' });
  } else {
    sendIn(batch, pair, ref(db), msg, sender, text, serverTimestamp(), increment(1));
  }
  await batch.commit();
}
try {
  const setup = writeBatch(mentor);
  const ada = profile('Ada','mentor');
  setup.set(doc(mentor,'users',a), ada);
  setup.set(doc(mentor,'mentorDirectoryV2',a), listing(ada));
  await setup.commit();
  await setDoc(doc(mentee,'users',b), profile('Ben','mentee'));
  await denied(getDocFromServer(doc(mentee,'users',a)));
  await denied(updateDoc(doc(mentee,'users',b), { role: 'mentor' }));
  await denied(getDocsFromServer(collection(guest,'mentorDirectoryV2')));
  await denied(updateDoc(doc(mentor,'mentorDirectoryV2',a), { email: ada.email }));
  assert.ok((await getDocFromServer(doc(mentee,'mentorDirectoryV2',a))).exists());
  await denied(setDoc(ref(third), pending));
  await denied(setDoc(doc(mentee,'mentorshipsV2','duplicate'), pending));
  await setDoc(ref(mentee), pending);
  await denied(setDoc(ref(mentee), pending));
  await denied(getDocFromServer(ref(third)));
  await denied(getDocsFromServer(messages(mentee)));
  await denied(setDoc(doc(messages(mentee)), { senderId: b, text: 'early', timestamp: serverTimestamp() }));
  await setDoc(doc(third, 'users', c), profile('Cam','mentee'));
  const otherPair = db => doc(db, 'mentorshipsV2', c + ':' + a);
  await setDoc(otherPair(third), { ...pending, menteeId: c, menteeName: 'Cam' });
  await updateDoc(otherPair(mentor), { status: 'declined', decidedAt: serverTimestamp() });
  await denied(getDocsFromServer(collection(otherPair(third), 'messages')));
  await denied(updateDoc(otherPair(mentor), { status: 'accepted', decidedAt: serverTimestamp() }));
  await denied(getDocsFromServer(collection(mentor,'mentorshipsV2')));
  assert.equal((await getDocsFromServer(query(collection(mentor,'mentorshipsV2'),where('mentorId','==',a)))).size, 2);
  const accept = { status: 'accepted', decidedAt: serverTimestamp() };
  await denied(updateDoc(ref(mentee), accept));
  await denied(updateDoc(ref(mentor), { ...accept, menteeId: c }));
  await updateDoc(ref(mentor), accept);
  await denied(getDocsFromServer(messages(third)));
  await denied(getDocsFromServer(messages(guest)));
  await denied(setDoc(doc(messages(mentor)), { senderId: a, text: 'orphan', timestamp: serverTimestamp() }));
  await denied(send(mentee, a, 'impersonation'));
  await denied(send(mentee, b, 'inconsistent', true));
  assert.equal((await getDocsFromServer(messages(mentor))).size, 0);
  console.log('Privacy, identity, consent and inconsistent-write checks passed.');
  console.log('Testing valid concurrent sends and read receipts…');
  await Promise.all([send(mentee,b,'hello'), send(mentee,b,'second')]);
  const after = (await getDocFromServer(ref(mentor))).data();
  assert.equal(after.mentorUnread, 2);
  assert.equal((await getDocsFromServer(messages(mentor))).size, 2);
  await denied(updateDoc(ref(mentee), { mentorUnread: 0 }));
  await updateDoc(ref(mentor), readFields(after, a, after.lastMessageId));
  await send(mentor,a,'Welcome!');
  const reply = (await getDocFromServer(ref(mentee))).data();
  assert.equal(reply.lastMessage, 'Welcome!');
  assert.equal(reply.menteeUnread, 1);
  assert.equal(reply.mentorUnread, 0);
  await denied(deleteDoc(doc(messages(mentee), after.lastMessageId)));
  await denied(getDocsFromServer(collection(mentor,'chats')));
  console.log('Firestore permission and transaction checks passed.');
} finally {
  await Promise.all(apps.map(async ([app, db]) => { await terminate(db); await deleteApp(app); }));
}

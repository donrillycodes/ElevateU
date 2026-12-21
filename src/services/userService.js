import { doc, getDoc, runTransaction, writeBatch } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from './firebaseClient';
import { listing } from '../lib/mentorship';

export async function getUser(uid) {
  return (await getDoc(doc(db, 'users', uid))).data() ?? null;
}

export async function createProfile(uid, data) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), data);
  if (data.role === 'mentor') batch.set(doc(db, 'mentorDirectoryV2', uid), listing(data));
  await batch.commit();
}

export async function updateUser(uid, changes) {
  const profile = doc(db, 'users', uid);
  await runTransaction(db, async tx => {
    const old = (await tx.get(profile)).data();
    if (!old) throw new Error('Profile missing.');
    tx.update(profile, changes);
    if (old.role === 'mentor') {
      tx.set(doc(db, 'mentorDirectoryV2', uid), listing({ ...old, ...changes }));
    }
  });
}

export async function uploadAvatar(uid, uri) {
  if (!storage) throw new Error('Photo uploads are disabled in the local demo.');
  const blob = await (await fetch(uri)).blob();
  const avatar = ref(storage, `avatars/${uid}.jpg`);
  await uploadBytes(avatar, blob);
  const avatarUrl = await getDownloadURL(avatar);
  await updateUser(uid, { avatarUrl });
  return avatarUrl;
}

export const checkRole = async uid => (await getUser(uid))?.role ?? null;

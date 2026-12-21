import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { createProfile } from './userService';
import { auth } from './firebaseClient';

export const signup = async (email, password, additionalData) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;
  try {
    await createProfile(user.uid, { email, ...additionalData });
  } catch {
    await signOut(auth);
    throw new Error('Your account was created. Sign in to finish setting up your profile.');
  }
  return user;
};

export const login = async (email, password) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

export const logout = async () => {
  await signOut(auth);
};
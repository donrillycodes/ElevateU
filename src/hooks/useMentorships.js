import { useEffect, useState } from 'react';
import { watchDirectory, watchPairs } from '../services/mentorshipService';
import { auth } from '../services/firebaseClient';

function useRows(role) {
  const uid = auth.currentUser?.uid;
  const [state, setState] = useState({ rows: [], loading: true });
  useEffect(() => {
    if (!uid) return;
    setState({ rows: [], loading: true });
    const next = rows => setState({ rows, loading: false });
    const fail = () => setState({ rows: [], error: 'Could not load data. Check your connection and permissions.' });
    return role ? watchPairs(role, next, fail) : watchDirectory(next, fail);
  }, [uid, role]);
  return state;
}

export const useMentorships = role => useRows(role);
export const useDirectory = () => useRows(null);

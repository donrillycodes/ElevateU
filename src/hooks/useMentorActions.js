import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useMentorships } from './useMentorships';
import { auth } from '../services/firebaseClient';
import { requestMentor } from '../services/mentorshipService';
import { chatParams } from '../lib/mentorship';

export function useMentorActions(navigation) {
  const { rows, loading, error } = useMentorships('mentee');
  const busy = useRef(false);
  const [sending, setSending] = useState(false);
  const byMentor = new Map(rows.map(p => [p.mentorId, p]));
  function actions(mentor) {
    const pair = byMentor.get(mentor.id);
    const accepted = pair?.status === 'accepted';
    const label = accepted ? 'Chat now' : pair?.status === 'declined' ? 'Declined' :
      pair ? 'Requested' : loading ? 'Loading…' : error ? 'Unavailable' : 'Request';
    async function activate() {
      if (accepted) {
        navigation.navigate('ChatRoom', chatParams(pair, auth.currentUser?.uid));
        return;
      }
      if (pair || busy.current || loading || error) return;
      busy.current = true;
      setSending(true);
      try {
        await requestMentor(mentor);
        Alert.alert('Request sent', 'Chat will open once the mentor accepts.');
      } catch {
        Alert.alert('Request failed', 'Check your connection and whether a request already exists.');
      } finally {
        busy.current = false;
        setSending(false);
      }
    }
    return { accepted, label, disabled: !accepted && !!(loading || error || pair || sending), activate };
  }
  return { actions, error };
}

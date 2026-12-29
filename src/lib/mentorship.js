// Fixed roles define the order. The separator cannot occur in our Firebase UIDs.
export function pairId(mentee, mentor) {
  if (![mentee, mentor].every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id)) ||
      mentee === mentor) throw new Error('Select a different mentor.');
  return `${mentee}:${mentor}`;
}

export function decisionFor(pair, uid, status) {
  if (!pair || pair.mentorId !== uid) throw new Error('Only the invited mentor can decide.');
  if (!['accepted', 'declined'].includes(status)) throw new Error('Invalid decision.');
  if (pair.status === status) return null; // A retry after a lost response.
  if (pair.status !== 'pending') throw new Error('This request was already resolved.');
  return status;
}

export function side(pair, uid) {
  if (uid && pair.menteeId === uid) return 'mentee';
  if (uid && pair.mentorId === uid) return 'mentor';
  throw new Error('You are not part of this mentorship.');
}

export function chatParams(pair, uid) {
  if (pair?.status !== 'accepted') throw new Error('Wait for the mentor to accept.');
  const peer = side(pair, uid) === 'mentor' ? 'mentee' : 'mentor';
  return { chatId: pair.id, name: pair[peer + 'Name'] || 'Chat', peerId: pair[peer + 'Id'] };
}

export function sendFields(pair, uid, raw, id, now, unreadIncrement) {
  if (pair?.status !== 'accepted') throw new Error('Chat is unavailable.');
  const recipient = side(pair, uid) === 'mentor' ? 'menteeUnread' : 'mentorUnread';
  const text = raw.trim();
  if (!text || text.length > 2000) throw new Error('Enter 1 to 2,000 characters.');
  return {
    message: { text, timestamp: now, senderId: uid },
    preview: { lastMessageId: id, lastMessage: text, lastSenderId: uid,
      lastTimestamp: now, [recipient]: unreadIncrement ?? ((pair[recipient] ?? 0) + 1) },
  };
}

// A local snapshot appears before the server acknowledges the batch.
export function messageStatus(message, uid, latestId, peerUnread) {
  if (message.senderId !== uid) return '';
  if (message.pending) return 'Sending…';
  if (message.id !== latestId) return '';
  return peerUnread === 0 ? 'Read' : 'Sent';
}

export function readFields(pair, uid, visibleId) {
  const field = side(pair, uid) + 'Unread';
  if (!visibleId || pair.lastMessageId !== visibleId || !pair[field]) return null;
  return { [field]: 0 };
}

export function listing(user) {
  const { name, field, title = '', bio = '', skills = [], avatarUrl = '' } = user;
  if (!name?.trim() || name.length > 100 || title.length > 150 || bio.length > 2000 ||
      skills.length > 40) throw new Error('Check your name, title, bio and skill limits.');
  return { name, field, title, bio, skills, avatarUrl };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { pairId, decisionFor, chatParams, readFields, sendFields, listing, messageStatus } from '../src/lib/mentorship.js';
import { rankMentors } from '../src/lib/matching.js';

const pending = Object.freeze({
  mentorId: 'a', menteeId: 'b', id: pairId('b', 'a'), mentorName: 'Ada', menteeName: 'Ben', status: 'pending',
});
const pair = Object.freeze({ ...pending, status: 'accepted' });
test('the same two people always get the same path', () => {
  assert.equal(pairId('b', 'a'), 'b:a');
  assert.equal(pairId('b', 'a'), pending.id);
  for (const id of ['a','',null,'ab:c','ab/c']) assert.throws(() => pairId(id, 'a'));
});
test('only the invited mentor can decide', () => {
  assert.equal(decisionFor(pending, 'a', 'accepted'), 'accepted');
  assert.equal(decisionFor(pending, 'a', 'declined'), 'declined');
  for (const uid of ['b','stranger']) assert.throws(() => decisionFor(pending, uid, 'accepted'));
});
test('retrying acceptance is safe but changing a final decision fails', () => {
  assert.equal(decisionFor(pair, 'a', 'accepted'), null);
  assert.throws(() => decisionFor(pair, 'a', 'declined'));
  assert.throws(() => decisionFor({ ...pair, status: 'declined' }, 'a', 'accepted'));
});
test('both routes open the same room with the opposite name', () => {
  assert.deepEqual(chatParams(pair, 'a'), { name: 'Ben', chatId: 'b:a', peerId: 'b' });
  assert.deepEqual(chatParams(pair, 'b'), { name: 'Ada', chatId: 'b:a', peerId: 'a' });
});
test('pending and declined requests never open a room or accept messages', () => {
  for (const status of ['pending', 'declined']) {
    assert.throws(() => chatParams({ ...pair, status }, 'a'));
    assert.throws(() => sendFields({ ...pair, status }, 'a', 'Hi', 'id', 1));
  }
});
test('unrelated users cannot send or open a chat in the app', () => {
  assert.throws(() => chatParams(pair, 'other'));
  assert.throws(() => sendFields(pair, 'other', 'Hi', 'id', 1));
});
test('a message and preview share the same sender, text and timestamp', () => {
  const { message, preview } = sendFields(pair, 'b', '  Hello  ', 'one', 10);
  assert.deepEqual(message, { text: 'Hello', senderId: 'b', timestamp: 10 });
  assert.deepEqual(preview, { lastMessageId: 'one', lastMessage: 'Hello', lastSenderId: 'b',
    lastTimestamp: 10, mentorUnread: 1 });
});
test('concurrent retries use the latest unread count, never the stale one', () => {
  const updated = { ...pair, mentorUnread: 4 };
  assert.equal(sendFields(updated, 'b', 'Hi', 'id', 1).preview.mentorUnread, 5);
  assert.equal(sendFields(updated, 'a', 'Hi', 'id', 1).preview.menteeUnread, 1);
});
test('a stale read receipt cannot clear a newer unread message', () => {
  const latest = { ...pair, lastMessageId: 'two', mentorUnread: 2 };
  assert.equal(readFields(latest, 'a', 'one'), null);
  assert.equal(readFields(latest, 'b', 'two'), null);
  assert.deepEqual(readFields(latest, 'a', 'two'), { mentorUnread: 0 });
});
test('empty or oversized messages fail before writing', () => {
  for (const text of ['   \n ', 'a'.repeat(2001)]) assert.throws(() => sendFields(pair, 'a', text, 'id', 1));
});
test('directory projection omits personal details, including newly added fields', () => {
  const p = listing({ name: 'Ada', field: 'Tech', email: 'private', phone: 'private',
    dob: 'private', gender: 'private', secret: 'private' });
  assert.deepEqual(p, { name: 'Ada', field: 'Tech', bio: '', title: '', skills: [], avatarUrl: '' });
});
const candidates = [
  { name: 'Adam', bio: 'I write about React Native', skills: [] },
  { name: 'Zoe', skills: ['React Native','Firebase'] },
  { name: 'Mia', skills: ['Accounting'], email: 'firebase@example.org' },
];
test('actual expertise ranks above a passing mention and private fields are ignored', () => {
  const result = rankMentors(candidates, 'I want to learn React Native with Firebase');
  assert.deepEqual(result.map(m => m.name), ['Zoe','Adam']);
  assert.match(result[0].reason, /react native, firebase/);
});
test('irrelevant and empty goals return no invented match', () => {
  for (const goal of ['','I want help', 'oncology']) assert.deepEqual(rankMentors(candidates, goal), []);
});
test('the production send path uses a server increment even if its local count is stale', () => {
  const transform = { add: 1 };
  const result = sendFields({ ...pair, mentorUnread: 999 }, 'b', 'Hi', 'id', 1, transform);
  assert.equal(result.preview.mentorUnread, transform);
  assert.equal(result.preview.menteeUnread, undefined);
});

test('a local write cannot display Sent or Read before acknowledgement', () => {
  const msg = { id: 'm', senderId: 'a', pending: true };
  assert.equal(messageStatus(msg, 'a', 'm', 0), 'Sending…');
  assert.equal(messageStatus(msg, 'a', 'm', 1), 'Sending…');
  assert.equal(messageStatus(msg, 'b', 'm', 1), '');
  const committed = { ...msg, pending: false };
  assert.equal(messageStatus(committed, 'a', 'm', 1), 'Sent');
  assert.equal(messageStatus(committed, 'a', 'm', 0), 'Read');
  assert.equal(messageStatus(committed, 'a', 'newer', 0), '');
});

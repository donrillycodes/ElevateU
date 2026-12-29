import assert from 'node:assert/strict';
import test from 'node:test';
import { scenario } from './scenario.mjs';

test('an aborted commit leaves neither a message nor an updated preview', async () => {
  const s = scenario();
  await s.decide('accepted');
  const before = s.state();
  await assert.rejects(s.send('ben', 'Hi', true), /commit failure/);
  assert.deepEqual(s.state(), before);
});
test('concurrent sends retry against fresh state without duplicating a message', async () => {
  const s = scenario();
  await s.decide('accepted');
  await Promise.all([s.send('ben','First'), s.send('ben','Second'), s.send('ada','Hello')]);
  const state = s.state();
  assert.ok(state.retries >= 1);
  assert.equal(state.mentorUnread, 2);
  assert.equal(state.menteeUnread, 1);
  assert.deepEqual(state.messages.map(m => m.text).sort(), ['First','Hello','Second']);
  assert.equal(state.lastMessage, state.messages.at(-1).text);
});
test('competing decisions cannot open two conversations', async () => {
  const s = scenario();
  const results = await Promise.allSettled([s.decide('accepted'), s.decide('declined')]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(s.state().messages.length, 0);
});
test('a message arriving during a read survives a receipt for the previous message', async () => {
  const s = scenario();
  await s.decide('accepted');
  await s.send('ben', 'First');
  const visible = s.state().lastMessageId;
  await Promise.all([s.send('ben','Second'), s.read('ada',visible)]);
  assert.ok(s.state().mentorUnread > 0);
  await s.read('ada',s.state().lastMessageId);
  assert.equal(s.state().mentorUnread, 0);
});

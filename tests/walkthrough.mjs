import { scenario } from './scenario.mjs';
import { rankMentors } from '../src/lib/matching.js';

const goal = process.argv.slice(2).join(' ') || 'I want to learn React Native and Firebase';
const mentors = [
  { name: 'Ada', skills: ['React Native', 'Firebase'], field: 'Software Engineering' },
  { name: 'Lena', skills: ['Figma', 'User research'], field: 'UI/UX Design' },
  { name: 'Jo', skills: ['JavaScript'], bio: 'I teach React Native to new developers.' },
];
console.log('1. Try a goal against three fictional profiles. No network calls.');
console.log(goal);
console.table(rankMentors(mentors, goal).map(({ name, reason, score }) => ({ name, reason, score })));
console.log('2. In a separate example, Ben requests Ada. Can he send a message yet?');
const s = scenario();
try { await s.send('ben', 'Hello'); } catch (err) { console.log('Blocked.', err.message); }
console.log('3. Ada accepts. The request and room share this ID.', (await s.decide('accepted')).id);
console.log('4. Two messages start at the same time. Predict the unread count.');
await Promise.all([s.send('ben','Hi Ada'),s.send('ben','Could you review my portfolio?')]);
console.table(s.state().messages);
console.log('Transaction retries', s.state().retries, '• unread for Ada', s.state().mentorUnread);
console.log('5. Ada sees the latest message.');
await s.read('ada', s.state().lastMessageId);
console.log('Unread for Ada', s.state().mentorUnread);
console.log('6. A commit fails before either change is applied.');
try { await s.send('ada','Sure!',true); } catch (err) { console.log(err.message); }
console.log('Messages still saved', s.state().messages.length, '• latest preview', s.state().lastMessage);

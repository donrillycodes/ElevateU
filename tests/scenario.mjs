import { decideIn, sendIn, readIn } from '../src/lib/transactions.js';
import { pairId } from '../src/lib/mentorship.js';

// A small teaching model of optimistic retries. No Firebase connection or rule evaluation.
export function scenario() {
  const parent = { id: pairId('ben', 'ada') };
  let data = { status: 'pending', mentorId: 'ada', menteeId: 'ben', mentorName: 'Ada', menteeName: 'Ben' };
  const messages = new Map();
  let version = 0, sequence = 0, retries = 0;
  async function run(callback, abort) {
    for (;;) {
      const before = version;
      const snapshot = { ...data };
      const staged = [];
      const tx = {
        get: async ref => {
          if (ref !== parent) throw new Error('Wrong parent');
          return { data: () => snapshot };
        },
        set: (ref, value) => staged.push(() => messages.set(ref.id, value)),
        update: (ref, patch) => {
          if (ref !== parent) throw new Error('Wrong parent');
          staged.push(() => { data = { ...data, ...patch }; });
        },
      };
      const result = await callback(tx);
      if (abort) throw new Error('Simulated commit failure');
      if (before !== version) { retries++; continue; }
      for (const apply of staged) apply();
      if (staged.length) version++;
      return result;
    }
  }
  return {
    decide: (status, uid = 'ada') => run(tx => decideIn(tx, parent, uid, status, version + 1)),
    send(uid, text, abort = false) {
      const message = { id: 'message-' + ++sequence };
      return run(async tx => {
        const pair = (await tx.get(parent)).data();
        sendIn(tx, pair, parent, message, uid, text, version + 1);
      }, abort);
    },
    read: (uid, id) => run(tx => readIn(tx, parent, uid, id)),
    state: () => ({ ...data, retries, messages: [...messages.values()] }),
  };
}

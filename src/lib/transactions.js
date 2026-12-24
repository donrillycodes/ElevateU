import { decisionFor, readFields, sendFields } from './mentorship.js';

// A transaction callback can run repeatedly. Keep navigation, notifications
// and message ID creation outside it so a retry has no visible side effects.
export async function decideIn(tx, parent, uid, status, now) {
  const pair = (await tx.get(parent)).data();
  if (decisionFor(pair, uid, status)) tx.update(parent, { status, decidedAt: now });
  return { ...pair, status, id: parent.id };
}

// Both writes share a commit. A server increment handles concurrent senders.
export function sendIn(batch, pair, parent, message, uid, text, now, unreadIncrement) {
  const fields = sendFields(pair, uid, text, message.id, now, unreadIncrement);
  batch.set(message, fields.message);
  batch.update(parent, fields.preview);
}

export async function readIn(tx, parent, uid, visibleId) {
  const pair = (await tx.get(parent)).data();
  const patch = readFields(pair, uid, visibleId);
  if (patch) tx.update(parent, patch);
}

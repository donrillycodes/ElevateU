// A transparent baseline for evaluating future semantic ranking.
// A skill phrase carries more evidence than a word in a biography.
function words(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();
}
const stop = new Set('i am a to for my and on in the an with at want help need how me learn mentor from into'.split(' '));
export function rankMentors(mentors, goal) {
  const phrase = ' ' + words(goal) + ' ';
  const terms = [...new Set(words(goal).split(' ').filter(w => w && !stop.has(w)))];
  if (!terms.length) return [];
  return mentors.map(mentor => {
    const skills = [...new Set((mentor.skills || []).map(words).filter(Boolean))];
    const matches = value => terms.filter(term => words(value).split(' ').includes(term));
    const exact = skills.filter(skill => phrase.includes(' ' + skill + ' '));
    const keywords = matches(skills.join(' '));
    const specialty = matches((mentor.field || '') + ' ' + (mentor.title || ''));
    const bio = matches(mentor.bio);
    const score = exact.length * 6 + keywords.length * 3 + specialty.length * 2 + bio.length;
    const reason = exact.length || keywords.length
      ? 'Skills in common · ' + (exact.length ? exact : keywords).join(', ')
      : specialty.length ? 'Field or title · ' + specialty.join(', ') : 'Bio mentions · ' + bio.join(', ');
    return { ...mentor, score, reason };
  }).filter(m => m.score > 0).sort((a,b) => b.score - a.score || a.name.localeCompare(b.name));
}

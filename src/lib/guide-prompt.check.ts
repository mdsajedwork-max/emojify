// Run: node src/lib/guide-prompt.check.ts
import assert from 'node:assert/strict';
import { guidePrompt } from './guide-prompt.ts';

const full = guidePrompt({
	name: 'Star Wars',
	about: 'include the LEGO specials',
	start: { name: 'Andor', year: '2022', type: 'tv' },
	known: ['A New Hope (1977)'],
	feedback: 'missing the Clone Wars'
});
for (const h of ['ROLE', 'FRANCHISE', 'USER RULES (these override', 'RESEARCH', 'INCLUDE', 'EXCLUDE', 'CHECKLIST', 'ALREADY HAVE', 'FEEDBACK', 'OUTPUT'])
	assert.ok(full.includes(h), h);
assert.ok(full.includes('"include the LEGO specials"'));
assert.ok(full.includes('"Andor" (2022), a series'));
assert.ok(full.includes('A New Hope (1977)'));
assert.ok(full.includes('fan wiki'));
assert.ok(!/up to \d+/i.test(full), 'no length cap');
// user rules come before the defaults they override
assert.ok(full.indexOf('USER RULES') < full.indexOf('EXCLUDE'));

const bare = guidePrompt({ name: 'Dune' });
for (const h of ['USER RULES', 'ALREADY HAVE', 'FEEDBACK', 'Example title']) assert.ok(!bare.includes(h), h);

// cuts
const long = guidePrompt({ name: 'X', about: 'a'.repeat(600), feedback: 'b'.repeat(400) });
assert.ok(long.includes('a'.repeat(500)) && !long.includes('a'.repeat(501)));
assert.ok(long.includes('b'.repeat(300)) && !long.includes('b'.repeat(301)));

console.log('guide-prompt.check: ok');

// node --experimental-strip-types src/lib/server/preview-sig.check.ts
import assert from 'node:assert/strict';
import { sign, verify, PREVIEW_TTL } from './preview-sig.ts';

const s = 'secret';
const items = [{ type: 'movie', id: 1, name: 'A', revenue: 5 }, { type: 'tv', id: 2, name: 'B' }];
const now = 1_000_000;
const p = sign(s, items, now);
assert.deepEqual(verify(s, p, now + 10), items); // round trip
assert.deepEqual(verify(s, [p[1]], now), [items[1]]); // a subset (unticked titles) is fine
const later = sign(s, [{ type: 'movie', id: 9, name: 'C' }], now + 5000);
assert.deepEqual(verify(s, [p[0], later[0]], now + 6000), [items[0], { type: 'movie', id: 9, name: 'C' }]); // two previews
assert.equal(verify(s, [{ ...p[0], revenue: 9 }], now), null); // altered
assert.equal(verify(s, [{ ...p[0], extra: 1 }], now), null); // field added
assert.equal(verify(s, [{ ...p[0], exp: p[0].exp + 1 }], now), null); // exp changed
assert.equal(verify(s, p, now + PREVIEW_TTL + 1), null); // expired
assert.equal(verify('other', p, now), null); // another key
assert.equal(verify(s, [{ type: 'movie', id: 3 }], now), null); // unsigned
console.log('preview-sig ok');

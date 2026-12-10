// Run: node src/lib/export.check.ts
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, toCsv, toRows, toXlsx, HEADERS } from './export.ts';

assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);

const items = [
	{ id: 1, type: 'tv', kind: 'Anime', name: 'A "quoted", name', year: '2020', rating: 8.1, backdrop: null, poster: null, status: 'watched', folders: ['f1', 'gone'], review: { rating: 9, note: 'line1\nline2 🤯' } },
	{ id: 2, type: 'movie', kind: 'Movie', name: '<Tom & Jerry>', year: '', rating: 0, backdrop: null, poster: null, status: 'planning', folders: [] }
] as never[];
const rows = toRows(items, [{ id: 'f1', name: 'Faves', emoji: '⭐', public: false }]);
assert.deepEqual(rows[0].slice(3, 7), ['Watched', 9, 'line1\nline2 🤯', 'Faves']);
assert.equal(rows[1][9], 'https://www.themoviedb.org/movie/2');

const csv = toCsv(rows);
assert.ok(csv.startsWith('﻿Name,'));
assert.ok(csv.includes('"A ""quoted"", name"') && csv.includes('"line1\nline2 🤯"'));

// the .xlsx must be a valid zip whose sheet holds escaped text
const dir = mkdtempSync(join(tmpdir(), 'xlsx-'));
const file = join(dir, 'l.xlsx');
writeFileSync(file, toXlsx(rows));
const py = `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(z.read('xl/worksheets/sheet1.xml').decode())`;
const sheet = execFileSync('python', ['-c', py, file], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
assert.ok(sheet.includes('&lt;Tom &amp; Jerry&gt;') && sheet.includes(`<t xml:space="preserve">${HEADERS[0]}</t>`) && sheet.includes('<v>9</v>'));
console.log('export ok');

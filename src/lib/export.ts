// Download My List as CSV, Excel (.xlsx) or JSON. Pure: no Firestore or Svelte state, so the check runs in node.
// ponytail: hand-rolled store-only zip for .xlsx (no compression); add a zip lib if files ever get large.
import type { Folder, Saved } from './list.svelte';

const STATUS: Record<string, string> = { planning: 'Planning to watch', ongoing: 'Ongoing', watched: 'Watched', dropped: 'Dropped' };
export const HEADERS = ['Name', 'Kind', 'Year', 'Status', 'My rating (1-10)', 'My note', 'Folders', 'Seasons watched', 'TMDB rating', 'TMDB link'];

export function toRows(items: Saved[], folders: Folder[]): (string | number)[][] {
	const name = (id: string) => folders.find((f) => f.id === id)?.name ?? '';
	return items.map((s) => [
		s.name,
		s.kind,
		s.year,
		STATUS[s.status] ?? s.status,
		s.review?.rating ?? '',
		s.review?.note ?? '',
		s.folders.map(name).filter(Boolean).join(', '),
		s.seen ?? (s.seasons?.filter((n) => n > 0).join(', ') || ''),
		s.rating || '',
		`https://www.themoviedb.org/${s.type}/${s.id}`
	]);
}

export const toJson = (items: Saved[], folders: Folder[]) => JSON.stringify({ exported: new Date().toISOString(), folders, items }, null, 2);

export function toCsv(rows: (string | number)[][]): string {
	const cell = (v: string | number) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
	// BOM so Excel reads UTF-8 (emoji, accents) correctly
	return '﻿' + [HEADERS, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const col = (i: number): string => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

export function toXlsx(rows: (string | number)[][]): Uint8Array {
	const sheet = [HEADERS, ...rows]
		.map((r, y) => `<row r="${y + 1}">${r
			.map((v, x) => {
				const ref = `${col(x)}${y + 1}`;
				return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : v === '' ? '' : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
			})
			.join('')}</row>`)
		.join('');
	const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
	const ns = 'http://schemas.openxmlformats.org';
	return zip({
		'[Content_Types].xml': `${xml}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
		'_rels/.rels': `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
		'xl/workbook.xml': `${xml}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="My List" sheetId="1" r:id="rId1"/></sheets></workbook>`,
		'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
		'xl/worksheets/sheet1.xml': `${xml}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${sheet}</sheetData></worksheet>`
	});
}

const CRC = Array.from({ length: 256 }, (_, n) => {
	for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
	return n >>> 0;
});
export const crc32 = (b: Uint8Array) => {
	let c = ~0;
	for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
	return ~c >>> 0;
};

/** A zip with no compression (method 0). */
function zip(files: Record<string, string>): Uint8Array {
	const enc = new TextEncoder();
	const parts: Uint8Array[] = [];
	const central: Uint8Array[] = [];
	let offset = 0;
	for (const [path, text] of Object.entries(files)) {
		const name = enc.encode(path);
		const data = enc.encode(text);
		const crc = crc32(data);
		const head = (sig: number, extra: number) => {
			const h = new DataView(new ArrayBuffer(extra));
			h.setUint32(0, sig, true);
			return h;
		};
		const local = head(0x04034b50, 30);
		local.setUint16(4, 20, true);
		local.setUint32(14, crc, true);
		local.setUint32(18, data.length, true);
		local.setUint32(22, data.length, true);
		local.setUint16(26, name.length, true);
		const cen = head(0x02014b50, 46);
		cen.setUint16(4, 20, true);
		cen.setUint16(6, 20, true);
		cen.setUint32(16, crc, true);
		cen.setUint32(20, data.length, true);
		cen.setUint32(24, data.length, true);
		cen.setUint16(28, name.length, true);
		cen.setUint32(42, offset, true);
		parts.push(new Uint8Array(local.buffer), name, data);
		central.push(new Uint8Array(cen.buffer), name);
		offset += 30 + name.length + data.length;
	}
	const size = central.reduce((n, b) => n + b.length, 0);
	const end = new DataView(new ArrayBuffer(22));
	end.setUint32(0, 0x06054b50, true);
	end.setUint16(8, Object.keys(files).length, true);
	end.setUint16(10, Object.keys(files).length, true);
	end.setUint32(12, size, true);
	end.setUint32(16, offset, true);
	const all = [...parts, ...central, new Uint8Array(end.buffer)];
	const out = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
	let at = 0;
	for (const b of all) out.set(b, (at += b.length) - b.length);
	return out;
}

export function download(name: string, data: string | Uint8Array, type: string) {
	const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	document.body.append(a);
	a.click();
	a.remove();
	// freeing the URL too soon cuts the file off mid-download on some browsers (mobile)
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// get-frames.mjs — Dipakai job "meta" di GitHub Actions.
// Membaca metadata komposisi target lewat @remotion/renderer getCompositions,
// lalu membagi durationInFrames menjadi N rentang frame yang berurutan dan
// menuliskannya sebagai JSON satu baris ke stdout (untuk $GITHUB_OUTPUT).
//
// Pakai:
//   node scripts/get-frames.mjs <compositionId> <chunkCount>
// Contoh keluaran:
//   {"frames":1793,"chunks":[{"index":0,"start":0,"end":224}, ...]}
//
// Catatan: getCompositions() butuh URL bundle yang sudah jadi, jadi entry
// point di-bundle dulu lewat @remotion/bundler. Bundle mengevaluasi
// calculateMetadata bila ada, jadi angka frame yang keluar adalah angka
// final yang sama dengan yang dirender CLI.

import {bundle} from '@remotion/bundler';
import {ensureBrowser, getCompositions} from '@remotion/renderer';

const compositionId = process.argv[2];
const chunkCount = Number(process.argv[3] ?? '8');

if (!compositionId) {
  console.error('Wajib: node scripts/get-frames.mjs <compositionId> [chunkCount]');
  process.exit(1);
}
if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 20) {
  console.error('chunkCount harus bilangan bulat 1..20.');
  process.exit(1);
}

const entryPoint = 'src/index.js';

await ensureBrowser();
const serveUrl = await bundle({entryPoint});
const compositions = await getCompositions(serveUrl, {
  inputProps: {},
});

const comp = compositions.find((c) => c.id === compositionId);
if (!comp) {
  const ids = compositions.map((c) => c.id).join(', ');
  console.error(`Komposisi "${compositionId}" tidak ditemukan. Tersedia: ${ids}`);
  process.exit(1);
}

const total = comp.durationInFrames;
const per = Math.ceil(total / chunkCount);
const chunks = [];
for (let start = 0, index = 0; start < total; start += per, index++) {
  chunks.push({index, start, end: Math.min(start + per, total) - 1});
}

process.stdout.write(JSON.stringify({frames: total, chunks}) + '\n');

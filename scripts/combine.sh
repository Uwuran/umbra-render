#!/usr/bin/env bash
# combine.sh — Menggabungkan chunk .ts hasil render terdistribusi menjadi
# satu MP4 final.
#
# Metode: ffmpeg concat demuxer + video stream COPY + audio di-encode ulang
# ke AAC. Dipilih karena:
#   - Chunk dirender dengan codec h264-ts: semua chunk memakai parameter
#     encoder yang identik (resolusi, fps, CRF sama), dan format MPEG-TS
#     memang dirancang untuk disambung — jadi video tidak perlu di-encode
#     ulang (cepat, tanpa kehilangan kualitas generasi kedua).
#   - Audio TS dari Remotion memakai codec yang tidak selalu cocok langsung
#     di kontainer MP4, jadi hanya audio yang di-encode ulang ke AAC 192k.
#   - Urutan chunk TIDAK mengandalkan urutan unduhan artifact: daftar concat
#     dibangun dari nama file chunk-<index>.ts yang diurutkan secara numerik.
#
# Pakai:
#   ./scripts/combine.sh <dir-chunk> <file-mp4-keluaran>
set -euo pipefail

CHUNK_DIR="${1:-}"
OUT="${2:-}"

if [ -z "$CHUNK_DIR" ] || [ -z "$OUT" ]; then
  echo "Pakai: ./scripts/combine.sh <dir-chunk> <file-mp4-keluaran>" >&2
  exit 1
fi
if [ ! -d "$CHUNK_DIR" ]; then
  echo "Direktori chunk tidak ada: $CHUNK_DIR" >&2
  exit 1
fi

LIST="$(mktemp)"
trap 'rm -f "$LIST"' EXIT

# Kumpulkan chunk-*.ts, urutkan berdasarkan angka indeks pada nama file.
# Nama file wajib berbentuk chunk-<index>.ts (diunggah job render-chunk).
found=0
while IFS= read -r f; do
  echo "file '$(cd "$(dirname "$f")" && pwd)/$(basename "$f")'" >> "$LIST"
  found=$((found + 1))
done < <(find "$CHUNK_DIR" -name 'chunk-*.ts' -type f | sort -t- -k2 -n)

if [ "$found" -eq 0 ]; then
  echo "Tidak ada file chunk-*.ts di $CHUNK_DIR" >&2
  exit 1
fi

# Pastikan indeks berurutan tanpa celah: 0,1,2,...,(found-1).
expected=0
while IFS= read -r f; do
  base="$(basename "$f")"
  idx="${base#chunk-}"
  idx="${idx%.ts}"
  if [ "$idx" != "$expected" ]; then
    echo "Indeks chunk tidak berurutan: diharapkan chunk-$expected.ts, ditemukan $base" >&2
    exit 1
  fi
  expected=$((expected + 1))
done < <(find "$CHUNK_DIR" -name 'chunk-*.ts' -type f | sort -t- -k2 -n)

mkdir -p "$(dirname "$OUT")"
echo "Menggabungkan $found chunk -> $OUT"
ffmpeg -y -f concat -safe 0 -i "$LIST" \
  -map 0:v:0 -map 0:a? \
  -c:v copy -c:a aac -b:a 192k \
  -movflags +faststart \
  "$OUT"
echo "Selesai: $OUT"

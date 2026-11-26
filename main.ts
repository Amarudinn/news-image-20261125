import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MAX_BYTES = 1048576;
const MAX_DIM = 1024;

function parseImageDimensions(buf: Buffer): { format: 'png' | 'jpeg'; width: number; height: number } | null {
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length >= 24 && buf.subarray(0, 8).equals(pngSig) && buf.subarray(12, 16).toString('ascii') === 'IHDR') {
    return { format: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc2) {
        return { format: 'jpeg', width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5) };
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
  }
  return null;
}

function main(): void {
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const srcPath = new URL('./entry.png', import.meta.url);
  const dstPath = join(outDir, 'entry.png');

  const size = statSync(srcPath).size;
  if (size <= 0 || size > MAX_BYTES) {
    throw new Error(`Invalid entry size: ${size} bytes (max ${MAX_BYTES})`);
  }

  const data = readFileSync(srcPath);
  const info = parseImageDimensions(data);
  if (!info) {
    throw new Error('Source entry.png is neither a valid PNG nor JPEG image');
  }
  if (info.width <= 0 || info.height <= 0 || info.width > MAX_DIM || info.height > MAX_DIM) {
    throw new Error(`Image dimensions out of bounds: ${info.width}x${info.height}`);
  }

  mkdirSync(outDir, { recursive: true });
  copyFileSync(srcPath, dstPath);
}

main();

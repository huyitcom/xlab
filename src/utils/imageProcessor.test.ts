import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPixelColorAndSharpen,
  injectJpegDpiMetadata,
  readJpegDpiMetadata,
} from './imageProcessor';
import { DEFAULT_IMAGE_ADJUSTMENTS } from '../types/studio';

test('applyPixelColorAndSharpen leaves pixels unchanged when adjustments are default', () => {
  const width = 4;
  const height = 4;
  const src = new Uint8ClampedArray(width * height * 4).fill(120);
  const out = applyPixelColorAndSharpen(src, width, height, DEFAULT_IMAGE_ADJUSTMENTS);
  assert.deepEqual(Array.from(out), Array.from(src));
});

test('applyPixelColorAndSharpen increases pixel luminance when brightness > 0', () => {
  const width = 3;
  const height = 3;
  const src = new Uint8ClampedArray(width * height * 4).fill(100);
  const out = applyPixelColorAndSharpen(src, width, height, {
    ...DEFAULT_IMAGE_ADJUSTMENTS,
    brightness: 50,
  });
  assert.ok(out[0] > 100, 'Red channel should increase with positive brightness');
  assert.ok(out[1] > 100, 'Green channel should increase with positive brightness');
  assert.ok(out[2] > 100, 'Blue channel should increase with positive brightness');
});

test('applyPixelColorAndSharpen applies 3x3 convolution sharpen filter accentuating center edges', () => {
  const width = 3;
  const height = 3;
  const src = new Uint8ClampedArray(width * height * 4).fill(80);
  // Make center pixel (1,1) brighter than neighbors (edge impulse)
  const centerIdx = (1 * width + 1) * 4;
  src[centerIdx] = 160;
  src[centerIdx + 1] = 160;
  src[centerIdx + 2] = 160;

  const out = applyPixelColorAndSharpen(src, width, height, {
    ...DEFAULT_IMAGE_ADJUSTMENTS,
    sharpness: 60,
  });

  assert.ok(
    out[centerIdx] > 160,
    `Expected sharpened center pixel (${out[centerIdx]}) to be accentuated above 160`
  );
});

test('injectJpegDpiMetadata writes valid 300 DPI into both JFIF APP0 and EXIF APP1 while preserving APP2 ICC and JPEG payload', () => {
  // Synthetic Chromium-style JPEG: SOI + 72/unitless APP0 + dummy APP2 (ICC) + DQT + EOI
  const mockChromiumJpeg = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe0, 0x00, 0x10, // APP0 len=16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, 0x00, // units = 0 (no DPI -> Photoshop falls back to 72)
    0x00, 0x01, 0x00, 0x01, // 1x1 aspect
    0x00, 0x00,
    0xff, 0xe2, 0x00, 0x06, 0x49, 0x43, 0x43, 0x00, // APP2 ICC marker (must be preserved)
    0xff, 0xdb, 0x00, 0x04, 0x00, 0x01, // DQT
    0xff, 0xd9, // EOI
  ]);

  const tagged = injectJpegDpiMetadata(mockChromiumJpeg, 300);

  // Verify SOI & EOI intact
  assert.equal(tagged[0], 0xff);
  assert.equal(tagged[1], 0xd8);
  assert.equal(tagged[tagged.length - 2], 0xff);
  assert.equal(tagged[tagged.length - 1], 0xd9);

  // Verify parsed DPI metadata matches 300 DPI in BOTH JFIF and EXIF
  const meta = readJpegDpiMetadata(tagged);
  assert.equal(meta.jfifUnits, 1);
  assert.equal(meta.jfifX, 300);
  assert.equal(meta.jfifY, 300);
  assert.equal(meta.exifX, 300);
  assert.equal(meta.exifY, 300);
  assert.equal(meta.exifUnit, 2);

  // Verify APP2 ICC segment was preserved intact
  const hasApp2 = tagged.some(
    (b, idx) =>
      b === 0xff &&
      tagged[idx + 1] === 0xe2 &&
      tagged[idx + 4] === 0x49 &&
      tagged[idx + 5] === 0x43
  );
  assert.ok(hasApp2, 'Expected APP2 ICC profile segment to be preserved');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPhotoOffsetsToPreventWhiteGaps,
  computeCutGuides,
  computeRotatedCoverDrawSize,
  computeSmartGuidesAndSnap,
  countAssetUsageAcrossPages,
  createFrameForDroppedAsset,
  distributePhotosAcrossPages,
  generatePresetElements,
  getAutoRotationForFrame,
  getPresetsGroupedBySize,
  LAYOUT_PRESETS,
  mmToPx300Dpi,
  PRESET_SIZE_GROUPS,
  roundMm,
  syncPhotoRotationAndClampOnResize,
} from './layoutMath';
import { DEFAULT_IMAGE_ADJUSTMENTS, StudioElement, StudioPage } from '../types/studio';

test('mmToPx300Dpi converts A4 (210x297mm) to exact 2480x3508px at 300 DPI', () => {
  assert.equal(mmToPx300Dpi(210), 2480);
  assert.equal(mmToPx300Dpi(297), 3508);
  assert.equal(mmToPx300Dpi(100), 1181);
  assert.equal(mmToPx300Dpi(150), 1772);
});

test('generatePresetElements creates Polaroid 6x9cm frames (60x90mm) on A4', () => {
  const elements = generatePresetElements('polaroid-6x9', 210, 297);
  assert.ok(elements.length >= 6, 'Should fit at least 6 Polaroid 60x90mm frames on A4');
  for (const el of elements) {
    assert.equal(el.type, 'polaroid-frame');
    assert.equal(el.widthMm, 60);
    assert.equal(el.heightMm, 90);
    assert.equal(el.polaroidPaddingBottomMm, 16);
  }
});

test('generatePresetElements creates 18x13cm landscape frames (180x130mm) on A4', () => {
  const borderless = generatePresetElements('standard-18x13-borderless', 210, 297);
  assert.equal(borderless.length, 2, 'Should fit 2 frames of 180x130mm vertically on A4');
  for (const el of borderless) {
    assert.equal(el.widthMm, 180);
    assert.equal(el.heightMm, 130);
    assert.equal(el.borderWidthMm, 0);
  }

  const bordered = generatePresetElements('standard-18x13-bordered', 210, 297);
  assert.equal(bordered.length, 2);
  assert.equal(bordered[0].borderWidthMm, 3);
});

test('getAutoRotationForFrame rotates photos -90 deg bidirectionally whenever photo orientation mismatches frame orientation', () => {
  // Portrait photo in landscape frames -> -90
  assert.equal(getAutoRotationForFrame(900, 1200, 180, 130), -90);
  assert.equal(getAutoRotationForFrame(900, 1200, 150, 100), -90);
  assert.equal(getAutoRotationForFrame(900, 1200, 90, 60), -90);
  assert.equal(getAutoRotationForFrame(900, 1200, 75, 50), -90);

  // Landscape photo in portrait frames (Polaroid 6x9 inner slot 52x70, 6x9cm 60x90) -> -90
  assert.equal(getAutoRotationForFrame(1600, 1200, 52, 70), -90);
  assert.equal(getAutoRotationForFrame(1500, 1000, 60, 90), -90);

  // Matching orientation -> 0
  assert.equal(getAutoRotationForFrame(1600, 1200, 180, 130), 0);
  assert.equal(getAutoRotationForFrame(900, 1200, 60, 90), 0);

  // Square photo or square frame -> 0
  assert.equal(getAutoRotationForFrame(1000, 1000, 180, 130), 0);
  assert.equal(getAutoRotationForFrame(1000, 1000, 52, 70), 0);
  assert.equal(getAutoRotationForFrame(1600, 1200, 55, 55), 0);
});

test('syncPhotoRotationAndClampOnResize auto-rotates -90 deg bidirectionally when frame orientation flips across photo orientation', () => {
  const portraitFrame: StudioElement = {
    id: 'rect_1',
    type: 'rect-frame',
    xMm: 10,
    yMm: 10,
    widthMm: 60,
    heightMm: 90,
    rotation: 0,
    borderWidthMm: 2,
    borderColor: '#ffffff',
    imageId: 'portrait_img',
    imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
  };
  const resizedLandscape: StudioElement = {
    ...portraitFrame,
    widthMm: 150,
    heightMm: 100,
  };
  const adjLandscape = syncPhotoRotationAndClampOnResize(
    portraitFrame,
    resizedLandscape,
    900,
    1200
  );
  assert.equal(adjLandscape.rotation, -90);

  // Resizing back to portrait restores rotation to 0 deg
  const backToPortrait: StudioElement = {
    ...resizedLandscape,
    widthMm: 60,
    heightMm: 90,
    imageAdjustments: adjLandscape,
  };
  const adjPortrait = syncPhotoRotationAndClampOnResize(
    { ...resizedLandscape, imageAdjustments: adjLandscape },
    backToPortrait,
    900,
    1200
  );
  assert.equal(adjPortrait.rotation, 0);

  // Landscape photo inside landscape frame -> resized to portrait frame -> auto-rotates -90 deg
  const landscapeFrame: StudioElement = {
    ...portraitFrame,
    id: 'rect_2',
    widthMm: 150,
    heightMm: 100,
    imageId: 'landscape_img',
    imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
  };
  const resizedToPortrait: StudioElement = {
    ...landscapeFrame,
    widthMm: 60,
    heightMm: 90,
  };
  const adjLandscapeInPortrait = syncPhotoRotationAndClampOnResize(
    landscapeFrame,
    resizedToPortrait,
    1500,
    1000
  );
  assert.equal(adjLandscapeInPortrait.rotation, -90);

  // Resizing back to landscape restores rotation to 0 deg
  const backToLandscape: StudioElement = {
    ...resizedToPortrait,
    widthMm: 150,
    heightMm: 100,
    imageAdjustments: adjLandscapeInPortrait,
  };
  const adjRestoredLandscape = syncPhotoRotationAndClampOnResize(
    { ...resizedToPortrait, imageAdjustments: adjLandscapeInPortrait },
    backToLandscape,
    1500,
    1000
  );
  assert.equal(adjRestoredLandscape.rotation, 0);
});

test('computeRotatedCoverDrawSize fits a rotated -90 deg portrait image cleanly inside 180x130 frame', () => {
  const fit = computeRotatedCoverDrawSize(1300, 1800, 180, 130, -90);
  assert.ok(Math.abs(fit.baseDrawW - 130) < 0.001);
  assert.ok(Math.abs(fit.baseDrawH - 180) < 0.001);
});

test('clampPhotoOffsetsToPreventWhiteGaps locks excessive panning to prevent white edges at 0 and -90 deg', () => {
  // Exact 1:1 fit at -90 deg (1300x1800 portrait in 180x130 landscape) -> at scale=1, zero pan slack
  const exactFit = clampPhotoOffsetsToPreventWhiteGaps(1300, 1800, 180, 130, {
    scale: 1,
    rotation: -90,
    offsetX: 80,
    offsetY: -80,
  });
  assert.equal(exactFit.offsetX, 0);
  assert.equal(exactFit.offsetY, 0);

  // Portrait 900x1200 rotated -90 deg in 180x130 -> rotated aspect is 4:3 (1.333) vs 180/130 (1.3846)
  // Vertical cover overhang allows slight vertical pan, horizontal pan must stay strictly 0 at scale=1
  const rotated3x4 = clampPhotoOffsetsToPreventWhiteGaps(900, 1200, 180, 130, {
    scale: 1,
    rotation: -90,
    offsetX: 100,
    offsetY: 100,
  });
  assert.equal(rotated3x4.offsetX, 0);
  assert.ok(rotated3x4.offsetY > 0 && rotated3x4.offsetY < 5, `Expected small vertical slack, got ${rotated3x4.offsetY}`);

  // At scale=2, panning is bounded cleanly to +/-50% along the exact-fit axis
  const zoomed = clampPhotoOffsetsToPreventWhiteGaps(1300, 1800, 180, 130, {
    scale: 2,
    rotation: -90,
    offsetX: 120,
    offsetY: -120,
  });
  assert.equal(zoomed.offsetX, 50);
  assert.equal(zoomed.offsetY, -50);
});

test('distributePhotosAcrossPages fills empty frames sequentially, auto-rotates portrait in 18x13cm, and auto-creates pages when overflowing', () => {
  const initialElements = generatePresetElements('polaroid-6x9', 210, 297); // 9 frames on A4 (3x3)
  const frameCountPerPage = initialElements.length;
  const page1: StudioPage = {
    id: 'page_1',
    name: 'Trang 1',
    presetApplied: 'polaroid-6x9',
    elements: initialElements,
  };

  // Upload 20 photos onto a page that has 9 frames -> should fill Page 1 (9), create Page 2 (9), and create Page 3 (2)
  const twentyAssets = Array.from({ length: 20 }, (_, i) => `asset_${i + 1}`);
  const result = distributePhotosAcrossPages(
    [page1],
    0,
    initialElements[0].id,
    twentyAssets
  );

  assert.equal(result.assignedCount, 20);
  assert.equal(result.pages.length, Math.ceil(20 / frameCountPerPage));
  assert.equal(result.pagesCreated, Math.ceil(20 / frameCountPerPage) - 1);
  assert.equal(result.pages[0].elements[0].imageId, 'asset_1');
  assert.equal(result.pages[1].elements[0].imageId, `asset_${frameCountPerPage + 1}`);

  // Test auto-rotation on 18x13cm landscape frames
  const page18x13: StudioPage = {
    id: 'page_18x13',
    name: 'Trang 18x13',
    presetApplied: 'standard-18x13-borderless',
    elements: generatePresetElements('standard-18x13-borderless', 210, 297),
  };
  const dist18x13 = distributePhotosAcrossPages(
    [page18x13],
    0,
    null,
    ['portrait_img', 'landscape_img'],
    {
      portrait_img: { widthPx: 900, heightPx: 1200 },
      landscape_img: { widthPx: 1600, heightPx: 1200 },
    }
  );
  assert.equal(dist18x13.pages[0].elements[0].imageAdjustments.rotation, -90);
  assert.equal(dist18x13.pages[0].elements[1].imageAdjustments.rotation, 0);

  // Test auto-rotation on portrait Polaroid 6x9cm frames (landscape photo rotates -90, portrait stays 0)
  const pagePolaroid: StudioPage = {
    id: 'page_polaroid',
    name: 'Trang Polaroid',
    presetApplied: 'polaroid-6x9',
    elements: generatePresetElements('polaroid-6x9', 210, 297),
  };
  const distPolaroid = distributePhotosAcrossPages(
    [pagePolaroid],
    0,
    null,
    ['landscape_img', 'portrait_img'],
    {
      landscape_img: { widthPx: 1500, heightPx: 1000 },
      portrait_img: { widthPx: 900, heightPx: 1200 },
    }
  );
  assert.equal(distPolaroid.pages[0].elements[0].imageAdjustments.rotation, -90);
  assert.equal(distPolaroid.pages[0].elements[1].imageAdjustments.rotation, 0);
});

test('computeSmartGuidesAndSnap snaps frame to page center and computes distance mm to neighbor', () => {
  const movingBox = {
    id: 'box_2',
    xMm: 74.2, // close to center of A4 width (210/2 - 60/2 = 75mm)
    yMm: 20,
    widthMm: 60,
    heightMm: 90,
  };
  const neighborBox = {
    id: 'box_1',
    xMm: 10,
    yMm: 20,
    widthMm: 50,
    heightMm: 90,
  };

  const snapResult = computeSmartGuidesAndSnap(movingBox, [neighborBox], 210, 297, 2.0);
  assert.equal(snapResult.snappedXMm, 75);
  assert.ok(snapResult.guides.some((g) => g.type === 'vertical' && g.positionMm === 105));
  assert.ok(
    snapResult.distances.some(
      (d) => d.orientation === 'horizontal' && roundMm(d.distanceMm) === 15 // 75 - (10 + 50) = 15mm
    )
  );
});

test('createFrameForDroppedAsset preserves aspect ratio and clamps inside paper bounds', () => {
  const frame = createFrameForDroppedAsset(
    { id: 'photo_1', name: 'bien-hoang-hon.jpg', widthPx: 1600, heightPx: 1200 },
    205, // near right edge of A4 (210mm)
    5,   // near top edge of A4
    210,
    297
  );

  assert.equal(frame.imageId, 'photo_1');
  assert.equal(frame.widthMm, 80);
  assert.equal(frame.heightMm, 60);
  assert.ok(frame.xMm >= 2 && frame.xMm + frame.widthMm <= 208);
  assert.ok(frame.yMm >= 2 && frame.yMm + frame.heightMm <= 295);
});

test('countAssetUsageAcrossPages tallies photo usage accurately across multiple pages', () => {
  const elements1 = generatePresetElements('polaroid-6x9', 210, 297);
  elements1[0].imageId = 'img_a';
  elements1[1].imageId = 'img_b';
  const elements2 = generatePresetElements('polaroid-6x9', 210, 297);
  elements2[0].imageId = 'img_a';

  const usage = countAssetUsageAcrossPages([
    { id: 'p1', name: 'Trang 1', elements: elements1 },
    { id: 'p2', name: 'Trang 2', elements: elements2 },
  ]);

  assert.equal(usage.img_a, 2);
  assert.equal(usage.img_b, 1);
});

test('computeCutGuides supports off, single (shared midpoint grid), and double (per-frame outlines) modes', () => {
  const polaroidElements = generatePresetElements('polaroid-6x9', 210, 297);
  const textEl = {
    id: 'txt_1',
    type: 'text' as const,
    xMm: 20,
    yMm: 10,
    widthMm: 80,
    heightMm: 10,
    rotation: 0,
    borderWidthMm: 0,
    borderColor: '#000',
    text: 'Ghi chú',
    imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
  };
  const circleEl = {
    id: 'circle_1',
    type: 'circle-frame' as const,
    xMm: 10,
    yMm: 10,
    widthMm: 40,
    heightMm: 40,
    rotation: 15,
    borderWidthMm: 1,
    borderColor: '#fff',
    imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
  };

  // 1. Mode 'off' produces no guides
  const offGuides = computeCutGuides([...polaroidElements, textEl], 210, 297, 'off');
  assert.equal(offGuides.outlines.length, 0);
  assert.equal(offGuides.lines.length, 0);
  assert.equal(offGuides.marginTicks.length, 0);

  // 2. Mode 'single' produces 4 vertical + 4 horizontal shared midpoint lines (8 total) and 16 margin ticks for 3x3 Polaroid
  const singleGuides = computeCutGuides([...polaroidElements, textEl, circleEl], 210, 297, 'single');
  assert.equal(singleGuides.lines.length, 8);
  assert.equal(singleGuides.marginTicks.length, 16);
  // Circle frame still gets its circular outline even in single mode; text excluded
  assert.equal(singleGuides.outlines.length, 1);
  assert.equal(singleGuides.outlines[0].shape, 'circle');

  // 3. Mode 'double' produces per-frame outlines (9 Polaroid + 1 circle = 10) and 24 margin ticks for 3x3 Polaroid
  const doubleGuides = computeCutGuides([...polaroidElements, textEl, circleEl], 210, 297, 'double');
  assert.equal(doubleGuides.outlines.length, polaroidElements.length + 1);
  assert.equal(doubleGuides.lines.length, 0);
  assert.equal(doubleGuides.marginTicks.length, 24);
  assert.equal(doubleGuides.outlines.some((o) => o.id === 'txt_1'), false);

  // Outer margin ticks must never cross inside any Polaroid frame
  for (const tick of [...singleGuides.marginTicks, ...doubleGuides.marginTicks]) {
    for (const frame of polaroidElements) {
      const tickMinX = Math.min(tick.x1Mm, tick.x2Mm);
      const tickMaxX = Math.max(tick.x1Mm, tick.x2Mm);
      const tickMinY = Math.min(tick.y1Mm, tick.y2Mm);
      const tickMaxY = Math.max(tick.y1Mm, tick.y2Mm);
      const overlapsInterior =
        tickMaxX > frame.xMm &&
        tickMinX < frame.xMm + frame.widthMm &&
        tickMaxY > frame.yMm &&
        tickMinY < frame.yMm + frame.heightMm;
      assert.equal(overlapsInterior, false, 'Margin tick must never cross inside a photo frame');
    }
  }
});

test('getPresetsGroupedBySize clusters all presets with distinct colors and supports 9x12cm and 10x15cm variants', () => {
  const allClusters = getPresetsGroupedBySize('all');
  assert.equal(allClusters.length, PRESET_SIZE_GROUPS.length);

  // Every size cluster must have its own distinct color key
  const uniqueColors = new Set(allClusters.map((c) => c.group.color));
  assert.equal(uniqueColors.size, allClusters.length);

  // 8x10 is replaced by 9x12
  assert.equal(
    allClusters.some((c) => (c.group.id as string) === '8x10'),
    false
  );

  const totalGroupedPresets = allClusters.reduce(
    (sum, cluster) => sum + cluster.presets.length,
    0
  );
  assert.equal(totalGroupedPresets, LAYOUT_PRESETS.length);

  const group6x9 = getPresetsGroupedBySize('6x9');
  assert.equal(group6x9.length, 1);
  assert.deepEqual(
    group6x9[0].presets.map((p) => p.id),
    ['polaroid-6x9', 'standard-bordered-6x9', 'standard-borderless-6x9']
  );

  const group9x12 = getPresetsGroupedBySize('9x12');
  assert.equal(group9x12.length, 1);
  assert.deepEqual(
    group9x12[0].presets.map((p) => p.id),
    ['polaroid-9x12', 'standard-bordered-9x12', 'standard-borderless-9x12']
  );

  const polaroid9x12 = generatePresetElements('polaroid-9x12', 210, 297);
  assert.equal(polaroid9x12.length, 4);
  for (const el of polaroid9x12) {
    assert.equal(el.type, 'polaroid-frame');
    assert.equal(el.widthMm, 90);
    assert.equal(el.heightMm, 120);
    assert.equal(el.polaroidPaddingBottomMm, 18);
  }

  const bordered9x12 = generatePresetElements('standard-bordered-9x12', 210, 297);
  assert.equal(bordered9x12.length, 4);
  assert.equal(bordered9x12[0].widthMm, 90);
  assert.equal(bordered9x12[0].heightMm, 120);
  assert.equal(bordered9x12[0].borderWidthMm, 3);

  const borderless9x12 = generatePresetElements('standard-borderless-9x12', 210, 297);
  assert.equal(borderless9x12.length, 4);
  assert.equal(borderless9x12[0].borderWidthMm, 0);

  const group10x15 = getPresetsGroupedBySize('10x15');
  assert.equal(group10x15.length, 1);
  assert.deepEqual(
    group10x15[0].presets.map((p) => p.id),
    ['standard-15x10-borderless', 'standard-15x10-bordered']
  );

  const bordered15x10 = generatePresetElements('standard-15x10-bordered', 210, 297);
  assert.equal(bordered15x10.length, 2);
  for (const el of bordered15x10) {
    assert.equal(el.widthMm, 150);
    assert.equal(el.heightMm, 100);
    assert.equal(el.borderWidthMm, 3);
  }
});




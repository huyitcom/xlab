import {
  CutLineMode,
  DEFAULT_IMAGE_ADJUSTMENTS,
  DistanceGuide,
  ImageAdjustments,
  SmartGuide,
  StudioElement,
  StudioPage,
} from '../types/studio';

/**
 * Chuyển đổi từ milimet (mm) sang pixel ở chuẩn in 300 DPI.
 * Công thức: pixel = Math.round((mm / 25.4) * 300)
 */
export function mmToPx300Dpi(mm: number): number {
  return Math.round((mm / 25.4) * 300);
}

/**
 * Làm tròn kích thước mm đến 0.1mm
 */
export function roundMm(value: number): number {
  return Math.round(value * 10) / 10;
}

let idCounter = 1;
export function createUid(prefix = 'el'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isPhotoFrameElement(el: StudioElement): boolean {
  return (
    el.type === 'rect-frame' ||
    el.type === 'circle-frame' ||
    el.type === 'polaroid-frame'
  );
}

export type PresetSizeGroupId =
  | '6x9'
  | '9x12'
  | '10x15'
  | '13x18'
  | 'photobooth'
  | 'auto-grid';

export type PresetClusterColor =
  | 'sky'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'teal';

export interface PresetSizeGroup {
  id: PresetSizeGroupId;
  shortLabel: string;
  title: string;
  dimensionsLabel: string;
  color: PresetClusterColor;
}

export const PRESET_SIZE_GROUPS: PresetSizeGroup[] = [
  {
    id: '6x9',
    shortLabel: '6×9',
    title: 'Cỡ 6×9 cm',
    dimensionsLabel: '60×90 mm',
    color: 'sky',
  },
  {
    id: '9x12',
    shortLabel: '9×12',
    title: 'Cỡ 9×12 cm',
    dimensionsLabel: '90×120 mm',
    color: 'violet',
  },
  {
    id: '10x15',
    shortLabel: '10×15',
    title: 'Cỡ 10×15 cm (4R)',
    dimensionsLabel: '150×100 mm',
    color: 'emerald',
  },
  {
    id: '13x18',
    shortLabel: '13×18',
    title: 'Cỡ 13×18 cm (5R)',
    dimensionsLabel: '180×130 mm',
    color: 'amber',
  },
  {
    id: 'photobooth',
    shortLabel: 'Photo Booth',
    title: 'Photo Booth',
    dimensionsLabel: 'Dải 3–4 khung',
    color: 'rose',
  },
  {
    id: 'auto-grid',
    shortLabel: 'Tự động',
    title: 'Chia lưới tự động',
    dimensionsLabel: 'Theo khổ giấy',
    color: 'teal',
  },
];

export interface PresetDefinition {
  id: string;
  name: string;
  shortName: string;
  category: 'polaroid' | 'standard' | 'photobooth';
  sizeGroup: PresetSizeGroupId;
  description: string;
  badge: string;
}

export const LAYOUT_PRESETS: PresetDefinition[] = [
  // Cụm 6×9 cm (60×90 mm)
  {
    id: 'polaroid-6x9',
    name: 'Polaroid 6×9 cm chuẩn',
    shortName: 'Polaroid chuẩn',
    category: 'polaroid',
    sizeGroup: '6x9',
    description: 'Viền trắng 4mm và chân Polaroid 16mm phía dưới',
    badge: 'Chân 16mm',
  },
  {
    id: 'standard-bordered-6x9',
    name: 'Ảnh 6×9 cm (Có viền trắng)',
    shortName: 'Có viền trắng',
    category: 'standard',
    sizeGroup: '6x9',
    description: 'Tự xếp tối đa ảnh 60×90mm kèm viền trắng 3mm',
    badge: 'Viền 3mm',
  },
  {
    id: 'standard-borderless-6x9',
    name: 'Ảnh 6×9 cm (Không viền)',
    shortName: 'Không viền',
    category: 'standard',
    sizeGroup: '6x9',
    description: 'Tự xếp tối đa ảnh 60×90mm tràn sát mép để cắt nhanh',
    badge: 'Tràn mép',
  },
  // Cụm 9×12 cm (90×120 mm)
  {
    id: 'polaroid-9x12',
    name: 'Polaroid 9×12 cm',
    shortName: 'Polaroid 9×12',
    category: 'polaroid',
    sizeGroup: '9x12',
    description: '4 ảnh/tờ A4, viền trắng 5mm và chân Polaroid 18mm',
    badge: 'Chân 18mm',
  },
  {
    id: 'standard-bordered-9x12',
    name: 'Ảnh 9×12 cm (Có viền trắng)',
    shortName: 'Có viền trắng',
    category: 'standard',
    sizeGroup: '9x12',
    description: '4 ảnh/tờ A4 cỡ 90×120mm kèm viền trắng 3mm chuẩn tiệm in',
    badge: 'Viền 3mm',
  },
  {
    id: 'standard-borderless-9x12',
    name: 'Ảnh 9×12 cm (Không viền)',
    shortName: 'Không viền',
    category: 'standard',
    sizeGroup: '9x12',
    description: '4 ảnh/tờ A4 cỡ 90×120mm tràn sát mép để cắt nhanh',
    badge: 'Tràn mép',
  },
  // Cụm 10×15 cm (4R · 150×100 mm)
  {
    id: 'standard-15x10-borderless',
    name: 'Ảnh 15×10 cm ngang (Không viền)',
    shortName: 'Không viền (Ngang)',
    category: 'standard',
    sizeGroup: '10x15',
    description: '2 ảnh/tờ A4 nằm ngang tràn sát mép, tự xoay -90°',
    badge: 'Tràn mép',
  },
  {
    id: 'standard-15x10-bordered',
    name: 'Ảnh 15×10 cm ngang (Có viền trắng)',
    shortName: 'Có viền trắng (Ngang)',
    category: 'standard',
    sizeGroup: '10x15',
    description: '2 ảnh/tờ A4 nằm ngang kèm viền trắng 3mm chuẩn tiệm in',
    badge: 'Viền 3mm',
  },
  // Cụm 13×18 cm (5R · 180×130 mm)
  {
    id: 'standard-18x13-borderless',
    name: 'Ảnh 18×13 cm ngang (Không viền)',
    shortName: 'Không viền (Ngang)',
    category: 'standard',
    sizeGroup: '13x18',
    description: '2 ảnh/tờ A4 nằm ngang tràn sát mép không viền',
    badge: 'Tràn mép',
  },
  {
    id: 'standard-18x13-bordered',
    name: 'Ảnh 18×13 cm ngang (Có viền trắng)',
    shortName: 'Có viền trắng (Ngang)',
    category: 'standard',
    sizeGroup: '13x18',
    description: '2 ảnh/tờ A4 nằm ngang kèm viền trắng 3mm chuẩn tiệm in',
    badge: 'Viền 3mm',
  },
  // Cụm Photo Booth
  {
    id: 'photobooth-vertical-4',
    name: 'Photo Booth 4 khung dọc',
    shortName: '4 khung dọc (Life4Cuts)',
    category: 'photobooth',
    sizeGroup: 'photobooth',
    description: 'Dải 4 ảnh xếp dọc chuẩn tiệm chụp Hàn Quốc',
    badge: '4 dọc',
  },
  {
    id: 'photobooth-vertical-3',
    name: 'Photo Booth 3 khung dọc',
    shortName: '3 khung dọc',
    category: 'photobooth',
    sizeGroup: 'photobooth',
    description: 'Dải 3 ảnh xếp dọc cân đối có chân ghi lời nhắn',
    badge: '3 dọc',
  },
  {
    id: 'photobooth-horizontal-4',
    name: 'Photo Booth 4 khung ngang',
    shortName: '4 khung ngang',
    category: 'photobooth',
    sizeGroup: 'photobooth',
    description: 'Dải 4 ảnh trải ngang cho khổ giấy ngang hoặc thiệp in',
    badge: '4 ngang',
  },
  // Cụm Chia lưới tự động
  {
    id: 'grid-auto-bordered',
    name: 'Chia lưới tối đa (Có viền trắng)',
    shortName: 'Chia lưới có viền',
    category: 'standard',
    sizeGroup: 'auto-grid',
    description: 'Tự chia đều mặt giấy thành lưới khung có viền trắng 2.5mm',
    badge: 'Viền 2.5mm',
  },
  {
    id: 'grid-auto-borderless',
    name: 'Chia lưới tối đa (Không viền)',
    shortName: 'Chia lưới không viền',
    category: 'standard',
    sizeGroup: 'auto-grid',
    description: 'Phủ kín vùng in với các khung ảnh sát nhau không viền',
    badge: 'Tràn khung',
  },
];

export interface GroupedPresetCluster {
  group: PresetSizeGroup;
  presets: PresetDefinition[];
}

/**
 * Gom nhóm danh sách mẫu bố cục theo từng cụm kích thước (6×9, 9×12, 10×15, 13×18, Photo Booth, Tự động)
 */
export function getPresetsGroupedBySize(
  groupFilter: PresetSizeGroupId | 'all' = 'all'
): GroupedPresetCluster[] {
  const targetGroups =
    groupFilter === 'all'
      ? PRESET_SIZE_GROUPS
      : PRESET_SIZE_GROUPS.filter((g) => g.id === groupFilter);

  return targetGroups
    .map((group) => ({
      group,
      presets: LAYOUT_PRESETS.filter((preset) => preset.sizeGroup === group.id),
    }))
    .filter((cluster) => cluster.presets.length > 0);
}

/**
 * Tính toán cách xếp các khung có kích thước cố định (itemW x itemH) lên khổ giấy (paperW x paperH)
 * sao cho số lượng khung đạt tối đa và căn giữa trang giấy đẹp mắt.
 */
function fitFixedSizeGrid(
  paperWidthMm: number,
  paperHeightMm: number,
  itemWidthMm: number,
  itemHeightMm: number,
  marginMm: number,
  gapMm: number
): Array<{ xMm: number; yMm: number; widthMm: number; heightMm: number }> {
  const usableW = Math.max(10, paperWidthMm - marginMm * 2);
  const usableH = Math.max(10, paperHeightMm - marginMm * 2);

  // Thử hướng bình thường
  const colsNormal = Math.floor((usableW + gapMm) / (itemWidthMm + gapMm));
  const rowsNormal = Math.floor((usableH + gapMm) / (itemHeightMm + gapMm));
  const countNormal = Math.max(0, colsNormal) * Math.max(0, rowsNormal);

  // Thử xoay khung 90 độ nếu cho được nhiều ảnh hơn trên khổ giấy
  const colsRotated = Math.floor((usableW + gapMm) / (itemHeightMm + gapMm));
  const rowsRotated = Math.floor((usableH + gapMm) / (itemWidthMm + gapMm));
  const countRotated = Math.max(0, colsRotated) * Math.max(0, rowsRotated);

  let w = itemWidthMm;
  let h = itemHeightMm;
  let cols = colsNormal;
  let rows = rowsNormal;

  if (countRotated > countNormal) {
    w = itemHeightMm;
    h = itemWidthMm;
    cols = colsRotated;
    rows = rowsRotated;
  }

  // Nếu khổ giấy nhỏ hơn 1 khung (ví dụ giấy tùy chỉnh rất nhỏ), vẫn đặt 1 khung vừa trang
  if (cols <= 0 || rows <= 0) {
    const scale = Math.min(usableW / itemWidthMm, usableH / itemHeightMm, 1);
    const scaledW = roundMm(itemWidthMm * scale);
    const scaledH = roundMm(itemHeightMm * scale);
    return [
      {
        xMm: roundMm((paperWidthMm - scaledW) / 2),
        yMm: roundMm((paperHeightMm - scaledH) / 2),
        widthMm: scaledW,
        heightMm: scaledH,
      },
    ];
  }

  const totalGridW = cols * w + (cols - 1) * gapMm;
  const totalGridH = rows * h + (rows - 1) * gapMm;
  const startX = roundMm((paperWidthMm - totalGridW) / 2);
  const startY = roundMm((paperHeightMm - totalGridH) / 2);

  const boxes: Array<{ xMm: number; yMm: number; widthMm: number; heightMm: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      boxes.push({
        xMm: roundMm(startX + c * (w + gapMm)),
        yMm: roundMm(startY + r * (h + gapMm)),
        widthMm: roundMm(w),
        heightMm: roundMm(h),
      });
    }
  }
  return boxes;
}

/**
 * Tạo danh sách phần tử trên trang dựa theo mẫu bố cục (Preset) và khổ giấy hiện tại
 */
export function generatePresetElements(
  presetId: string,
  paperWidthMm: number,
  paperHeightMm: number
): StudioElement[] {
  const elements: StudioElement[] = [];

  if (presetId === 'polaroid-6x9') {
    const boxes = fitFixedSizeGrid(paperWidthMm, paperHeightMm, 60, 90, 6, 4);
    boxes.forEach((box, idx) => {
      const isRotatedBox = box.widthMm > box.heightMm;
      elements.push({
        id: createUid('polaroid'),
        type: 'polaroid-frame',
        name: `Polaroid 6×9 #${idx + 1}`,
        xMm: box.xMm,
        yMm: box.yMm,
        widthMm: isRotatedBox ? 60 : box.widthMm,
        heightMm: isRotatedBox ? 90 : box.heightMm,
        rotation: 0,
        borderWidthMm: 0.3,
        borderColor: '#cbd5e1',
        backgroundColor: '#ffffff',
        polaroidPaddingTopMm: 4,
        polaroidPaddingSideMm: 4,
        polaroidPaddingBottomMm: 16,
        polaroidCaption: '',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      });
    });
    // Nếu box bị xoay để tối ưu diện tích thì giữ đúng kích thước 60x90 hoặc 60x90 đứng nếu vừa
    // Để chuẩn Polaroid luôn có chân ở dưới dễ nhìn, tính lại không xoay hoặc giữ 60x90 đứng:
    const uprightCols = Math.max(1, Math.floor((paperWidthMm - 12 + 4) / (60 + 4)));
    const uprightRows = Math.max(1, Math.floor((paperHeightMm - 12 + 4) / (90 + 4)));
    if (uprightCols * uprightRows >= 1 && paperWidthMm >= 68 && paperHeightMm >= 98) {
      elements.length = 0;
      const totalW = uprightCols * 60 + (uprightCols - 1) * 4;
      const totalH = uprightRows * 90 + (uprightRows - 1) * 4;
      const startX = roundMm((paperWidthMm - totalW) / 2);
      const startY = roundMm((paperHeightMm - totalH) / 2);
      let idx = 1;
      for (let r = 0; r < uprightRows; r++) {
        for (let c = 0; c < uprightCols; c++) {
          elements.push({
            id: createUid('polaroid'),
            type: 'polaroid-frame',
            name: `Polaroid 6×9 #${idx++}`,
            xMm: roundMm(startX + c * 64),
            yMm: roundMm(startY + r * 94),
            widthMm: 60,
            heightMm: 90,
            rotation: 0,
            borderWidthMm: 0.3,
            borderColor: '#cbd5e1',
            backgroundColor: '#ffffff',
            polaroidPaddingTopMm: 4,
            polaroidPaddingSideMm: 4,
            polaroidPaddingBottomMm: 16,
            polaroidCaption: '',
            imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
          });
        }
      }
    }
    return elements;
  }

  if (presetId === 'polaroid-9x12' || presetId === 'polaroid-square') {
    const is9x12 = presetId === 'polaroid-9x12';
    const baseW = is9x12 ? 90 : 80;
    const baseH = is9x12 ? 120 : 100;
    const itemW = Math.min(baseW, paperWidthMm - 12);
    const itemH = Math.min(baseH, paperHeightMm - 12);
    const cols = Math.max(1, Math.floor((paperWidthMm - 12 + 5) / (itemW + 5)));
    const rows = Math.max(1, Math.floor((paperHeightMm - 12 + 5) / (itemH + 5)));
    const totalW = cols * itemW + (cols - 1) * 5;
    const totalH = rows * itemH + (rows - 1) * 5;
    const startX = roundMm((paperWidthMm - totalW) / 2);
    const startY = roundMm((paperHeightMm - totalH) / 2);
    let idx = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        elements.push({
          id: createUid('polaroid'),
          type: 'polaroid-frame',
          name: is9x12 ? `Polaroid 9×12 #${idx++}` : `Polaroid Vuông #${idx++}`,
          xMm: roundMm(startX + c * (itemW + 5)),
          yMm: roundMm(startY + r * (itemH + 5)),
          widthMm: roundMm(itemW),
          heightMm: roundMm(itemH),
          rotation: 0,
          borderWidthMm: 0.3,
          borderColor: '#cbd5e1',
          backgroundColor: '#ffffff',
          polaroidPaddingTopMm: 5,
          polaroidPaddingSideMm: 5,
          polaroidPaddingBottomMm: 18,
          polaroidCaption: '',
          imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        });
      }
    }
    return elements;
  }

  if (presetId === 'standard-bordered-9x12' || presetId === 'standard-borderless-9x12') {
    const isBordered = presetId === 'standard-bordered-9x12';
    const gapMm = isBordered ? 3 : 0;
    const boxes = fitFixedSizeGrid(paperWidthMm, paperHeightMm, 90, 120, 5, gapMm);
    boxes.forEach((box, idx) => {
      elements.push({
        id: createUid('frame9x12'),
        type: 'rect-frame',
        name: `Khung 9×12 #${idx + 1}`,
        xMm: box.xMm,
        yMm: box.yMm,
        widthMm: box.widthMm,
        heightMm: box.heightMm,
        rotation: 0,
        borderWidthMm: isBordered ? 3 : 0,
        borderColor: '#ffffff',
        backgroundColor: '#f1f5f9',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      });
    });
    return elements;
  }

  if (
    presetId === 'standard-18x13-borderless' ||
    presetId === 'standard-18x13-bordered' ||
    presetId === 'standard-15x10-borderless' ||
    presetId === 'standard-15x10-bordered'
  ) {
    const is15x10 =
      presetId === 'standard-15x10-borderless' ||
      presetId === 'standard-15x10-bordered';
    const isBordered =
      presetId === 'standard-18x13-bordered' ||
      presetId === 'standard-15x10-bordered';
    const targetW = is15x10 ? 150 : 180;
    const targetH = is15x10 ? 100 : 130;
    const labelPrefix = is15x10 ? 'Ảnh 15×10cm' : 'Ảnh 18×13cm';
    const gapMm = isBordered ? 5 : 4;
    const marginMm = 6;
    const itemW = Math.min(targetW, roundMm(paperWidthMm - marginMm * 2));
    const itemH = Math.min(targetH, roundMm(paperHeightMm - marginMm * 2));
    const usableW = Math.max(itemW, paperWidthMm - marginMm * 2);
    const usableH = Math.max(itemH, paperHeightMm - marginMm * 2);

    const cols = Math.max(1, Math.floor((usableW + gapMm) / (itemW + gapMm)));
    const rows = Math.max(1, Math.floor((usableH + gapMm) / (itemH + gapMm)));

    const totalW = cols * itemW + (cols - 1) * gapMm;
    const totalH = rows * itemH + (rows - 1) * gapMm;
    const startX = roundMm((paperWidthMm - totalW) / 2);
    const startY = roundMm((paperHeightMm - totalH) / 2);

    let idx = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        elements.push({
          id: createUid(is15x10 ? 'frame15x10' : 'frame18x13'),
          type: 'rect-frame',
          name: `${labelPrefix} #${idx++}`,
          xMm: roundMm(startX + c * (itemW + gapMm)),
          yMm: roundMm(startY + r * (itemH + gapMm)),
          widthMm: itemW,
          heightMm: itemH,
          rotation: 0,
          borderWidthMm: isBordered ? 3 : 0,
          borderColor: '#ffffff',
          backgroundColor: '#f1f5f9',
          imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        });
      }
    }
    return elements;
  }

  if (presetId === 'standard-bordered-6x9' || presetId === 'standard-borderless-6x9') {
    const isBordered = presetId === 'standard-bordered-6x9';
    const gapMm = isBordered ? 3 : 0;
    const boxes = fitFixedSizeGrid(paperWidthMm, paperHeightMm, 60, 90, 5, gapMm);
    boxes.forEach((box, idx) => {
      elements.push({
        id: createUid('frame'),
        type: 'rect-frame',
        name: `Khung 6×9 #${idx + 1}`,
        xMm: box.xMm,
        yMm: box.yMm,
        widthMm: box.widthMm,
        heightMm: box.heightMm,
        rotation: 0,
        borderWidthMm: isBordered ? 3 : 0,
        borderColor: '#ffffff',
        backgroundColor: '#f1f5f9',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      });
    });
    return elements;
  }

  if (presetId === 'grid-auto-bordered' || presetId === 'grid-auto-borderless') {
    const isBordered = presetId === 'grid-auto-bordered';
    const marginMm = isBordered ? 8 : 4;
    const gapMm = isBordered ? 4 : 0;
    const isLandscape = paperWidthMm > paperHeightMm;
    // Tự tính số cột và hàng hợp lý theo diện tích khổ giấy
    const areaCm2 = (paperWidthMm * paperHeightMm) / 100;
    let cols = isLandscape ? 3 : 2;
    let rows = isLandscape ? 2 : 3;
    if (areaCm2 <= 180) {
      // Khổ 10x15cm (150 cm2) -> chia 2x2 (4 ảnh)
      cols = 2;
      rows = 2;
    } else if (areaCm2 > 500) {
      // Khổ A4 (623 cm2) -> chia 3x3 hoặc 2x4
      cols = isLandscape ? 4 : 3;
      rows = isLandscape ? 2 : 3;
    }

    const usableW = paperWidthMm - marginMm * 2;
    const usableH = paperHeightMm - marginMm * 2;
    const cellW = roundMm((usableW - (cols - 1) * gapMm) / cols);
    const cellH = roundMm((usableH - (rows - 1) * gapMm) / rows);

    let idx = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        elements.push({
          id: createUid('frame'),
          type: 'rect-frame',
          name: `Khung ảnh #${idx++}`,
          xMm: roundMm(marginMm + c * (cellW + gapMm)),
          yMm: roundMm(marginMm + r * (cellH + gapMm)),
          widthMm: cellW,
          heightMm: cellH,
          rotation: 0,
          borderWidthMm: isBordered ? 2.5 : 0,
          borderColor: '#ffffff',
          backgroundColor: '#f1f5f9',
          imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        });
      }
    }
    return elements;
  }

  if (presetId === 'photobooth-vertical-4' || presetId === 'photobooth-vertical-3') {
    const slotsPerStrip = presetId === 'photobooth-vertical-4' ? 4 : 3;
    // Dải Photo Booth chuẩn thường rộng ~50mm - 60mm, nếu trang rộng (như A4 210mm hoặc 10x15 100mm) có thể xếp 2 hoặc 3 dải cạnh nhau
    const marginX = 8;
    const marginY = 8;
    const usableW = paperWidthMm - marginX * 2;
    const usableH = paperHeightMm - marginY * 2;

    const stripCount = usableW >= 165 ? 3 : usableW >= 95 ? 2 : 1;
    const stripGap = stripCount > 1 ? 6 : 0;
    const stripW = roundMm(Math.min(62, (usableW - (stripCount - 1) * stripGap) / stripCount));
    const totalStripsW = stripCount * stripW + (stripCount - 1) * stripGap;
    const startStripX = roundMm((paperWidthMm - totalStripsW) / 2);

    const innerPadX = 4;
    const innerTopY = 6;
    const footerSpaceMm = 16; // Chân dải Photo Booth để ghi chữ/ngày tháng
    const slotGapY = 3.5;
    const photoW = roundMm(stripW - innerPadX * 2);
    const totalPhotoAreaH = usableH - innerTopY - footerSpaceMm - (slotsPerStrip - 1) * slotGapY;
    const photoH = roundMm(Math.max(15, totalPhotoAreaH / slotsPerStrip));

    let photoCounter = 1;
    for (let s = 0; s < stripCount; s++) {
      const stripX = roundMm(startStripX + s * (stripW + stripGap));
      const groupId = createUid('pb_strip');

      for (let i = 0; i < slotsPerStrip; i++) {
        elements.push({
          id: createUid('frame'),
          type: 'rect-frame',
          name: `Dải ${s + 1} - Ảnh #${photoCounter++}`,
          xMm: roundMm(stripX + innerPadX),
          yMm: roundMm(marginY + innerTopY + i * (photoH + slotGapY)),
          widthMm: photoW,
          heightMm: photoH,
          rotation: 0,
          borderWidthMm: 1.2,
          borderColor: '#ffffff',
          backgroundColor: '#e2e8f0',
          groupId,
          imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        });
      }

      // Thêm nhãn chữ Photo Booth ở chân mỗi dải
      elements.push({
        id: createUid('text'),
        type: 'text',
        name: `Chữ Photo Booth Dải ${s + 1}`,
        xMm: roundMm(stripX + innerPadX),
        yMm: roundMm(marginY + usableH - footerSpaceMm + 3),
        widthMm: photoW,
        heightMm: 10,
        rotation: 0,
        borderWidthMm: 0,
        borderColor: '#000000',
        text: 'PHOTO STUDIO · MEMORIES',
        fontFamily: 'Plus Jakarta Sans',
        fontSizeMm: 2.8,
        textColor: '#334155',
        textAlign: 'center',
        fontWeight: 'bold',
        groupId,
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      });
    }
    return elements;
  }

  if (presetId === 'photobooth-horizontal-4') {
    const slots = 4;
    const marginX = 8;
    const marginY = 10;
    const usableW = paperWidthMm - marginX * 2;
    const usableH = paperHeightMm - marginY * 2;

    const stripCount = usableH >= 120 ? 2 : 1;
    const stripGapY = stripCount > 1 ? 8 : 0;
    const stripH = roundMm(Math.min(65, (usableH - (stripCount - 1) * stripGapY) / stripCount));
    const startStripY = roundMm((paperHeightMm - (stripCount * stripH + (stripCount - 1) * stripGapY)) / 2);

    const slotGapX = 3.5;
    const rightLabelSpace = 18;
    const photoW = roundMm((usableW - rightLabelSpace - (slots - 1) * slotGapX) / slots);
    const photoH = roundMm(stripH - 8);

    let photoCounter = 1;
    for (let s = 0; s < stripCount; s++) {
      const stripY = roundMm(startStripY + s * (stripH + stripGapY));
      const groupId = createUid('pb_hstrip');

      for (let i = 0; i < slots; i++) {
        elements.push({
          id: createUid('frame'),
          type: 'rect-frame',
          name: `Dải ngang ${s + 1} - Ảnh #${photoCounter++}`,
          xMm: roundMm(marginX + i * (photoW + slotGapX)),
          yMm: roundMm(stripY + 4),
          widthMm: photoW,
          heightMm: photoH,
          rotation: 0,
          borderWidthMm: 1.2,
          borderColor: '#ffffff',
          backgroundColor: '#e2e8f0',
          groupId,
          imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
        });
      }
    }
    return elements;
  }

  return elements;
}

/**
 * Nhân bản cấu trúc các phần tử trên trang để tạo trang mới (xóa imageId để làm khung trống chờ nạp ảnh)
 */
export function clonePageElementsEmpty(elements: StudioElement[]): StudioElement[] {
  const groupMap = new Map<string, string>();
  return elements.map((el) => {
    let newGroupId: string | undefined;
    if (el.groupId) {
      if (!groupMap.has(el.groupId)) {
        groupMap.set(el.groupId, createUid('grp'));
      }
      newGroupId = groupMap.get(el.groupId);
    }
    return {
      ...el,
      id: createUid(el.type),
      imageId: undefined,
      groupId: newGroupId,
      imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
    };
  });
}

/**
 * Lấy kích thước vùng chứa ảnh thực tế (slot) bên trong 1 khung ảnh theo mm
 */
export function getFrameInnerSlotMm(el: StudioElement): {
  widthMm: number;
  heightMm: number;
} {
  if (el.type === 'polaroid-frame') {
    const padSide = el.polaroidPaddingSideMm ?? 4;
    const padTop = el.polaroidPaddingTopMm ?? 4;
    const padBottom = el.polaroidPaddingBottomMm ?? 16;
    return {
      widthMm: Math.max(2, el.widthMm - padSide * 2),
      heightMm: Math.max(2, el.heightMm - padTop - padBottom),
    };
  }
  const border = el.borderWidthMm || 0;
  return {
    widthMm: Math.max(2, el.widthMm - border * 2),
    heightMm: Math.max(2, el.heightMm - border * 2),
  };
}

/**
 * Tự động xoay ảnh (-90°) khi chiều ảnh lệch với chiều khung (2 chiều):
 * - Ảnh đứng (cao > rộng) đặt vào khung nằm ngang (rộng > cao) -> xoay -90°
 * - Ảnh ngang (rộng > cao) đặt vào khung đứng (cao > rộng, vd Polaroid 6×9) -> xoay -90°
 * Ảnh vuông hoặc khung vuông giữ nguyên 0°.
 */
export function getAutoRotationForFrame(
  imgWidthPx: number,
  imgHeightPx: number,
  slotWidthMm: number,
  slotHeightMm: number,
  autoRotateToFit = true
): number {
  if (!autoRotateToFit) return 0;
  const isPortraitPhoto = imgHeightPx > imgWidthPx;
  const isLandscapePhoto = imgWidthPx > imgHeightPx;
  const isPortraitFrame = slotHeightMm > slotWidthMm;
  const isLandscapeFrame = slotWidthMm > slotHeightMm;

  if (
    (isPortraitPhoto && isLandscapeFrame) ||
    (isLandscapePhoto && isPortraitFrame)
  ) {
    return -90;
  }
  return 0;
}

/**
 * Tính kích thước vẽ cơ sở (cover) sao cho dù ảnh xoay ở góc bất kỳ (ví dụ -90° hoặc góc nghiêng),
 * ảnh vẫn phủ kín 100% khung cắt mà không bị hở góc trắng hay phóng to thừa.
 */
export function computeRotatedCoverDrawSize(
  imgWidth: number,
  imgHeight: number,
  slotWidth: number,
  slotHeight: number,
  rotationDeg: number
): {
  baseDrawW: number;
  baseDrawH: number;
  reqW: number;
  reqH: number;
} {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const safeSlotW = Math.max(1, slotWidth);
  const safeSlotH = Math.max(1, slotHeight);

  const rad = ((rotationDeg || 0) * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  // Kích thước hình chữ nhật tối thiểu theo trục cục bộ của ảnh để bao trọn 4 góc khung
  const reqW = absCos * safeSlotW + absSin * safeSlotH;
  const reqH = absSin * safeSlotW + absCos * safeSlotH;

  const coverScale = Math.max(reqW / safeImgW, reqH / safeImgH);
  return {
    baseDrawW: safeImgW * coverScale,
    baseDrawH: safeImgH * coverScale,
    reqW,
    reqH,
  };
}

/**
 * Khóa biên chống hở trắng (Edge Clamping) khi người dùng kéo ảnh qua lại / lên xuống
 * hoặc thu nhỏ/xoay ảnh bên trong khung cắt.
 */
export function clampPhotoOffsetsToPreventWhiteGaps(
  imgWidth: number,
  imgHeight: number,
  slotWidth: number,
  slotHeight: number,
  adjustments: Pick<ImageAdjustments, 'scale' | 'rotation' | 'offsetX' | 'offsetY'>
): {
  offsetX: number;
  offsetY: number;
  scale: number;
} {
  const safeSlotW = Math.max(1, slotWidth);
  const safeSlotH = Math.max(1, slotHeight);
  const scale = Math.max(1, adjustments.scale || 1);
  const rotationDeg = adjustments.rotation || 0;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const { baseDrawW, baseDrawH, reqW, reqH } = computeRotatedCoverDrawSize(
    imgWidth,
    imgHeight,
    safeSlotW,
    safeSlotH,
    rotationDeg
  );

  // Biên dịch tối đa theo trục cục bộ của ảnh để không hở nền trắng ở bất kỳ cạnh nào
  const maxLocalDx = Math.max(0, (baseDrawW * scale - reqW) / 2);
  const maxLocalDy = Math.max(0, (baseDrawH * scale - reqH) / 2);

  const dx = ((adjustments.offsetX || 0) / 100) * safeSlotW;
  const dy = ((adjustments.offsetY || 0) / 100) * safeSlotH;

  // Chuyển dịch chuyển từ tọa độ khung sang tọa độ cục bộ đã xoay của ảnh
  const localDx = dx * cos + dy * sin;
  const localDy = -dx * sin + dy * cos;

  const clampedLocalDx = Math.max(-maxLocalDx, Math.min(maxLocalDx, localDx));
  const clampedLocalDy = Math.max(-maxLocalDy, Math.min(maxLocalDy, localDy));

  // Chuyển ngược về tọa độ khung
  const clampedDx = clampedLocalDx * cos - clampedLocalDy * sin;
  const clampedDy = clampedLocalDx * sin + clampedLocalDy * cos;

  const clampedOffsetX = Math.round(((clampedDx / safeSlotW) * 100) * 10) / 10;
  const clampedOffsetY = Math.round(((clampedDy / safeSlotH) * 100) * 10) / 10;

  return {
    offsetX: Object.is(clampedOffsetX, -0) ? 0 : clampedOffsetX,
    offsetY: Object.is(clampedOffsetY, -0) ? 0 : clampedOffsetY,
    scale,
  };
}

/**
 * Khi đổi kích thước (kéo góc hoặc nhập mm) của BẤT KỲ khung ảnh nào:
 * - Nếu chiều khung mới lệch chiều ảnh (ảnh đứng + khung ngang, hoặc ảnh ngang + khung đứng)
 *   và ảnh đang ở 0° -> tự động xoay -90° để vừa khít khung.
 * - Nếu chiều khung mới đã trùng chiều ảnh (hoặc khung vuông) và ảnh đang ở góc tự xoay -90° -> trả về 0°.
 * - Luôn khóa biên chống hở trắng sau khi cập nhật kích thước.
 */
export function syncPhotoRotationAndClampOnResize(
  prevEl: StudioElement,
  nextEl: StudioElement,
  imgWidthPx: number,
  imgHeightPx: number
): ImageAdjustments {
  const prevSlot = getFrameInnerSlotMm(prevEl);
  const nextSlot = getFrameInnerSlotMm(nextEl);
  const isPortraitPhoto = imgHeightPx > imgWidthPx;
  const isLandscapePhoto = imgWidthPx > imgHeightPx;

  const wasMismatch =
    (isPortraitPhoto && prevSlot.widthMm > prevSlot.heightMm) ||
    (isLandscapePhoto && prevSlot.heightMm > prevSlot.widthMm);
  const isNowMismatch =
    (isPortraitPhoto && nextSlot.widthMm > nextSlot.heightMm) ||
    (isLandscapePhoto && nextSlot.heightMm > nextSlot.widthMm);

  let nextRotation = nextEl.imageAdjustments.rotation;
  if (isPortraitPhoto || isLandscapePhoto) {
    if (!wasMismatch && isNowMismatch && nextRotation === 0) {
      nextRotation = -90;
    } else if (wasMismatch && !isNowMismatch && nextRotation === -90) {
      nextRotation = 0;
    }
  }

  const clamped = clampPhotoOffsetsToPreventWhiteGaps(
    imgWidthPx,
    imgHeightPx,
    nextSlot.widthMm,
    nextSlot.heightMm,
    {
      scale: nextEl.imageAdjustments.scale,
      rotation: nextRotation,
      offsetX: nextEl.imageAdjustments.offsetX,
      offsetY: nextEl.imageAdjustments.offsetY,
    }
  );

  return {
    ...nextEl.imageAdjustments,
    rotation: nextRotation,
    offsetX: clamped.offsetX,
    offsetY: clamped.offsetY,
    scale: clamped.scale,
  };
}

/**
 * Điền hàng loạt ảnh tuần tự vào các khung ảnh bắt đầu từ khung được chọn (hoặc khung trống đầu tiên),
 * tự động xoay ảnh đứng (-90°) nếu khung nằm ngang (như 18×13cm),
 * và tự động tạo trang mới giữ nguyên bố cục nếu số lượng ảnh vượt quá số khung còn trống.
 */
export function distributePhotosAcrossPages(
  pages: StudioPage[],
  startPageIndex: number,
  selectedElementId: string | null,
  assetIds: string[],
  assetDimensions?: Record<string, { widthPx: number; heightPx: number }>,
  autoRotatePortraitToLandscape = true
): {
  pages: StudioPage[];
  assignedCount: number;
  pagesCreated: number;
} {
  if (assetIds.length === 0) {
    return { pages, assignedCount: 0, pagesCreated: 0 };
  }

  const assignPhotoToElement = (el: StudioElement, assetId: string) => {
    el.imageId = assetId;
    const dims = assetDimensions?.[assetId];
    const slot = getFrameInnerSlotMm(el);
    const autoRot = dims
      ? getAutoRotationForFrame(
          dims.widthPx,
          dims.heightPx,
          slot.widthMm,
          slot.heightMm,
          autoRotatePortraitToLandscape
        )
      : 0;
    el.imageAdjustments = {
      ...DEFAULT_IMAGE_ADJUSTMENTS,
      rotation: autoRot,
    };
  };

  // Deep copy pages
  const nextPages: StudioPage[] = pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => ({
      ...el,
      imageAdjustments: { ...el.imageAdjustments },
    })),
  }));

  const safeStartPage = Math.max(0, Math.min(startPageIndex, nextPages.length - 1));
  let assetQueueIndex = 0;
  let pagesCreated = 0;

  // Nếu trang hiện tại chưa có khung ảnh nào, tự tạo 1 mẫu lưới mặc định để nạp ảnh không bị rơi vào trang trắng
  const currentPageFrames = nextPages[safeStartPage].elements.filter(isPhotoFrameElement);
  if (currentPageFrames.length === 0) {
    nextPages[safeStartPage].elements = [
      ...nextPages[safeStartPage].elements,
      ...generatePresetElements('polaroid-6x9', 210, 297),
    ];
  }

  // Lưu mẫu bố cục của trang bắt đầu để dùng khi cần sinh thêm trang mới
  const templateElementsForNewPages = clonePageElementsEmpty(nextPages[safeStartPage].elements);

  // Tìm vị trí bắt đầu trên trang startPageIndex
  let foundStartElement = !selectedElementId;

  for (let pIdx = safeStartPage; pIdx < nextPages.length && assetQueueIndex < assetIds.length; pIdx++) {
    const page = nextPages[pIdx];
    for (let eIdx = 0; eIdx < page.elements.length && assetQueueIndex < assetIds.length; eIdx++) {
      const el = page.elements[eIdx];
      if (!isPhotoFrameElement(el)) continue;

      if (!foundStartElement) {
        if (el.id === selectedElementId) {
          foundStartElement = true;
          // Điền trực tiếp vào khung đang chọn (kể cả khi đã có ảnh)
          assignPhotoToElement(el, assetIds[assetQueueIndex++]);
        }
        continue;
      }

      // Các khung tiếp theo chỉ điền vào khung còn trống
      if (!el.imageId) {
        assignPhotoToElement(el, assetIds[assetQueueIndex++]);
      }
    }
  }

  // Trường hợp selectedElementId không phải là khung ảnh (ví dụ đang chọn chữ), quay lại điền các khung trống trên trang hiện tại
  if (!foundStartElement && assetQueueIndex < assetIds.length) {
    for (let pIdx = safeStartPage; pIdx < nextPages.length && assetQueueIndex < assetIds.length; pIdx++) {
      const page = nextPages[pIdx];
      for (let eIdx = 0; eIdx < page.elements.length && assetQueueIndex < assetIds.length; eIdx++) {
        const el = page.elements[eIdx];
        if (isPhotoFrameElement(el) && !el.imageId) {
          assignPhotoToElement(el, assetIds[assetQueueIndex++]);
        }
      }
    }
  }

  // Nếu vẫn còn ảnh chưa điền hết, tự động tạo thêm các trang mới với đúng bố cục hiện tại
  const templatePhotoFrameCount = templateElementsForNewPages.filter(isPhotoFrameElement).length;
  if (templatePhotoFrameCount > 0) {
    while (assetQueueIndex < assetIds.length) {
      const newPageElements = clonePageElementsEmpty(templateElementsForNewPages);
      for (const el of newPageElements) {
        if (isPhotoFrameElement(el) && assetQueueIndex < assetIds.length) {
          assignPhotoToElement(el, assetIds[assetQueueIndex++]);
        }
      }
      pagesCreated += 1;
      nextPages.push({
        id: createUid('page'),
        name: `Trang ${nextPages.length + 1}`,
        presetApplied: nextPages[safeStartPage].presetApplied,
        elements: newPageElements,
      });
    }
  }

  return {
    pages: nextPages,
    assignedCount: assetQueueIndex,
    pagesCreated,
  };
}

export interface BoundingBoxMm {
  id: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

/**
 * Tính toán đường căn thông minh (Smart Guides #00aeff) và thước đo khoảng cách (mm)
 * khi người dùng kéo di chuyển khung trên Canvas.
 */
export function computeSmartGuidesAndSnap(
  movingBox: BoundingBoxMm,
  otherBoxes: BoundingBoxMm[],
  paperWidthMm: number,
  paperHeightMm: number,
  snapThresholdMm = 1.8
): {
  snappedXMm: number;
  snappedYMm: number;
  guides: SmartGuide[];
  distances: DistanceGuide[];
} {
  let snappedXMm = movingBox.xMm;
  let snappedYMm = movingBox.yMm;
  const guides: SmartGuide[] = [];
  const distances: DistanceGuide[] = [];

  const movingXPoints = [
    { type: 'left', val: movingBox.xMm, offset: 0 },
    { type: 'center', val: movingBox.xMm + movingBox.widthMm / 2, offset: movingBox.widthMm / 2 },
    { type: 'right', val: movingBox.xMm + movingBox.widthMm, offset: movingBox.widthMm },
  ];

  const movingYPoints = [
    { type: 'top', val: movingBox.yMm, offset: 0 },
    { type: 'middle', val: movingBox.yMm + movingBox.heightMm / 2, offset: movingBox.heightMm / 2 },
    { type: 'bottom', val: movingBox.yMm + movingBox.heightMm, offset: movingBox.heightMm },
  ];

  // Các mốc X trên trang (mép trái, giữa trang, mép phải) và từ các khung khác
  const targetXLines: Array<{ pos: number; minY: number; maxY: number }> = [
    { pos: 0, minY: 0, maxY: paperHeightMm },
    { pos: paperWidthMm / 2, minY: 0, maxY: paperHeightMm },
    { pos: paperWidthMm, minY: 0, maxY: paperHeightMm },
  ];

  const targetYLines: Array<{ pos: number; minX: number; maxX: number }> = [
    { pos: 0, minX: 0, maxX: paperWidthMm },
    { pos: paperHeightMm / 2, minX: 0, maxX: paperWidthMm },
    { pos: paperHeightMm, minX: 0, maxX: paperWidthMm },
  ];

  for (const box of otherBoxes) {
    if (box.id === movingBox.id) continue;
    targetXLines.push(
      { pos: box.xMm, minY: box.yMm, maxY: box.yMm + box.heightMm },
      { pos: box.xMm + box.widthMm / 2, minY: box.yMm, maxY: box.yMm + box.heightMm },
      { pos: box.xMm + box.widthMm, minY: box.yMm, maxY: box.yMm + box.heightMm }
    );
    targetYLines.push(
      { pos: box.yMm, minX: box.xMm, maxX: box.xMm + box.widthMm },
      { pos: box.yMm + box.heightMm / 2, minX: box.xMm, maxX: box.xMm + box.widthMm },
      { pos: box.yMm + box.heightMm, minX: box.xMm, maxX: box.xMm + box.widthMm }
    );
  }

  // Tìm điểm hít (snap) theo trục X gần nhất
  let bestDeltaX = snapThresholdMm + 1;
  let matchedXTarget: { pos: number; minY: number; maxY: number } | null = null;
  for (const pt of movingXPoints) {
    for (const target of targetXLines) {
      const delta = Math.abs(pt.val - target.pos);
      if (delta <= snapThresholdMm && delta < bestDeltaX) {
        bestDeltaX = delta;
        snappedXMm = roundMm(target.pos - pt.offset);
        matchedXTarget = target;
      }
    }
  }

  // Tìm điểm hít (snap) theo trục Y gần nhất
  let bestDeltaY = snapThresholdMm + 1;
  let matchedYTarget: { pos: number; minX: number; maxX: number } | null = null;
  for (const pt of movingYPoints) {
    for (const target of targetYLines) {
      const delta = Math.abs(pt.val - target.pos);
      if (delta <= snapThresholdMm && delta < bestDeltaY) {
        bestDeltaY = delta;
        snappedYMm = roundMm(target.pos - pt.offset);
        matchedYTarget = target;
      }
    }
  }

  if (matchedXTarget) {
    guides.push({
      type: 'vertical',
      positionMm: roundMm(matchedXTarget.pos),
      startMm: Math.min(snappedYMm, matchedXTarget.minY),
      endMm: Math.max(snappedYMm + movingBox.heightMm, matchedXTarget.maxY),
    });
  }

  if (matchedYTarget) {
    guides.push({
      type: 'horizontal',
      positionMm: roundMm(matchedYTarget.pos),
      startMm: Math.min(snappedXMm, matchedYTarget.minX),
      endMm: Math.max(snappedXMm + movingBox.widthMm, matchedYTarget.maxX),
    });
  }

  // Tính khoảng cách thực tế bằng mm tới khung gần nhất bên trái/phải và trên/dưới
  const finalLeft = snappedXMm;
  const finalRight = snappedXMm + movingBox.widthMm;
  const finalTop = snappedYMm;
  const finalBottom = snappedYMm + movingBox.heightMm;

  let nearestLeftBox: { box: BoundingBoxMm; dist: number } | null = null;
  let nearestRightBox: { box: BoundingBoxMm; dist: number } | null = null;
  let nearestTopBox: { box: BoundingBoxMm; dist: number } | null = null;
  let nearestBottomBox: { box: BoundingBoxMm; dist: number } | null = null;

  for (const other of otherBoxes) {
    if (other.id === movingBox.id) continue;
    const otherRight = other.xMm + other.widthMm;
    const otherBottom = other.yMm + other.heightMm;

    // Kiểm tra giao nhau theo chiều dọc (để đo khoảng cách ngang)
    const verticalOverlap =
      Math.min(finalBottom, otherBottom) - Math.max(finalTop, other.yMm) > -20;

    if (verticalOverlap) {
      if (otherRight <= finalLeft) {
        const dist = roundMm(finalLeft - otherRight);
        if (dist >= 0.1 && (!nearestLeftBox || dist < nearestLeftBox.dist)) {
          nearestLeftBox = { box: other, dist };
        }
      }
      if (other.xMm >= finalRight) {
        const dist = roundMm(other.xMm - finalRight);
        if (dist >= 0.1 && (!nearestRightBox || dist < nearestRightBox.dist)) {
          nearestRightBox = { box: other, dist };
        }
      }
    }

    // Kiểm tra giao nhau theo chiều ngang (để đo khoảng cách dọc)
    const horizontalOverlap =
      Math.min(finalRight, otherRight) - Math.max(finalLeft, other.xMm) > -20;

    if (horizontalOverlap) {
      if (otherBottom <= finalTop) {
        const dist = roundMm(finalTop - otherBottom);
        if (dist >= 0.1 && (!nearestTopBox || dist < nearestTopBox.dist)) {
          nearestTopBox = { box: other, dist };
        }
      }
      if (other.yMm >= finalBottom) {
        const dist = roundMm(other.yMm - finalBottom);
        if (dist >= 0.1 && (!nearestBottomBox || dist < nearestBottomBox.dist)) {
          nearestBottomBox = { box: other, dist };
        }
      }
    }
  }

  if (nearestLeftBox) {
    const midY = roundMm(
      (Math.max(finalTop, nearestLeftBox.box.yMm) +
        Math.min(finalBottom, nearestLeftBox.box.yMm + nearestLeftBox.box.heightMm)) /
        2
    );
    distances.push({
      orientation: 'horizontal',
      x1Mm: roundMm(nearestLeftBox.box.xMm + nearestLeftBox.box.widthMm),
      y1Mm: midY,
      x2Mm: roundMm(finalLeft),
      y2Mm: midY,
      distanceMm: nearestLeftBox.dist,
    });
  } else if (finalLeft > 0.5 && finalLeft <= 35) {
    // Khoảng cách từ mép trái trang giấy nếu không có khung nào bên trái
    const midY = roundMm(finalTop + movingBox.heightMm / 2);
    distances.push({
      orientation: 'horizontal',
      x1Mm: 0,
      y1Mm: midY,
      x2Mm: roundMm(finalLeft),
      y2Mm: midY,
      distanceMm: roundMm(finalLeft),
    });
  }

  if (nearestRightBox) {
    const midY = roundMm(
      (Math.max(finalTop, nearestRightBox.box.yMm) +
        Math.min(finalBottom, nearestRightBox.box.yMm + nearestRightBox.box.heightMm)) /
        2
    );
    distances.push({
      orientation: 'horizontal',
      x1Mm: roundMm(finalRight),
      y1Mm: midY,
      x2Mm: roundMm(nearestRightBox.box.xMm),
      y2Mm: midY,
      distanceMm: nearestRightBox.dist,
    });
  }

  if (nearestTopBox) {
    const midX = roundMm(
      (Math.max(finalLeft, nearestTopBox.box.xMm) +
        Math.min(finalRight, nearestTopBox.box.xMm + nearestTopBox.box.widthMm)) /
        2
    );
    distances.push({
      orientation: 'vertical',
      x1Mm: midX,
      y1Mm: roundMm(nearestTopBox.box.yMm + nearestTopBox.box.heightMm),
      x2Mm: midX,
      y2Mm: roundMm(finalTop),
      distanceMm: nearestTopBox.dist,
    });
  } else if (finalTop > 0.5 && finalTop <= 35) {
    const midX = roundMm(finalLeft + movingBox.widthMm / 2);
    distances.push({
      orientation: 'vertical',
      x1Mm: midX,
      y1Mm: 0,
      x2Mm: midX,
      y2Mm: roundMm(finalTop),
      distanceMm: roundMm(finalTop),
    });
  }

  if (nearestBottomBox) {
    const midX = roundMm(
      (Math.max(finalLeft, nearestBottomBox.box.xMm) +
        Math.min(finalRight, nearestBottomBox.box.xMm + nearestBottomBox.box.widthMm)) /
        2
    );
    distances.push({
      orientation: 'vertical',
      x1Mm: midX,
      y1Mm: roundMm(finalBottom),
      x2Mm: midX,
      y2Mm: roundMm(nearestBottomBox.box.yMm),
      distanceMm: nearestBottomBox.dist,
    });
  }

  return {
    snappedXMm,
    snappedYMm,
    guides,
    distances,
  };
}

/**
 * Tạo khung ảnh mới tại đúng vị trí kéo thả trên mặt giấy (giữ tỷ lệ khung theo tỷ lệ ảnh gốc và không tràn mép giấy)
 */
export function createFrameForDroppedAsset(
  asset: { id: string; name: string; widthPx: number; heightPx: number },
  dropXMm: number,
  dropYMm: number,
  paperWidthMm: number,
  paperHeightMm: number
): StudioElement {
  const ratio =
    asset.widthPx > 0 && asset.heightPx > 0
      ? asset.widthPx / asset.heightPx
      : 2 / 3;

  const maxLongEdgeMm = Math.min(80, Math.min(paperWidthMm, paperHeightMm) * 0.65);
  let widthMm: number;
  let heightMm: number;
  if (ratio >= 1) {
    widthMm = roundMm(maxLongEdgeMm);
    heightMm = roundMm(Math.max(20, maxLongEdgeMm / ratio));
  } else {
    heightMm = roundMm(maxLongEdgeMm);
    widthMm = roundMm(Math.max(20, maxLongEdgeMm * ratio));
  }

  // Clamp kích thước không vượt quá khổ giấy
  widthMm = Math.min(widthMm, roundMm(paperWidthMm - 8));
  heightMm = Math.min(heightMm, roundMm(paperHeightMm - 8));

  const xMm = roundMm(
    Math.max(2, Math.min(paperWidthMm - widthMm - 2, dropXMm - widthMm / 2))
  );
  const yMm = roundMm(
    Math.max(2, Math.min(paperHeightMm - heightMm - 2, dropYMm - heightMm / 2))
  );

  return {
    id: createUid('rect'),
    type: 'rect-frame',
    name: asset.name.replace(/\.[^/.]+$/, ''),
    xMm,
    yMm,
    widthMm,
    heightMm,
    rotation: 0,
    borderWidthMm: 2,
    borderColor: '#ffffff',
    backgroundColor: '#f1f5f9',
    imageId: asset.id,
    imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
  };
}

/**
 * Đếm số lần mỗi ảnh trong thư viện đang được sử dụng trên toàn bộ các trang của dự án
 */
export function countAssetUsageAcrossPages(
  pages: StudioPage[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const page of pages) {
    for (const el of page.elements) {
      if (isPhotoFrameElement(el) && el.imageId) {
        counts[el.imageId] = (counts[el.imageId] || 0) + 1;
      }
    }
  }
  return counts;
}

export interface CutOutlineItem {
  id: string;
  shape: 'rect' | 'circle';
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation: number;
}

export interface CutTickSegment {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
}

export interface CutGuidesResult {
  outlines: CutOutlineItem[];
  lines: CutTickSegment[];
  marginTicks: CutTickSegment[];
}

function deduplicateMmValues(values: number[], toleranceMm = 0.15): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const result: number[] = [];
  for (const val of sorted) {
    if (result.length === 0 || Math.abs(val - result[result.length - 1]) > toleranceMm) {
      result.push(roundMm(val));
    }
  }
  return result;
}

/**
 * Gộp các đoạn tọa độ [start, end] chồng lấn thành các dải hàng/cột tách biệt
 * để tính ra đúng 1 đường cắt đơn nằm chính giữa mỗi khe hở giữa 2 hàng/cột.
 */
function mergeAxisIntervals(
  intervals: Array<{ start: number; end: number }>,
  overlapToleranceMm = 0.2
): Array<{ start: number; end: number }> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur.start < prev.end - overlapToleranceMm) {
      prev.end = Math.max(prev.end, cur.end);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

function buildMarginTicksForCutAxes(
  cutXs: number[],
  cutYs: number[],
  minFrameX: number,
  maxFrameX: number,
  minFrameY: number,
  maxFrameY: number,
  paperWidthMm: number,
  paperHeightMm: number
): CutTickSegment[] {
  const marginTicks: CutTickSegment[] = [];
  const clearanceMm = 1.2;
  const maxTickLenMm = 4.5;

  const topTickLen = Math.min(maxTickLenMm, minFrameY - clearanceMm);
  const bottomTickLen = Math.min(maxTickLenMm, paperHeightMm - maxFrameY - clearanceMm);

  for (const x of cutXs) {
    if (x <= 0.5 || x >= paperWidthMm - 0.5) continue;
    if (topTickLen >= 1) {
      marginTicks.push({
        x1Mm: x,
        y1Mm: 0,
        x2Mm: x,
        y2Mm: roundMm(topTickLen),
      });
    }
    if (bottomTickLen >= 1) {
      marginTicks.push({
        x1Mm: x,
        y1Mm: roundMm(paperHeightMm - bottomTickLen),
        x2Mm: x,
        y2Mm: paperHeightMm,
      });
    }
  }

  const leftTickLen = Math.min(maxTickLenMm, minFrameX - clearanceMm);
  const rightTickLen = Math.min(maxTickLenMm, paperWidthMm - maxFrameX - clearanceMm);

  for (const y of cutYs) {
    if (y <= 0.5 || y >= paperHeightMm - 0.5) continue;
    if (leftTickLen >= 1) {
      marginTicks.push({
        x1Mm: 0,
        y1Mm: y,
        x2Mm: roundMm(leftTickLen),
        y2Mm: y,
      });
    }
    if (rightTickLen >= 1) {
      marginTicks.push({
        x1Mm: roundMm(paperWidthMm - rightTickLen),
        y1Mm: y,
        x2Mm: paperWidthMm,
        y2Mm: y,
      });
    }
  }

  return marginTicks;
}

/**
 * Tính toán hệ thống đường cắt mờ (Tắt / Đơn / Đôi) dùng chung cho cả
 * Canvas xem trước và bộ xuất JPG 300 DPI / In ấn:
 * - 'off': Không hiển thị đường cắt.
 * - 'single' (Đơn): 1 đường cắt duy nhất chạy chính giữa khe hở giữa các hàng/cột khung + biên ngoài (cắt nhanh 1 nhát).
 * - 'double' (Đôi): Đường viền cắt riêng quanh từng khung ảnh (2 đường song song hai bên khe hở để cắt bỏ dải thừa).
 */
export function computeCutGuides(
  elements: StudioElement[],
  paperWidthMm: number,
  paperHeightMm: number,
  mode: CutLineMode = 'double'
): CutGuidesResult {
  if (mode === 'off') {
    return { outlines: [], lines: [], marginTicks: [] };
  }

  const photoFrames = elements.filter(isPhotoFrameElement);
  if (photoFrames.length === 0) {
    return { outlines: [], lines: [], marginTicks: [] };
  }

  const isAxisAligned = (el: StudioElement) => {
    const rot = Math.abs(el.rotation || 0) % 180;
    return rot < 0.01 || Math.abs(rot - 180) < 0.01;
  };

  if (mode === 'single') {
    const outlines: CutOutlineItem[] = [];
    const gridRectFrames: StudioElement[] = [];

    for (const el of photoFrames) {
      if (el.type === 'circle-frame' || !isAxisAligned(el)) {
        outlines.push({
          id: el.id,
          shape: el.type === 'circle-frame' ? 'circle' : 'rect',
          xMm: el.xMm,
          yMm: el.yMm,
          widthMm: el.widthMm,
          heightMm: el.heightMm,
          rotation: el.rotation || 0,
        });
      } else {
        gridRectFrames.push(el);
      }
    }

    if (gridRectFrames.length === 0) {
      return { outlines, lines: [], marginTicks: [] };
    }

    const xBands = mergeAxisIntervals(
      gridRectFrames.map((el) => ({ start: el.xMm, end: el.xMm + el.widthMm }))
    );
    const yBands = mergeAxisIntervals(
      gridRectFrames.map((el) => ({ start: el.yMm, end: el.yMm + el.heightMm }))
    );

    const minFrameX = roundMm(xBands[0].start);
    const maxFrameX = roundMm(xBands[xBands.length - 1].end);
    const minFrameY = roundMm(yBands[0].start);
    const maxFrameY = roundMm(yBands[yBands.length - 1].end);

    const rawSingleXs: number[] = [minFrameX];
    for (let i = 0; i < xBands.length - 1; i++) {
      rawSingleXs.push(roundMm((xBands[i].end + xBands[i + 1].start) / 2));
    }
    rawSingleXs.push(maxFrameX);

    const rawSingleYs: number[] = [minFrameY];
    for (let i = 0; i < yBands.length - 1; i++) {
      rawSingleYs.push(roundMm((yBands[i].end + yBands[i + 1].start) / 2));
    }
    rawSingleYs.push(maxFrameY);

    const singleCutXs = deduplicateMmValues(rawSingleXs);
    const singleCutYs = deduplicateMmValues(rawSingleYs);

    const lines: CutTickSegment[] = [];
    for (const x of singleCutXs) {
      lines.push({ x1Mm: x, y1Mm: minFrameY, x2Mm: x, y2Mm: maxFrameY });
    }
    for (const y of singleCutYs) {
      lines.push({ x1Mm: minFrameX, y1Mm: y, x2Mm: maxFrameX, y2Mm: y });
    }

    const marginTicks = buildMarginTicksForCutAxes(
      singleCutXs,
      singleCutYs,
      minFrameX,
      maxFrameX,
      minFrameY,
      maxFrameY,
      paperWidthMm,
      paperHeightMm
    );

    return { outlines, lines, marginTicks };
  }

  // Chế độ 'double' (Đôi): vẽ viền cắt riêng cho từng khung ảnh + vạch lề cho tất cả cạnh khung
  const outlines: CutOutlineItem[] = photoFrames.map((el) => ({
    id: el.id,
    shape: el.type === 'circle-frame' ? 'circle' : 'rect',
    xMm: el.xMm,
    yMm: el.yMm,
    widthMm: el.widthMm,
    heightMm: el.heightMm,
    rotation: el.rotation || 0,
  }));

  const axisAlignedFrames = photoFrames.filter(isAxisAligned);
  if (axisAlignedFrames.length === 0) {
    return { outlines, lines: [], marginTicks: [] };
  }

  let minFrameX = Infinity;
  let maxFrameX = -Infinity;
  let minFrameY = Infinity;
  let maxFrameY = -Infinity;
  const rawCutXs: number[] = [];
  const rawCutYs: number[] = [];

  for (const el of axisAlignedFrames) {
    const left = el.xMm;
    const right = el.xMm + el.widthMm;
    const top = el.yMm;
    const bottom = el.yMm + el.heightMm;

    if (left < minFrameX) minFrameX = left;
    if (right > maxFrameX) maxFrameX = right;
    if (top < minFrameY) minFrameY = top;
    if (bottom > maxFrameY) maxFrameY = bottom;

    rawCutXs.push(left, right);
    rawCutYs.push(top, bottom);
  }

  const cutXs = deduplicateMmValues(rawCutXs);
  const cutYs = deduplicateMmValues(rawCutYs);
  const marginTicks = buildMarginTicksForCutAxes(
    cutXs,
    cutYs,
    minFrameX,
    maxFrameX,
    minFrameY,
    maxFrameY,
    paperWidthMm,
    paperHeightMm
  );

  return { outlines, lines: [], marginTicks };
}



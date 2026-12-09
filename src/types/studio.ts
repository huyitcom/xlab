export type PaperPresetId = 'A4' | 'A5' | '10x15' | 'CUSTOM';
export type CutLineMode = 'off' | 'single' | 'double';

export interface PaperSize {
  id: PaperPresetId;
  name: string;
  widthMm: number;
  heightMm: number;
  orientation: 'portrait' | 'landscape';
}

export type ElementType =
  | 'rect-frame'
  | 'circle-frame'
  | 'polaroid-frame'
  | 'text'
  | 'line';

export interface ImageAdjustments {
  brightness: number; // -100 to 100 (default 0)
  contrast: number;   // -100 to 100 (default 0)
  saturation: number; // -100 to 100 (default 0)
  sharpness: number;  // 0 to 100 (default 0)
  scale: number;      // 1 to 4 (default 1)
  offsetX: number;    // -100 to 100 (% of frame width, default 0)
  offsetY: number;    // -100 to 100 (% of frame height, default 0)
  rotation: number;   // -180 to 180 degrees inside frame (default 0)
}

export interface StudioElement {
  id: string;
  type: ElementType;
  name?: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation: number; // degrees
  borderWidthMm: number;
  borderColor: string;
  backgroundColor?: string;
  // Polaroid specific
  polaroidPaddingTopMm?: number;
  polaroidPaddingSideMm?: number;
  polaroidPaddingBottomMm?: number;
  polaroidCaption?: string;
  // Photo asset binding
  imageId?: string;
  imageAdjustments: ImageAdjustments;
  // Text specific
  text?: string;
  fontFamily?: string;
  fontSizeMm?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  fontWeight?: 'normal' | 'bold';
  // Line specific
  lineStyle?: 'solid' | 'dashed';
  // Grouping
  groupId?: string;
}

export interface StudioPage {
  id: string;
  name: string;
  presetApplied?: string;
  elements: StudioElement[];
}

export interface PhotoAsset {
  id: string;
  name: string;
  originalUrl: string;  // Full resolution DataURL or asset URL for 300 DPI export & print
  thumbnailUrl: string; // Lightweight thumbnail DataURL for smooth canvas interaction
  widthPx: number;
  heightPx: number;
}

export interface SavedTemplate {
  id: string;
  name: string;
  createdAt: number;
  paper: PaperSize;
  pages: StudioPage[];
  includePhotos: boolean;
  assets?: Record<string, PhotoAsset>;
}

export interface SmartGuide {
  type: 'vertical' | 'horizontal';
  positionMm: number;
  startMm: number;
  endMm: number;
}

export interface DistanceGuide {
  orientation: 'horizontal' | 'vertical';
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  distanceMm: number;
}

export interface StudioProjectState {
  projectName: string;
  paper: PaperSize;
  pages: StudioPage[];
  activePageIndex: number;
  assets: Record<string, PhotoAsset>;
  cutLineMode?: CutLineMode;
  showCutLines?: boolean;
  updatedAt: number;
}

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 0,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
};

import React, { useRef, useState } from 'react';
import {
  Bookmark,
  Circle,
  FileSpreadsheet,
  FolderHeart,
  GripVertical,
  ImagePlus,
  Images,
  LayoutGrid,
  Minus,
  Plus,
  PlusSquare,
  RectangleHorizontal,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  ElementType,
  PaperPresetId,
  PaperSize,
  PhotoAsset,
  SavedTemplate,
} from '../types/studio';
import {
  getPresetsGroupedBySize,
  mmToPx300Dpi,
  PRESET_SIZE_GROUPS,
  PresetClusterColor,
  PresetSizeGroupId,
} from '../utils/layoutMath';

export type SidebarTabId = 'library' | 'paper' | 'presets' | 'elements';
export type PresetsSubTabId = 'builtin' | 'saved';

interface LeftSidebarProps {
  activeTab: SidebarTabId;
  onSelectTab: (tab: SidebarTabId) => void;
  activePresetsSubTab: PresetsSubTabId;
  onSelectPresetsSubTab: (subTab: PresetsSubTabId) => void;
  paper: PaperSize;
  onSelectPaperPreset: (presetId: PaperPresetId) => void;
  onCustomPaperChange: (widthMm: number, heightMm: number) => void;
  onTogglePaperOrientation: () => void;
  activePresetId?: string;
  onApplyLayoutPreset: (presetId: string) => void;
  onAddElement: (type: ElementType) => void;
  onTriggerBatchUpload: () => void;
  onLoadSamplePhotos: (count: number) => void;
  isLoadingSamplePhotos: boolean;
  assets: Record<string, PhotoAsset>;
  assetUsageCounts: Record<string, number>;
  recentUploadedAssetIds: string[];
  onUploadFilesToLibrary: (files: File[]) => void;
  onAutoDistributeRecentUploads: () => void;
  onDismissRecentUploadsPrompt: () => void;
  onQuickPlaceAsset: (assetId: string) => void;
  onAutoFillFromLibrary: () => void;
  onDeleteAssetFromLibrary: (assetId: string) => void;
  onClearAllAssetsFromLibrary: () => void;
  savedTemplates: SavedTemplate[];
  onApplySavedTemplate: (template: SavedTemplate) => void;
  onDeleteSavedTemplate: (id: string) => void;
  onOpenSaveTemplate: () => void;
}

const PAPER_OPTIONS: Array<{
  id: PaperPresetId;
  label: string;
  desc: string;
  w: number;
  h: number;
}> = [
  { id: 'A4', label: 'Khổ A4 chuẩn', desc: '210 × 297 mm', w: 210, h: 297 },
  { id: 'A5', label: 'Khổ A5 chuẩn', desc: '148 × 210 mm', w: 148, h: 210 },
  {
    id: '10x15',
    label: 'Khổ 10×15 cm (4R)',
    desc: '100 × 150 mm',
    w: 100,
    h: 150,
  },
  {
    id: 'CUSTOM',
    label: 'Kích thước tùy chỉnh',
    desc: 'Nhập Rộng × Cao (mm)',
    w: 210,
    h: 297,
  },
];

const CLUSTER_COLOR_STYLES: Record<
  PresetClusterColor,
  {
    section: string;
    sectionActive: string;
    header: string;
    title: string;
    dims: string;
    dot: string;
    chipActive: string;
    itemActive: string;
    itemHover: string;
    badgeActive: string;
  }
> = {
  sky: {
    section: 'border-sky-500/30 bg-sky-950/20',
    sectionActive: 'border-sky-400/75 bg-sky-950/35',
    header: 'bg-sky-500/15 border-b border-sky-500/25',
    title: 'text-sky-100',
    dims: 'text-sky-300',
    dot: 'bg-sky-400',
    chipActive: 'bg-sky-600 border-sky-400 text-white',
    itemActive: 'bg-sky-500/25 border-sky-400 text-white',
    itemHover: 'hover:bg-sky-900/40 hover:border-sky-500/40',
    badgeActive: 'text-sky-200',
  },
  violet: {
    section: 'border-violet-500/30 bg-violet-950/20',
    sectionActive: 'border-violet-400/75 bg-violet-950/35',
    header: 'bg-violet-500/15 border-b border-violet-500/25',
    title: 'text-violet-100',
    dims: 'text-violet-300',
    dot: 'bg-violet-400',
    chipActive: 'bg-violet-600 border-violet-400 text-white',
    itemActive: 'bg-violet-500/25 border-violet-400 text-white',
    itemHover: 'hover:bg-violet-900/40 hover:border-violet-500/40',
    badgeActive: 'text-violet-200',
  },
  emerald: {
    section: 'border-emerald-500/30 bg-emerald-950/20',
    sectionActive: 'border-emerald-400/75 bg-emerald-950/35',
    header: 'bg-emerald-500/15 border-b border-emerald-500/25',
    title: 'text-emerald-100',
    dims: 'text-emerald-300',
    dot: 'bg-emerald-400',
    chipActive: 'bg-emerald-600 border-emerald-400 text-white',
    itemActive: 'bg-emerald-500/25 border-emerald-400 text-white',
    itemHover: 'hover:bg-emerald-900/40 hover:border-emerald-500/40',
    badgeActive: 'text-emerald-200',
  },
  amber: {
    section: 'border-amber-500/30 bg-amber-950/20',
    sectionActive: 'border-amber-400/75 bg-amber-950/35',
    header: 'bg-amber-500/15 border-b border-amber-500/25',
    title: 'text-amber-100',
    dims: 'text-amber-300',
    dot: 'bg-amber-400',
    chipActive: 'bg-amber-600 border-amber-400 text-white',
    itemActive: 'bg-amber-500/25 border-amber-400 text-white',
    itemHover: 'hover:bg-amber-900/40 hover:border-amber-500/40',
    badgeActive: 'text-amber-200',
  },
  rose: {
    section: 'border-rose-500/30 bg-rose-950/20',
    sectionActive: 'border-rose-400/75 bg-rose-950/35',
    header: 'bg-rose-500/15 border-b border-rose-500/25',
    title: 'text-rose-100',
    dims: 'text-rose-300',
    dot: 'bg-rose-400',
    chipActive: 'bg-rose-600 border-rose-400 text-white',
    itemActive: 'bg-rose-500/25 border-rose-400 text-white',
    itemHover: 'hover:bg-rose-900/40 hover:border-rose-500/40',
    badgeActive: 'text-rose-200',
  },
  teal: {
    section: 'border-teal-500/30 bg-teal-950/20',
    sectionActive: 'border-teal-400/75 bg-teal-950/35',
    header: 'bg-teal-500/15 border-b border-teal-500/25',
    title: 'text-teal-100',
    dims: 'text-teal-300',
    dot: 'bg-teal-400',
    chipActive: 'bg-teal-600 border-teal-400 text-white',
    itemActive: 'bg-teal-500/25 border-teal-400 text-white',
    itemHover: 'hover:bg-teal-900/40 hover:border-teal-500/40',
    badgeActive: 'text-teal-200',
  },
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onSelectTab,
  activePresetsSubTab,
  onSelectPresetsSubTab,
  paper,
  onSelectPaperPreset,
  onCustomPaperChange,
  onTogglePaperOrientation,
  activePresetId,
  onApplyLayoutPreset,
  onAddElement,
  onTriggerBatchUpload,
  onLoadSamplePhotos,
  isLoadingSamplePhotos,
  assets,
  assetUsageCounts,
  recentUploadedAssetIds,
  onUploadFilesToLibrary,
  onAutoDistributeRecentUploads,
  onDismissRecentUploadsPrompt,
  onQuickPlaceAsset,
  onAutoFillFromLibrary,
  onDeleteAssetFromLibrary,
  onClearAllAssetsFromLibrary,
  savedTemplates,
  onApplySavedTemplate,
  onDeleteSavedTemplate,
  onOpenSaveTemplate,
}) => {
  const [customW, setCustomW] = useState<string>(String(paper.widthMm));
  const [customH, setCustomH] = useState<string>(String(paper.heightMm));
  const [isLibraryDropOver, setIsLibraryDropOver] = useState<boolean>(false);
  const [selectedSizeGroup, setSelectedSizeGroup] = useState<
    PresetSizeGroupId | 'all'
  >('all');
  const [libraryColumns, setLibraryColumns] = useState<2 | 3 | 4>(() => {
    try {
      const saved = window.localStorage.getItem('photolayout_library_columns');
      if (saved === '3') return 3;
      if (saved === '4') return 4;
    } catch {
      // ignore storage errors
    }
    return 2;
  });
  const libraryFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSetLibraryColumns = (cols: 2 | 3 | 4) => {
    setLibraryColumns(cols);
    try {
      window.localStorage.setItem('photolayout_library_columns', String(cols));
    } catch {
      // ignore storage errors
    }
  };

  const assetList = Object.values(assets);

  // Đồng bộ ô nhập khi chọn khổ giấy có sẵn hoặc xoay trang
  React.useEffect(() => {
    setCustomW(String(paper.widthMm));
    setCustomH(String(paper.heightMm));
  }, [paper.widthMm, paper.heightMm]);

  const handleApplyCustomSize = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedW = Math.max(30, Math.min(1000, parseFloat(customW) || 210));
    const parsedH = Math.max(30, Math.min(1000, parseFloat(customH) || 297));
    onCustomPaperChange(parsedW, parsedH);
  };

  const isExternalFileDrag = (dt: DataTransfer | null): boolean => {
    if (!dt) return false;
    return Array.from(dt.types || []).includes('Files');
  };

  const handleLibraryDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isLibraryDropOver) {
      setIsLibraryDropOver(true);
    }
  };

  const handleLibraryDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsLibraryDropOver(false);
    }
  };

  const handleLibraryDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsLibraryDropOver(false);
    const droppedFiles = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (droppedFiles.length > 0) {
      onUploadFilesToLibrary(droppedFiles);
    }
  };

  return (
    <aside className="w-80 bg-slate-950 border-r border-slate-800 flex flex-col shrink-0 z-20 select-none">
      {/* Input ẩn nạp ảnh vào Thư viện */}
      <input
        ref={libraryFileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) {
            onUploadFilesToLibrary(files);
          }
          e.target.value = '';
        }}
      />

      {/* Thanh 4 tab điều hướng công cụ (Thư viện lên đầu tiên) */}
      <div
        role="tablist"
        aria-label="Công cụ dàn trang và thư viện ảnh"
        className="grid grid-cols-4 border-b border-slate-800 bg-slate-900/60 p-1 gap-1"
      >
        {(
          [
            { id: 'library', label: 'Thư viện', icon: Images },
            { id: 'paper', label: 'Khổ giấy', icon: FileSpreadsheet },
            { id: 'presets', label: 'Mẫu', icon: LayoutGrid },
            { id: 'elements', label: 'Phần tử', icon: PlusSquare },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-800 text-brand-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 mb-1" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nội dung chi tiết của từng Tab */}
      <div
        className={`flex-1 overflow-y-auto p-4 ${
          activeTab === 'library' && assetList.length === 0
            ? 'flex flex-col'
            : 'space-y-5'
        }`}
      >
        {/* TAB 1: KHỔ GIẤY */}
        {activeTab === 'paper' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xs font-semibold text-slate-200 mb-1">
                Chọn khổ giấy in chuẩn
              </h2>
              <p className="text-[11px] text-slate-400">
                Tất cả kích thước được tính chính xác theo milimet (mm) thực tế.
              </p>
            </div>

            <div className="space-y-2">
              {PAPER_OPTIONS.map((opt) => {
                const isSelected = paper.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectPaperPreset(opt.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-brand-600/15 border-brand-500 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-400">
                      {opt.id === paper.id
                        ? `${paper.widthMm}×${paper.heightMm}mm`
                        : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Chiều hướng trang giấy (Dọc / Ngang) */}
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Hướng trang giấy
                </span>
                <button
                  type="button"
                  onClick={onTogglePaperOrientation}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-brand-400 font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {paper.widthMm <= paper.heightMm
                      ? 'Đang dọc · Xoay ngang'
                      : 'Đang ngang · Xoay dọc'}
                  </span>
                </button>
              </div>
            </div>

            {/* Nhập kích thước tùy chỉnh theo mm */}
            <form
              onSubmit={handleApplyCustomSize}
              className="pt-3 border-t border-slate-800/80 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-200">
                Nhập kích thước tùy chỉnh (mm)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="custom-paper-w"
                    className="block text-[11px] text-slate-400 mb-1"
                  >
                    Rộng (mm)
                  </label>
                  <input
                    id="custom-paper-w"
                    type="number"
                    step="0.1"
                    min="30"
                    max="1000"
                    value={customW}
                    onChange={(e) => setCustomW(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-paper-h"
                    className="block text-[11px] text-slate-400 mb-1"
                  >
                    Cao (mm)
                  </label>
                  <input
                    id="custom-paper-h"
                    type="number"
                    step="0.1"
                    min="30"
                    max="1000"
                    value={customH}
                    onChange={(e) => setCustomH(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
              >
                Áp dụng kích thước mm
              </button>
            </form>

            {/* Thông tin quy đổi chuẩn 300 DPI */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
              <div className="text-[11px] font-medium text-slate-300">
                Độ phân giải xuất file 300 DPI:
              </div>
              <div className="text-xs font-mono-tabular text-brand-400 font-semibold">
                {mmToPx300Dpi(paper.widthMm)} × {mmToPx300Dpi(paper.heightMm)}{' '}
                pixels
              </div>
              <div className="text-[10px] text-slate-400">
                Công thức chuẩn: pixel = Math.round((mm / 25.4) × 300)
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MẪU (MẪU BỐ CỤC CÓ SẴN + ĐÃ LƯU) */}
        {activeTab === 'presets' && (
          <div className="space-y-4">
            {/* Bộ chuyển nhanh giữa Mẫu có sẵn và Mẫu đã lưu */}
            <div
              role="tablist"
              aria-label="Phân mục trong Mẫu"
              className="grid grid-cols-2 p-1 rounded-lg bg-slate-900 border border-slate-800 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activePresetsSubTab === 'builtin'}
                onClick={() => onSelectPresetsSubTab('builtin')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activePresetsSubTab === 'builtin'
                    ? 'bg-slate-800 text-brand-400 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Mẫu có sẵn</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activePresetsSubTab === 'saved'}
                onClick={() => onSelectPresetsSubTab('saved')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activePresetsSubTab === 'saved'
                    ? 'bg-slate-800 text-brand-400 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderHeart className="w-3.5 h-3.5" />
                <span>Đã lưu ({savedTemplates.length})</span>
              </button>
            </div>

            {activePresetsSubTab === 'builtin' && (
              <div className="space-y-4">
                {/* Bộ lọc nhanh theo cụm kích thước (gắn chấm màu đồng bộ khối bên dưới) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Mẫu theo kích thước
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      Khổ {paper.widthMm}×{paper.heightMm}mm
                    </span>
                  </div>

                  <div
                    role="group"
                    aria-label="Lọc nhanh theo cụm kích thước"
                    className="flex flex-wrap gap-1"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSizeGroup('all')}
                      aria-pressed={selectedSizeGroup === 'all'}
                      className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                        selectedSizeGroup === 'all'
                          ? 'bg-brand-600 border-brand-500 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      Tất cả
                    </button>
                    {PRESET_SIZE_GROUPS.map((group) => {
                      const isSelected = selectedSizeGroup === group.id;
                      const palette = CLUSTER_COLOR_STYLES[group.color];
                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => setSelectedSizeGroup(group.id)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? palette.chipActive
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isSelected ? 'bg-white' : palette.dot
                            }`}
                          />
                          <span>{group.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Danh sách các cụm kích thước phân tách bằng khối màu riêng biệt */}
                <div className="space-y-3">
                  {getPresetsGroupedBySize(selectedSizeGroup).map(
                    ({ group, presets }) => {
                      const hasActivePreset = presets.some(
                        (p) => p.id === activePresetId
                      );
                      const palette = CLUSTER_COLOR_STYLES[group.color];
                      return (
                        <section
                          key={group.id}
                          data-testid={`preset-size-group-${group.id}`}
                          data-cluster-color={group.color}
                          aria-label={group.title}
                          className={`rounded-lg border overflow-hidden transition-colors ${
                            hasActivePreset
                              ? palette.sectionActive
                              : palette.section
                          }`}
                        >
                          <div
                            className={`px-3 py-2 flex items-center justify-between gap-2 ${palette.header}`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-2 h-2 rounded-full shrink-0 ${palette.dot}`}
                              />
                              <span
                                className={`text-xs font-semibold truncate ${palette.title}`}
                              >
                                {group.title}
                              </span>
                            </div>
                            <span
                              className={`text-[10px] font-mono-tabular font-medium shrink-0 ${palette.dims}`}
                            >
                              {group.dimensionsLabel}
                            </span>
                          </div>

                          <div className="p-1.5 space-y-1">
                            {presets.map((preset) => {
                              const isCurrent = activePresetId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  data-preset-id={preset.id}
                                  onClick={() => onApplyLayoutPreset(preset.id)}
                                  className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                                    isCurrent
                                      ? palette.itemActive
                                      : `bg-slate-950/65 border-transparent text-slate-200 ${palette.itemHover}`
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium leading-tight">
                                      {preset.shortName}
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono-tabular shrink-0 ${
                                        isCurrent
                                          ? palette.badgeActive
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {preset.badge}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                                    {preset.description}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {activePresetsSubTab === 'saved' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-semibold text-slate-200">
                      Mẫu đã lưu của tôi ({savedTemplates.length})
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Lưu trữ bền vững trong IndexedDB trên trình duyệt
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSaveTemplate}
                    className="px-2.5 py-1.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    + Lưu mẫu hiện tại
                  </button>
                </div>

                {savedTemplates.length === 0 ? (
                  <div className="p-6 rounded-lg bg-slate-900/60 border border-slate-800 text-center space-y-2">
                    <Bookmark className="w-7 h-7 text-slate-500 mx-auto" />
                    <div className="text-xs font-medium text-slate-300">
                      Chưa có mẫu riêng nào được lưu
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Bấm nút &ldquo;Lưu thành mẫu&rdquo; để lưu lại khổ giấy,
                      vị trí các khung, viền, chữ và đường kẻ cho lần in sau.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {savedTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-white">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                              {tpl.paper.widthMm}×{tpl.paper.heightMm} mm ·{' '}
                              {tpl.pages.length} trang ·{' '}
                              {tpl.includePhotos ? 'Kèm ảnh' : 'Chỉ khung'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedTemplate(tpl.id)}
                            title={`Xóa mẫu ${tpl.name}`}
                            aria-label={`Xóa mẫu ${tpl.name}`}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onApplySavedTemplate(tpl)}
                          className="w-full py-1.5 rounded bg-slate-800 hover:bg-brand-600 text-slate-200 hover:text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          Mở mẫu này
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: THƯ VIỆN ẢNH KÉO THẢ */}
        {activeTab === 'library' && (
          <div
            onDragOver={handleLibraryDragOver}
            onDragLeave={handleLibraryDragLeave}
            onDrop={handleLibraryDrop}
            className={
              assetList.length === 0
                ? 'flex-1 flex flex-col min-h-full'
                : 'space-y-4 min-h-full'
            }
          >
            {assetList.length === 0 ? (
              /* Khi thư viện đang trống: mở rộng toàn bộ khu vực bên trái thành vùng kéo thả ảnh cỡ lớn */
              <div
                data-testid="library-dropzone"
                data-empty-expanded="true"
                className={`flex-1 min-h-full p-6 rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-center text-center gap-4 ${
                  isLibraryDropOver
                    ? 'border-brand-400 bg-brand-500/20 shadow-inner'
                    : 'border-slate-700 bg-slate-900/70 hover:border-brand-500/60 hover:bg-slate-900/90'
                }`}
              >
                <div className="w-16 h-16 rounded-full bg-brand-600/15 border border-brand-500/30 flex items-center justify-center">
                  <UploadCloud className="w-8 h-8 text-brand-400" />
                </div>

                <div className="space-y-1.5 max-w-[220px]">
                  <div className="text-sm font-semibold text-white">
                    Kéo thả ảnh từ máy tính vào đây
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Thả nhiều ảnh cùng lúc vào bất kỳ vị trí nào trong vùng này để
                    nạp vào thư viện và rải lên trang in.
                  </p>
                </div>

                <div className="w-full max-w-[210px] space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => libraryFileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Tải ảnh từ máy tính</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingSamplePhotos}
                    onClick={() => onLoadSamplePhotos(4)}
                    className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-medium border border-slate-700/80 transition-colors cursor-pointer"
                  >
                    Nạp 4 ảnh mẫu
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Vùng kéo thả tải thêm ảnh khi thư viện đã có ảnh */}
                <div
                  data-testid="library-dropzone"
                  data-empty-expanded="false"
                  className={`p-3.5 rounded-lg border-2 border-dashed transition-colors text-center space-y-2.5 ${
                    isLibraryDropOver
                      ? 'border-brand-500 bg-brand-500/15'
                      : 'border-slate-700 bg-slate-900/80 hover:border-slate-600'
                  }`}
                >
                  <UploadCloud className="w-6 h-6 text-brand-400 mx-auto" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-white">
                      Kéo thả ảnh từ máy tính vào đây
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Hoặc kéo ảnh bên dưới thả trực tiếp vào khung trên trang giấy
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => libraryFileInputRef.current?.click()}
                      className="flex-1 py-1.5 px-2.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Tải ảnh lên</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAutoFillFromLibrary}
                      title="Tự động điền các ảnh trong thư viện vào các khung còn trống"
                      className="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Điền tự động
                    </button>
                  </div>
                </div>

                {/* Gợi ý rải ảnh tự động ngay sau khi vừa kéo thả / tải ảnh mới vào thư viện */}
                {recentUploadedAssetIds.length > 0 && (
                  <div
                    data-testid="auto-distribute-prompt"
                    className="p-2.5 rounded-lg bg-brand-600/15 border border-brand-500/60 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-brand-300">
                        Vừa nạp xong {recentUploadedAssetIds.length} ảnh mới
                      </span>
                      <button
                        type="button"
                        onClick={onDismissRecentUploadsPrompt}
                        aria-label="Đóng gợi ý rải ảnh tự động"
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onAutoDistributeRecentUploads}
                      className="w-full py-2 px-2.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Bạn có muốn rải ảnh tự động luôn không?</span>
                    </button>
                  </div>
                )}

                {/* Tiêu đề danh sách ảnh + Chọn 2/3/4 cột + Nút Xoá hết */}
                <div className="flex items-center justify-between gap-1.5 text-xs">
                  <span className="font-semibold text-slate-200 whitespace-nowrap">
                    Thư viện ({assetList.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div
                      role="group"
                      aria-label="Số hình trên 1 dòng"
                      className="flex items-center bg-slate-900 border border-slate-800 rounded p-0.5"
                    >
                      {([2, 3, 4] as const).map((cols) => (
                        <button
                          key={cols}
                          type="button"
                          onClick={() => handleSetLibraryColumns(cols)}
                          aria-pressed={libraryColumns === cols}
                          aria-label={`Hiển thị ${cols} hình trên 1 dòng`}
                          title={`Hiển thị ${cols} hình trên 1 dòng`}
                          className={`w-5 h-5 rounded text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer flex items-center justify-center ${
                            libraryColumns === cols
                              ? 'bg-brand-600 text-white'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {cols}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={onClearAllAssetsFromLibrary}
                      title="Xóa toàn bộ ảnh khỏi thư viện"
                      aria-label="Xoá hết ảnh trong thư viện"
                      className="flex items-center gap-1 px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 hover:text-rose-100 border border-rose-800/60 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Xoá hết</span>
                    </button>
                  </div>
                </div>

                {/* Lưới ảnh hiển thị đúng phương (2/3/4 hình mỗi dòng, không tên file, overlay Dùng: N) */}
                <div
                  data-testid="photo-library-grid"
                    data-columns={libraryColumns}
                    className={
                      libraryColumns === 4
                        ? 'columns-4 gap-1'
                        : libraryColumns === 3
                        ? 'columns-3 gap-1.5'
                        : 'columns-2 gap-2'
                    }
                  >
                    {assetList.map((asset) => {
                      const usedCount = assetUsageCounts[asset.id] || 0;
                      const rawRatio =
                        asset.widthPx > 0 && asset.heightPx > 0
                          ? asset.widthPx / asset.heightPx
                          : 1;
                      const clampedRatio = Math.max(
                        0.55,
                        Math.min(1.85, rawRatio)
                      );
                      return (
                        <div
                          key={asset.id}
                          draggable
                          title={`${asset.name} (Kéo thả vào khung hoặc nhấp đúp để đặt nhanh)`}
                          data-library-asset-id={asset.id}
                          data-orientation={
                            rawRatio < 0.95
                              ? 'portrait'
                              : rawRatio > 1.05
                              ? 'landscape'
                              : 'square'
                          }
                          onDoubleClick={() => onQuickPlaceAsset(asset.id)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/x-studio-asset-id',
                              asset.id
                            );
                            e.dataTransfer.setData('text/plain', asset.id);
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          className={`group break-inside-avoid rounded-md bg-slate-900 border border-slate-800 hover:border-brand-500/80 overflow-hidden cursor-grab active:cursor-grabbing transition-colors ${
                            libraryColumns === 4
                              ? 'mb-1'
                              : libraryColumns === 3
                              ? 'mb-1.5'
                              : 'mb-2'
                          }`}
                        >
                          <div
                            className="relative w-full bg-slate-950 overflow-hidden"
                            style={{ aspectRatio: String(clampedRatio) }}
                          >
                            <img
                              src={asset.thumbnailUrl || asset.originalUrl}
                              alt={asset.name}
                              referrerPolicy="no-referrer"
                              draggable={false}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />

                            {/* Biểu tượng kéo thả hiện nhẹ khi hover */}
                            <div className="absolute top-1 left-1 p-0.5 rounded bg-slate-950/75 text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                              <GripVertical className="w-3 h-3" />
                            </div>

                            {/* Nút xóa ảnh khỏi thư viện */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteAssetFromLibrary(asset.id);
                              }}
                              title={`Xóa ${asset.name} khỏi thư viện`}
                              aria-label={`Xóa ảnh ${asset.name} khỏi thư viện`}
                              className="absolute top-1 right-1 p-1 rounded bg-slate-950/80 hover:bg-rose-600 text-slate-300 hover:text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>

                            {/* Overlay số lần sử dụng ("Dùng: N") ngay trên hình */}
                            {usedCount > 0 && (
                              <span
                                data-testid="asset-usage-overlay"
                                className={`absolute bottom-1 left-1 rounded bg-slate-950/80 text-emerald-400 font-mono-tabular font-semibold leading-none whitespace-nowrap pointer-events-none shadow-xs ${
                                  libraryColumns === 4
                                    ? 'px-1 py-0.5 text-[9px]'
                                    : 'px-1.5 py-0.5 text-[10px]'
                                }`}
                              >
                                Dùng: {usedCount}
                              </span>
                            )}

                            {/* Nút đặt nhanh vào khung (overlay góc dưới phải khi hover) */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickPlaceAsset(asset.id);
                              }}
                              title={`Đặt ${asset.name} vào khung đang chọn hoặc khung trống tiếp theo`}
                              aria-label={`Đặt ảnh ${asset.name} vào khung`}
                              className="absolute bottom-1 right-1 p-1 rounded bg-brand-600/90 hover:bg-brand-500 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shadow"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: THÊM PHẦN TỬ */}
        {activeTab === 'elements' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xs font-semibold text-slate-200 mb-1">
                Thêm phần tử lên trang hiện tại
              </h2>
              <p className="text-[11px] text-slate-400">
                Sau khi thêm, bạn có thể kéo thả hoặc nhập tọa độ mm chính xác ở
                cột phải.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onAddElement('rect-frame')}
                className="w-full p-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-brand-400 shrink-0">
                  <RectangleHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Khung ảnh chữ nhật
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Khung ảnh tiêu chuẩn 60×90 mm (tùy chỉnh tự do)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onAddElement('polaroid-frame')}
                className="w-full p-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                  <Square className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Khung ảnh Polaroid 6×9 cm
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Có sẵn viền trắng 4mm và chân ghi chú 16mm
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onAddElement('circle-frame')}
                className="w-full p-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-sky-400 shrink-0">
                  <Circle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Khung ảnh hình tròn
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Khung cắt tròn / elip cho huy hiệu, sticker hoặc ảnh chân
                    dung
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onAddElement('text')}
                className="w-full p-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                  <Type className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Chữ & Tiêu đề (Text)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Tùy chỉnh phông chữ, kích thước mm, màu sắc, căn lề
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onAddElement('line')}
                className="w-full p-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-purple-400 shrink-0">
                  <Minus className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    Đường kẻ / Đường cắt (Line)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Tùy chỉnh độ dày mm, màu sắc, nét liền hoặc nét đứt
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

      </div>
    </aside>
  );
};

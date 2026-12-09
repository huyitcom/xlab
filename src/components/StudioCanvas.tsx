import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Group,
  ImagePlus,
  Maximize2,
  Plus,
  RotateCw,
  Scissors,
  Trash2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CutLineMode,
  DistanceGuide,
  PaperSize,
  PhotoAsset,
  SmartGuide,
  StudioElement,
  StudioPage,
} from '../types/studio';
import {
  BoundingBoxMm,
  clampPhotoOffsetsToPreventWhiteGaps,
  computeCutGuides,
  computeSmartGuidesAndSnap,
  getFrameInnerSlotMm,
  isPhotoFrameElement,
  roundMm,
  syncPhotoRotationAndClampOnResize,
} from '../utils/layoutMath';
import { FilteredPhotoCanvas } from './FilteredPhotoCanvas';

interface StudioCanvasProps {
  paper: PaperSize;
  pages: StudioPage[];
  activePageIndex: number;
  selectedIds: string[];
  cropModeElementId: string | null;
  assets: Record<string, PhotoAsset>;
  zoom: number;
  onZoomChange: (newZoom: number) => void;
  onSelectElements: (ids: string[]) => void;
  onSetCropModeElement: (id: string | null) => void;
  onUpdateElements: (
    updater: (elements: StudioElement[]) => StudioElement[],
    recordHistory?: boolean
  ) => void;
  onCommitHistory: () => void;
  onTriggerBatchUpload: (targetFrameId?: string) => void;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onDropAssetOnFrame: (frameId: string, assetId: string) => void;
  onDropAssetOnPaper: (assetId: string, dropXMm: number, dropYMm: number) => void;
  onDropFilesOnCanvas: (files: File[], targetFrameId: string | null) => void;
  cutLineMode: CutLineMode;
  onChangeCutLineMode: (mode: CutLineMode) => void;
}

type InteractionMode =
  | {
      type: 'move';
      startX: number;
      startY: number;
      primaryId: string;
      initialPositions: Record<
        string,
        { xMm: number; yMm: number; widthMm: number; heightMm: number }
      >;
      hasMoved: boolean;
    }
  | {
      type: 'resize';
      handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
      elementId: string;
      startX: number;
      startY: number;
      initXMm: number;
      initYMm: number;
      initWMm: number;
      initHMm: number;
    }
  | {
      type: 'rotate';
      elementId: string;
      centerXScreen: number;
      centerYScreen: number;
      startAngleDeg: number;
      initRotation: number;
    }
  | {
      type: 'pan-image';
      elementId: string;
      startX: number;
      startY: number;
      initOffsetX: number;
      initOffsetY: number;
      frameWidthPx: number;
      frameHeightPx: number;
    }
  | {
      type: 'marquee';
      startXMm: number;
      startYMm: number;
      currentXMm: number;
      currentYMm: number;
    };

// Quy đổi 1mm = 3.2px ở mức zoom 100% để trang A4 (210x297mm -> 672x950px) hiển thị rõ nét trên màn hình
const BASE_PX_PER_MM = 2.8;

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  paper,
  pages,
  activePageIndex,
  selectedIds,
  cropModeElementId,
  assets,
  zoom,
  onZoomChange,
  onSelectElements,
  onSetCropModeElement,
  onUpdateElements,
  onCommitHistory,
  onTriggerBatchUpload,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onGroupSelected,
  onUngroupSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onDropAssetOnFrame,
  onDropAssetOnPaper,
  onDropFilesOnCanvas,
  cutLineMode,
  onChangeCutLineMode,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [interaction, setInteraction] = useState<InteractionMode | null>(null);
  const [activeGuides, setActiveGuides] = useState<SmartGuide[]>([]);
  const [activeDistances, setActiveDistances] = useState<DistanceGuide[]>([]);
  const [dragOverFrameId, setDragOverFrameId] = useState<string | null>(null);
  const [isDragOverPaper, setIsDragOverPaper] = useState<boolean>(false);

  const extractDroppedAssetId = (dt: DataTransfer): string | null => {
    const customId = dt.getData('application/x-studio-asset-id');
    if (customId && assets[customId]) return customId;
    const textId = dt.getData('text/plain');
    if (textId && assets[textId]) return textId;
    return null;
  };

  const currentPage = pages[activePageIndex] || pages[0];
  const pxPerMm = BASE_PX_PER_MM * zoom;
  const paperWidthPx = paper.widthMm * pxPerMm;
  const paperHeightPx = paper.heightMm * pxPerMm;

  const fitZoomToViewport = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const availW = Math.max(320, vp.clientWidth - 96);
    const availH = Math.max(280, vp.clientHeight - 140);
    const idealZoomW = availW / (paper.widthMm * BASE_PX_PER_MM);
    const idealZoomH = availH / (paper.heightMm * BASE_PX_PER_MM);
    const nextZoom = Math.max(0.3, Math.min(2.2, Math.round(Math.min(idealZoomW, idealZoomH) * 20) / 20));
    onZoomChange(nextZoom);
  };

  // Tự động căn vừa khung nhìn khi đổi khổ giấy
  useEffect(() => {
    fitZoomToViewport();
  }, [paper.widthMm, paper.heightMm]);

  // Xử lý kéo chuột toàn cục trên window
  useEffect(() => {
    if (!interaction) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (interaction.type === 'move') {
        const dxMm = (e.clientX - interaction.startX) / pxPerMm;
        const dyMm = (e.clientY - interaction.startY) / pxPerMm;
        const primaryInit = interaction.initialPositions[interaction.primaryId];
        if (!primaryInit) return;

        const movingBox: BoundingBoxMm = {
          id: interaction.primaryId,
          xMm: roundMm(primaryInit.xMm + dxMm),
          yMm: roundMm(primaryInit.yMm + dyMm),
          widthMm: primaryInit.widthMm,
          heightMm: primaryInit.heightMm,
        };

        const movingIds = new Set(Object.keys(interaction.initialPositions));
        const otherBoxes: BoundingBoxMm[] = currentPage.elements
          .filter((el) => !movingIds.has(el.id))
          .map((el) => ({
            id: el.id,
            xMm: el.xMm,
            yMm: el.yMm,
            widthMm: el.widthMm,
            heightMm: el.heightMm,
          }));

        const snapResult = computeSmartGuidesAndSnap(
          movingBox,
          otherBoxes,
          paper.widthMm,
          paper.heightMm,
          1.8
        );

        const actualDxMm = snapResult.snappedXMm - primaryInit.xMm;
        const actualDyMm = snapResult.snappedYMm - primaryInit.yMm;

        setActiveGuides(snapResult.guides);
        setActiveDistances(snapResult.distances);

        onUpdateElements(
          (prev) =>
            prev.map((el) => {
              const initPos = interaction.initialPositions[el.id];
              if (!initPos) return el;
              return {
                ...el,
                xMm: roundMm(initPos.xMm + actualDxMm),
                yMm: roundMm(initPos.yMm + actualDyMm),
              };
            }),
          false
        );
      } else if (interaction.type === 'resize') {
        const dxMm = (e.clientX - interaction.startX) / pxPerMm;
        const dyMm = (e.clientY - interaction.startY) / pxPerMm;

        let newX = interaction.initXMm;
        let newY = interaction.initYMm;
        let newW = interaction.initWMm;
        let newH = interaction.initHMm;
        const minSizeMm = 5;

        const h = interaction.handle;
        if (h.includes('e')) {
          newW = Math.max(minSizeMm, roundMm(interaction.initWMm + dxMm));
        }
        if (h.includes('s')) {
          newH = Math.max(minSizeMm, roundMm(interaction.initHMm + dyMm));
        }
        if (h.includes('w')) {
          const proposedW = roundMm(interaction.initWMm - dxMm);
          if (proposedW >= minSizeMm) {
            newW = proposedW;
            newX = roundMm(interaction.initXMm + dxMm);
          }
        }
        if (h.includes('n')) {
          const proposedH = roundMm(interaction.initHMm - dyMm);
          if (proposedH >= minSizeMm) {
            newH = proposedH;
            newY = roundMm(interaction.initYMm + dyMm);
          }
        }

        onUpdateElements(
          (prev) =>
            prev.map((el) => {
              if (el.id !== interaction.elementId) return el;
              const resizedEl: StudioElement = {
                ...el,
                xMm: newX,
                yMm: newY,
                widthMm: newW,
                heightMm: newH,
              };
              const asset = resizedEl.imageId ? assets[resizedEl.imageId] : undefined;
              if (asset && isPhotoFrameElement(resizedEl)) {
                resizedEl.imageAdjustments = syncPhotoRotationAndClampOnResize(
                  el,
                  resizedEl,
                  asset.widthPx,
                  asset.heightPx
                );
              }
              return resizedEl;
            }),
          false
        );
      } else if (interaction.type === 'rotate') {
        const angleRad = Math.atan2(
          e.clientY - interaction.centerYScreen,
          e.clientX - interaction.centerXScreen
        );
        const angleDeg = (angleRad * 180) / Math.PI;
        let nextRotation = Math.round(
          interaction.initRotation + (angleDeg - interaction.startAngleDeg)
        );
        // Hít nhẹ vào các góc 0, 90, 180, -90 nếu giữ gần
        for (const cardinal of [-180, -90, 0, 90, 180]) {
          if (Math.abs(nextRotation - cardinal) <= 3) {
            nextRotation = cardinal;
          }
        }
        onUpdateElements(
          (prev) =>
            prev.map((el) =>
              el.id === interaction.elementId
                ? { ...el, rotation: nextRotation }
                : el
            ),
          false
        );
      } else if (interaction.type === 'pan-image') {
        const dxPx = e.clientX - interaction.startX;
        const dyPx = e.clientY - interaction.startY;
        const dOffsetX = (dxPx / Math.max(20, interaction.frameWidthPx)) * 100;
        const dOffsetY = (dyPx / Math.max(20, interaction.frameHeightPx)) * 100;

        onUpdateElements(
          (prev) =>
            prev.map((el) => {
              if (el.id !== interaction.elementId) return el;
              const rawOffsetX =
                Math.round((interaction.initOffsetX + dOffsetX) * 10) / 10;
              const rawOffsetY =
                Math.round((interaction.initOffsetY + dOffsetY) * 10) / 10;
              const asset = el.imageId ? assets[el.imageId] : undefined;
              if (asset) {
                const slot = getFrameInnerSlotMm(el);
                const clamped = clampPhotoOffsetsToPreventWhiteGaps(
                  asset.widthPx,
                  asset.heightPx,
                  slot.widthMm,
                  slot.heightMm,
                  {
                    scale: el.imageAdjustments.scale,
                    rotation: el.imageAdjustments.rotation,
                    offsetX: rawOffsetX,
                    offsetY: rawOffsetY,
                  }
                );
                return {
                  ...el,
                  imageAdjustments: {
                    ...el.imageAdjustments,
                    offsetX: clamped.offsetX,
                    offsetY: clamped.offsetY,
                    scale: clamped.scale,
                  },
                };
              }
              return {
                ...el,
                imageAdjustments: {
                  ...el.imageAdjustments,
                  offsetX: Math.max(-150, Math.min(150, rawOffsetX)),
                  offsetY: Math.max(-150, Math.min(150, rawOffsetY)),
                },
              };
            }),
          false
        );
      } else if (interaction.type === 'marquee') {
        const paperRect = paperRef.current?.getBoundingClientRect();
        if (!paperRect) return;
        const curXMm = (e.clientX - paperRect.left) / pxPerMm;
        const curYMm = (e.clientY - paperRect.top) / pxPerMm;
        setInteraction({
          ...interaction,
          currentXMm: curXMm,
          currentYMm: curYMm,
        });

        const minX = Math.min(interaction.startXMm, curXMm);
        const maxX = Math.max(interaction.startXMm, curXMm);
        const minY = Math.min(interaction.startYMm, curYMm);
        const maxY = Math.max(interaction.startYMm, curYMm);

        const hits = currentPage.elements
          .filter((el) => {
            const elRight = el.xMm + el.widthMm;
            const elBottom = el.yMm + el.heightMm;
            return el.xMm < maxX && elRight > minX && el.yMm < maxY && elBottom > minY;
          })
          .map((el) => el.id);
        onSelectElements(hits);
      }
    };

    const handleMouseUp = () => {
      if (
        interaction.type === 'move' ||
        interaction.type === 'resize' ||
        interaction.type === 'rotate' ||
        interaction.type === 'pan-image'
      ) {
        onCommitHistory();
      }
      setInteraction(null);
      setActiveGuides([]);
      setActiveDistances([]);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [interaction, pxPerMm, currentPage.elements, paper.widthMm, paper.heightMm, assets]);

  const handleElementMouseDown = (
    e: React.MouseEvent,
    el: StudioElement
  ) => {
    e.stopPropagation();

    const isPhotoWithAsset = isPhotoFrameElement(el) && Boolean(el.imageId);
    const slotMm = getFrameInnerSlotMm(el);

    // Đè phím Shift + Click vào khung đã có ảnh -> Kích hoạt ngay chế độ "Căn chỉnh ảnh trong khung" và cho phép kéo ảnh tức thì
    if (e.shiftKey && isPhotoWithAsset) {
      onSelectElements([el.id]);
      onSetCropModeElement(el.id);
      setInteraction({
        type: 'pan-image',
        elementId: el.id,
        startX: e.clientX,
        startY: e.clientY,
        initOffsetX: el.imageAdjustments.offsetX,
        initOffsetY: el.imageAdjustments.offsetY,
        frameWidthPx: slotMm.widthMm * pxPerMm,
        frameHeightPx: slotMm.heightMm * pxPerMm,
      });
      return;
    }

    // Nếu đang ở chế độ căn chỉnh ảnh bên trong khung (Crop/Pan mode)
    if (cropModeElementId === el.id && el.imageId) {
      setInteraction({
        type: 'pan-image',
        elementId: el.id,
        startX: e.clientX,
        startY: e.clientY,
        initOffsetX: el.imageAdjustments.offsetX,
        initOffsetY: el.imageAdjustments.offsetY,
        frameWidthPx: slotMm.widthMm * pxPerMm,
        frameHeightPx: slotMm.heightMm * pxPerMm,
      });
      return;
    }

    // Nếu nhấp sang khung khác khi đang bật cropMode thì tắt cropMode
    if (cropModeElementId && cropModeElementId !== el.id) {
      onSetCropModeElement(null);
    }

    let nextSelectedIds = selectedIds;
    const isMultiSelectToggle =
      e.ctrlKey || e.metaKey || (e.shiftKey && !isPhotoWithAsset);
    if (isMultiSelectToggle) {
      if (selectedIds.includes(el.id)) {
        nextSelectedIds = selectedIds.filter((id) => id !== el.id);
      } else {
        nextSelectedIds = [...selectedIds, el.id];
      }
      onSelectElements(nextSelectedIds);
    } else if (!selectedIds.includes(el.id)) {
      // Nếu phần tử thuộc 1 nhóm (Group), chọn tất cả phần tử cùng nhóm
      if (el.groupId) {
        const groupMembers = currentPage.elements
          .filter((item) => item.groupId === el.groupId)
          .map((item) => item.id);
        nextSelectedIds = groupMembers;
      } else {
        nextSelectedIds = [el.id];
      }
      onSelectElements(nextSelectedIds);
    }

    // Chuẩn bị vị trí ban đầu cho tất cả phần tử đang được chọn (hoặc cùng nhóm)
    const movingIdSet = new Set(nextSelectedIds);
    for (const item of currentPage.elements) {
      if (nextSelectedIds.includes(item.id) && item.groupId) {
        currentPage.elements
          .filter((g) => g.groupId === item.groupId)
          .forEach((g) => movingIdSet.add(g.id));
      }
    }

    const initialPositions: Record<
      string,
      { xMm: number; yMm: number; widthMm: number; heightMm: number }
    > = {};
    for (const item of currentPage.elements) {
      if (movingIdSet.has(item.id)) {
        initialPositions[item.id] = {
          xMm: item.xMm,
          yMm: item.yMm,
          widthMm: item.widthMm,
          heightMm: item.heightMm,
        };
      }
    }

    setInteraction({
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      primaryId: el.id,
      initialPositions,
      hasMoved: false,
    });
  };

  const handlePaperBackgroundMouseDown = (e: React.MouseEvent) => {
    if (e.target !== e.currentTarget) return;
    onSetCropModeElement(null);
    if (!e.shiftKey) {
      onSelectElements([]);
    }
    const paperRect = paperRef.current?.getBoundingClientRect();
    if (!paperRect) return;
    const startXMm = (e.clientX - paperRect.left) / pxPerMm;
    const startYMm = (e.clientY - paperRect.top) / pxPerMm;
    setInteraction({
      type: 'marquee',
      startXMm,
      startYMm,
      currentXMm: startXMm,
      currentYMm: startYMm,
    });
  };

  const selectedElements = currentPage.elements.filter((el) =>
    selectedIds.includes(el.id)
  );
  const singleSelected =
    selectedElements.length === 1 ? selectedElements[0] : null;
  const hasGroupInSelection = selectedElements.some((el) => Boolean(el.groupId));

  // Thước đo milimet dọc theo cạnh trên và cạnh trái tờ giấy
  const rulerTicksX: number[] = [];
  for (let mm = 0; mm <= paper.widthMm; mm += 10) {
    rulerTicksX.push(mm);
  }
  const rulerTicksY: number[] = [];
  for (let mm = 0; mm <= paper.heightMm; mm += 10) {
    rulerTicksY.push(mm);
  }

  return (
    <main className="flex-1 flex flex-col bg-slate-900 overflow-hidden relative select-none">
      {/* Thanh công cụ ngữ cảnh nổi phía trên Canvas */}
      <div className="h-11 px-4 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 z-20">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-medium text-slate-200 whitespace-nowrap">
            {paper.name} ({paper.widthMm} × {paper.heightMm} mm)
          </span>
          <span aria-hidden="true" className="text-slate-700">
            |
          </span>
          <div
            role="group"
            aria-label="Chế độ đường cắt mờ"
            className="flex items-center gap-1.5 shrink-0"
          >
            <span className="flex items-center gap-1 text-slate-300 font-medium whitespace-nowrap">
              <Scissors className="w-3.5 h-3.5 text-brand-400" />
              <span>Đường cắt mờ</span>
            </span>
            <div className="flex items-center gap-0.5 bg-slate-950 p-0.5 rounded border border-slate-800">
              {(
                [
                  { id: 'off', label: 'Tắt', title: 'Tắt đường cắt mờ' },
                  {
                    id: 'single',
                    label: 'Đơn',
                    title:
                      'Đường cắt đơn — 1 đường cắt chung ở giữa khe hở giữa các khung (cắt nhanh 1 nhát)',
                  },
                  {
                    id: 'double',
                    label: 'Đôi',
                    title:
                      'Đường cắt đôi — viền cắt riêng quanh từng khung ảnh (2 đường cắt ở hai bên khe hở)',
                  },
                ] as const
              ).map((opt) => {
                const isActive = cutLineMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onChangeCutLineMode(opt.id)}
                    title={opt.title}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? opt.id === 'off'
                          ? 'bg-slate-700 text-white'
                          : 'bg-brand-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {singleSelected && isPhotoFrameElement(singleSelected) && (
            <>
              <button
                type="button"
                onClick={() => onTriggerBatchUpload(singleSelected.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Thêm ảnh vào khung</span>
              </button>

              {singleSelected.imageId && (
                <button
                  type="button"
                  onClick={() =>
                    onSetCropModeElement(
                      cropModeElementId === singleSelected.id
                        ? null
                        : singleSelected.id
                    )
                  }
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cropModeElementId === singleSelected.id
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>
                    {cropModeElementId === singleSelected.id
                      ? 'Xong căn chỉnh ảnh'
                      : 'Căn chỉnh ảnh trong khung'}
                  </span>
                </button>
              )}
            </>
          )}

          {selectedIds.length > 1 && (
            <button
              type="button"
              onClick={onGroupSelected}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Nhóm các khung đang chọn để di chuyển đồng bộ"
            >
              <Group className="w-3.5 h-3.5 text-brand-400" />
              <span>Nhóm ({selectedIds.length})</span>
            </button>
          )}

          {hasGroupInSelection && (
            <button
              type="button"
              onClick={onUngroupSelected}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ungroup className="w-3.5 h-3.5 text-amber-400" />
              <span>Bỏ nhóm</span>
            </button>
          )}

          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={onDuplicateSelected}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Nhân bản phần tử đang chọn (Ctrl+C / Ctrl+V)"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Nhân bản</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Xóa phần tử đang chọn (Delete)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Vùng làm việc trung tâm chứa tờ giấy theo tỷ lệ mm thực tế */}
      <div
        ref={viewportRef}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onSetCropModeElement(null);
            onSelectElements([]);
          }
        }}
        className="flex-1 overflow-auto flex items-center justify-center p-10 bg-[#1e2430] relative"
      >
        <div
          className="relative"
          style={{
            paddingTop: 22,
            paddingLeft: 22,
          }}
        >
          {/* Thước đo milimet ngang (Top Ruler) */}
          <div
            className="absolute top-0 left-[22px] h-[22px] bg-slate-800/90 border-b border-slate-700 flex items-end overflow-hidden text-[10px] font-mono-tabular text-slate-400"
            style={{ width: paperWidthPx }}
          >
            {rulerTicksX.map((mm) => (
              <div
                key={mm}
                className="absolute bottom-0 border-l border-slate-500/80 pl-1 leading-none pb-0.5"
                style={{ left: mm * pxPerMm, height: mm % 50 === 0 ? 14 : 9 }}
              >
                {mm % 20 === 0 ? mm : ''}
              </div>
            ))}
          </div>

          {/* Thước đo milimet dọc (Left Ruler) */}
          <div
            className="absolute top-[22px] left-0 w-[22px] bg-slate-800/90 border-r border-slate-700 overflow-hidden text-[10px] font-mono-tabular text-slate-400"
            style={{ height: paperHeightPx }}
          >
            {rulerTicksY.map((mm) => (
              <div
                key={mm}
                className="absolute right-0 border-t border-slate-500/80 pr-0.5 leading-none pt-0.5 text-right"
                style={{ top: mm * pxPerMm, width: mm % 50 === 0 ? 16 : 10 }}
              >
                {mm % 20 === 0 ? mm : ''}
              </div>
            ))}
          </div>

          {/* Ô góc thước (mm) */}
          <div className="absolute top-0 left-0 w-[22px] h-[22px] bg-slate-800 border-r border-b border-slate-700 flex items-center justify-center text-[9px] font-mono-tabular text-slate-400">
            mm
          </div>

          {/* Tờ giấy in (Canvas Paper) */}
          <div
            ref={paperRef}
            data-testid="studio-paper-canvas"
            onMouseDown={handlePaperBackgroundMouseDown}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!dragOverFrameId) {
                setIsDragOverPaper(true);
              }
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setIsDragOverPaper(false);
                setDragOverFrameId(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOverPaper(false);
              setDragOverFrameId(null);

              const droppedAssetId = extractDroppedAssetId(e.dataTransfer);
              if (droppedAssetId) {
                const paperRect = paperRef.current?.getBoundingClientRect();
                if (paperRect) {
                  const dropXMm = roundMm(
                    (e.clientX - paperRect.left) / pxPerMm
                  );
                  const dropYMm = roundMm(
                    (e.clientY - paperRect.top) / pxPerMm
                  );
                  onDropAssetOnPaper(droppedAssetId, dropXMm, dropYMm);
                }
                return;
              }

              const droppedFiles = Array.from(e.dataTransfer.files || []).filter(
                (f) => f.type.startsWith('image/')
              );
              if (droppedFiles.length > 0) {
                onDropFilesOnCanvas(droppedFiles, null);
              }
            }}
            className={`relative bg-white shadow-2xl transition-shadow ${
              isDragOverPaper && !dragOverFrameId
                ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-[#1e2430]'
                : ''
            }`}
            style={{
              width: paperWidthPx,
              height: paperHeightPx,
            }}
          >
            {/* Lưới nền rất mờ hỗ trợ căn mắt */}
            <div
              className="absolute inset-0 pointer-events-none opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)',
                backgroundSize: `${10 * pxPerMm}px ${10 * pxPerMm}px`,
              }}
            />

            {/* Danh sách các phần tử trên trang */}
            {currentPage.elements.map((el, elIdx) => {
              const isSelected = selectedIds.includes(el.id);
              const isCropMode = cropModeElementId === el.id;
              const isDragTarget = dragOverFrameId === el.id;
              const isPhotoFrame = isPhotoFrameElement(el);
              const xPx = el.xMm * pxPerMm;
              const yPx = el.yMm * pxPerMm;
              const wPx = el.widthMm * pxPerMm;
              const hPx = el.heightMm * pxPerMm;
              const borderPx = (el.borderWidthMm || 0) * pxPerMm;
              const asset = el.imageId ? assets[el.imageId] : undefined;
              const elementLabel =
                el.name || `Phần tử ${el.type} #${elIdx + 1}`;

              return (
                <div
                  key={el.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${elementLabel} (${el.widthMm}×${el.heightMm}mm)`}
                  data-element-id={el.id}
                  onMouseDown={(e) => handleElementMouseDown(e, el)}
                  onDragOver={(e) => {
                    if (!isPhotoFrame) return;
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'copy';
                    if (dragOverFrameId !== el.id) {
                      setDragOverFrameId(el.id);
                      setIsDragOverPaper(false);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!isPhotoFrame) return;
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverFrameId((prev) =>
                        prev === el.id ? null : prev
                      );
                    }
                  }}
                  onDrop={(e) => {
                    if (!isPhotoFrame) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverFrameId(null);
                    setIsDragOverPaper(false);

                    const droppedAssetId = extractDroppedAssetId(e.dataTransfer);
                    if (droppedAssetId) {
                      onDropAssetOnFrame(el.id, droppedAssetId);
                      return;
                    }

                    const droppedFiles = Array.from(
                      e.dataTransfer.files || []
                    ).filter((f) => f.type.startsWith('image/'));
                    if (droppedFiles.length > 0) {
                      onDropFilesOnCanvas(droppedFiles, el.id);
                    }
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (isPhotoFrame && el.imageId) {
                      onSetCropModeElement(
                        cropModeElementId === el.id ? null : el.id
                      );
                    } else if (isPhotoFrame && !el.imageId) {
                      onTriggerBatchUpload(el.id);
                    }
                  }}
                  onWheel={(e) => {
                    if (isCropMode && el.imageId) {
                      e.stopPropagation();
                      e.preventDefault();
                      const delta = e.deltaY < 0 ? 0.1 : -0.1;
                      onUpdateElements((prev) =>
                        prev.map((item) => {
                          if (item.id !== el.id) return item;
                          const nextScale = Math.max(
                            1,
                            Math.min(
                              4,
                              Math.round(
                                (item.imageAdjustments.scale + delta) * 100
                              ) / 100
                            )
                          );
                          const itemAsset = item.imageId
                            ? assets[item.imageId]
                            : undefined;
                          if (itemAsset) {
                            const slot = getFrameInnerSlotMm(item);
                            const clamped = clampPhotoOffsetsToPreventWhiteGaps(
                              itemAsset.widthPx,
                              itemAsset.heightPx,
                              slot.widthMm,
                              slot.heightMm,
                              {
                                scale: nextScale,
                                rotation: item.imageAdjustments.rotation,
                                offsetX: item.imageAdjustments.offsetX,
                                offsetY: item.imageAdjustments.offsetY,
                              }
                            );
                            return {
                              ...item,
                              imageAdjustments: {
                                ...item.imageAdjustments,
                                scale: clamped.scale,
                                offsetX: clamped.offsetX,
                                offsetY: clamped.offsetY,
                              },
                            };
                          }
                          return {
                            ...item,
                            imageAdjustments: {
                              ...item.imageAdjustments,
                              scale: nextScale,
                            },
                          };
                        })
                      );
                    }
                  }}
                  className={`absolute group ${
                    isCropMode
                      ? 'cursor-grab active:cursor-grabbing z-30'
                      : 'cursor-move'
                  }`}
                  style={{
                    left: xPx,
                    top: yPx,
                    width: wPx,
                    height: hPx,
                    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                    transformOrigin: 'center center',
                  }}
                >
                  {/* Nội dung hiển thị theo loại phần tử */}
                  {el.type === 'polaroid-frame' && (
                    <div
                      className="w-full h-full relative flex flex-col justify-between"
                      style={{
                        backgroundColor: el.backgroundColor || '#ffffff',
                        border:
                          borderPx > 0
                            ? `${Math.max(1, borderPx)}px solid ${el.borderColor || '#cbd5e1'}`
                            : '1px solid #e2e8f0',
                        paddingTop: (el.polaroidPaddingTopMm ?? 4) * pxPerMm,
                        paddingLeft: (el.polaroidPaddingSideMm ?? 4) * pxPerMm,
                        paddingRight: (el.polaroidPaddingSideMm ?? 4) * pxPerMm,
                        paddingBottom: (el.polaroidPaddingBottomMm ?? 16) * pxPerMm,
                      }}
                    >
                      <div className="w-full h-full relative overflow-hidden bg-slate-100 flex items-center justify-center">
                        {asset ? (
                          <FilteredPhotoCanvas
                            asset={asset}
                            widthPx={
                              wPx - (el.polaroidPaddingSideMm ?? 4) * 2 * pxPerMm
                            }
                            heightPx={
                              hPx -
                              ((el.polaroidPaddingTopMm ?? 4) +
                                (el.polaroidPaddingBottomMm ?? 16)) *
                                pxPerMm
                            }
                            adjustments={el.imageAdjustments}
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                            <ImagePlus className="w-5 h-5 mb-1 opacity-70" />
                            <span className="text-[10px] font-medium leading-tight">
                              Polaroid {el.widthMm}×{el.heightMm}mm
                            </span>
                            <span className="text-[9px] text-slate-400 mt-0.5">
                              Nhấp đúp để thêm ảnh
                            </span>
                          </div>
                        )}
                      </div>
                      {el.polaroidCaption && (
                        <div
                          className="absolute left-0 right-0 text-center text-slate-700 font-medium truncate px-2"
                          style={{
                            bottom: ((el.polaroidPaddingBottomMm ?? 16) * pxPerMm) / 4,
                            fontSize: Math.max(9, 3.2 * pxPerMm),
                          }}
                        >
                          {el.polaroidCaption}
                        </div>
                      )}
                    </div>
                  )}

                  {(el.type === 'rect-frame' || el.type === 'circle-frame') && (
                    <div
                      className="w-full h-full relative overflow-hidden flex items-center justify-center"
                      style={{
                        borderRadius: el.type === 'circle-frame' ? '9999px' : '0px',
                        backgroundColor: el.borderColor || '#ffffff',
                        padding: borderPx,
                        boxShadow:
                          borderPx === 0 ? 'inset 0 0 0 1px rgba(148,163,184,0.4)' : undefined,
                      }}
                    >
                      <div
                        className="w-full h-full relative overflow-hidden bg-slate-100 flex items-center justify-center"
                        style={{
                          borderRadius: el.type === 'circle-frame' ? '9999px' : '0px',
                        }}
                      >
                        {asset ? (
                          <FilteredPhotoCanvas
                            asset={asset}
                            widthPx={Math.max(4, wPx - borderPx * 2)}
                            heightPx={Math.max(4, hPx - borderPx * 2)}
                            adjustments={el.imageAdjustments}
                            isCircle={el.type === 'circle-frame'}
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                            <ImagePlus className="w-5 h-5 mb-1 opacity-70" />
                            <span className="text-[10px] font-medium leading-tight">
                              {el.widthMm}×{el.heightMm} mm
                            </span>
                            <span className="text-[9px] text-slate-400 mt-0.5">
                              Nhấp đúp để nạp ảnh
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {el.type === 'text' && (
                    <div
                      className="w-full h-full flex items-center overflow-hidden px-1"
                      style={{
                        justifyContent:
                          el.textAlign === 'left'
                            ? 'flex-start'
                            : el.textAlign === 'right'
                            ? 'flex-end'
                            : 'center',
                        fontFamily: el.fontFamily || 'Plus Jakarta Sans',
                        fontSize: Math.max(8, (el.fontSizeMm || 5) * pxPerMm),
                        fontWeight: el.fontWeight === 'bold' ? 700 : 500,
                        color: el.textColor || '#0f172a',
                        textAlign: el.textAlign || 'center',
                        lineHeight: 1.25,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {el.text || 'Nhập nội dung chữ'}
                    </div>
                  )}

                  {el.type === 'line' && (
                    <div className="w-full h-full flex items-center">
                      <div
                        className="w-full"
                        style={{
                          borderTopWidth: Math.max(
                            1,
                            (el.borderWidthMm || 0.8) * pxPerMm
                          ),
                          borderTopStyle:
                            el.lineStyle === 'dashed' ? 'dashed' : 'solid',
                          borderTopColor: el.borderColor || '#334155',
                        }}
                      />
                    </div>
                  )}

                  {/* Hiệu ứng nổi bật khi kéo ảnh vào khung */}
                  {isDragTarget && (
                    <div
                      className="absolute inset-0 bg-brand-500/25 ring-2 ring-brand-500 flex items-center justify-center pointer-events-none z-40"
                      style={{
                        borderRadius: el.type === 'circle-frame' ? '9999px' : '0px',
                      }}
                    >
                      <span className="bg-brand-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow">
                        Thả ảnh vào khung
                      </span>
                    </div>
                  )}

                  {/* Viền báo hiệu đang chọn hoặc đang ở chế độ Căn chỉnh ảnh */}
                  {isSelected && (
                    <div
                      className={`absolute inset-0 pointer-events-none ${
                        isCropMode
                          ? 'ring-2 ring-amber-500'
                          : 'ring-2 ring-brand-500'
                      }`}
                      style={{
                        borderRadius: el.type === 'circle-frame' ? '9999px' : '0px',
                      }}
                    />
                  )}

                  {/* Nhãn nhóm (Group indicator) */}
                  {isSelected && el.groupId && (
                    <div className="absolute -top-5 left-0 bg-brand-600 text-white text-[9px] font-mono-tabular px-1.5 py-0.5 rounded-t pointer-events-none whitespace-nowrap">
                      Nhóm
                    </div>
                  )}

                  {/* Thanh điều khiển nổi khi Shift+Click hoặc nhấp đúp vào chế độ Căn chỉnh ảnh bên trong khung */}
                  {isCropMode && el.imageId && (
                    <div
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute -top-11 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-2.5 py-1.5 rounded-lg shadow-xl border border-amber-500/60 flex items-center gap-2 z-40 whitespace-nowrap"
                    >
                      <span className="text-[11px] font-medium text-amber-400">
                        Kéo ảnh (Khóa biên) · Zoom:
                      </span>
                      <input
                        type="range"
                        aria-label="Phóng to ảnh trong khung"
                        min={1}
                        max={3.5}
                        step={0.05}
                        value={el.imageAdjustments.scale}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onUpdateElements((prev) =>
                            prev.map((item) => {
                              if (item.id !== el.id) return item;
                              const itemAsset = item.imageId
                                ? assets[item.imageId]
                                : undefined;
                              if (itemAsset) {
                                const slot = getFrameInnerSlotMm(item);
                                const clamped =
                                  clampPhotoOffsetsToPreventWhiteGaps(
                                    itemAsset.widthPx,
                                    itemAsset.heightPx,
                                    slot.widthMm,
                                    slot.heightMm,
                                    {
                                      scale: val,
                                      rotation: item.imageAdjustments.rotation,
                                      offsetX: item.imageAdjustments.offsetX,
                                      offsetY: item.imageAdjustments.offsetY,
                                    }
                                  );
                                return {
                                  ...item,
                                  imageAdjustments: {
                                    ...item.imageAdjustments,
                                    scale: clamped.scale,
                                    offsetX: clamped.offsetX,
                                    offsetY: clamped.offsetY,
                                  },
                                };
                              }
                              return {
                                ...item,
                                imageAdjustments: {
                                  ...item.imageAdjustments,
                                  scale: val,
                                },
                              };
                            })
                          );
                        }}
                        className="w-20 accent-amber-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-mono-tabular w-9">
                        {Math.round(el.imageAdjustments.scale * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateElements((prev) =>
                            prev.map((item) => {
                              if (item.id !== el.id) return item;
                              const nextRot =
                                (item.imageAdjustments.rotation || 0) - 90;
                              const normalizedRot =
                                nextRot < -180 ? nextRot + 360 : nextRot;
                              const itemAsset = item.imageId
                                ? assets[item.imageId]
                                : undefined;
                              if (itemAsset) {
                                const slot = getFrameInnerSlotMm(item);
                                const clamped =
                                  clampPhotoOffsetsToPreventWhiteGaps(
                                    itemAsset.widthPx,
                                    itemAsset.heightPx,
                                    slot.widthMm,
                                    slot.heightMm,
                                    {
                                      scale: item.imageAdjustments.scale,
                                      rotation: normalizedRot,
                                      offsetX: item.imageAdjustments.offsetX,
                                      offsetY: item.imageAdjustments.offsetY,
                                    }
                                  );
                                return {
                                  ...item,
                                  imageAdjustments: {
                                    ...item.imageAdjustments,
                                    rotation: normalizedRot,
                                    offsetX: clamped.offsetX,
                                    offsetY: clamped.offsetY,
                                    scale: clamped.scale,
                                  },
                                };
                              }
                              return {
                                ...item,
                                imageAdjustments: {
                                  ...item.imageAdjustments,
                                  rotation: normalizedRot,
                                },
                              };
                            })
                          )
                        }
                        className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                        title="Xoay ảnh bên trong khung -90°"
                      >
                        <RotateCw className="w-3 h-3 -scale-x-100" />
                        <span>-90°</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetCropModeElement(null)}
                        className="px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded text-[11px] cursor-pointer"
                      >
                        Xong
                      </button>
                    </div>
                  )}

                  {/* Các nút kéo đổi kích thước (8 hướng) và nút xoay góc khi chọn 1 khung */}
                  {isSelected && selectedIds.length === 1 && !isCropMode && (
                    <>
                      {/* Nút xoay góc (Rotation Handle) ở phía trên khung */}
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          const rect = (
                            e.currentTarget.parentElement as HTMLElement
                          ).getBoundingClientRect();
                          const centerX = rect.left + rect.width / 2;
                          const centerY = rect.top + rect.height / 2;
                          const startAngleDeg =
                            (Math.atan2(e.clientY - centerY, e.clientX - centerX) *
                              180) /
                            Math.PI;
                          setInteraction({
                            type: 'rotate',
                            elementId: el.id,
                            centerXScreen: centerX,
                            centerYScreen: centerY,
                            startAngleDeg,
                            initRotation: el.rotation || 0,
                          });
                        }}
                        title="Kéo để xoay góc tự do"
                        className="absolute -top-6 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-brand-600 shadow cursor-grab active:cursor-grabbing flex items-center justify-center z-30"
                      >
                        <div className="w-0.5 h-2 bg-brand-600 absolute -bottom-2" />
                      </div>

                      {/* 8 điểm kéo kích thước */}
                      {(
                        [
                          { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                          {
                            h: 'n',
                            cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                          },
                          { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                          {
                            h: 'e',
                            cls: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize',
                          },
                          { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                          {
                            h: 's',
                            cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                          },
                          { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                          {
                            h: 'w',
                            cls: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize',
                          },
                        ] as const
                      ).map((item) => (
                        <div
                          key={item.h}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setInteraction({
                              type: 'resize',
                              handle: item.h,
                              elementId: el.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              initXMm: el.xMm,
                              initYMm: el.yMm,
                              initWMm: el.widthMm,
                              initHMm: el.heightMm,
                            });
                          }}
                          className={`absolute w-3 h-3 bg-white border-2 border-brand-600 rounded-xs z-30 ${item.cls}`}
                        />
                      ))}

                      {/* Nhãn kích thước mm trực tiếp dưới chân khung đang chọn */}
                      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/95 text-white text-[10px] font-mono-tabular px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap z-30">
                        {el.widthMm} × {el.heightMm} mm
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {/* Lớp đường cắt mờ (Đơn: 1 đường cắt chung giữa khe hở / Đôi: viền cắt riêng từng khung) */}
            {cutLineMode !== 'off' && (() => {
              const cutGuides = computeCutGuides(
                currentPage.elements,
                paper.widthMm,
                paper.heightMm,
                cutLineMode
              );
              const strokeW = Math.max(0.9, 0.22 * pxPerMm);
              const dashA = Math.max(2.6, 1.8 * pxPerMm);
              const dashB = Math.max(2, 1.4 * pxPerMm);

              return (
                <svg
                  data-testid="cut-lines-overlay"
                  data-cut-mode={cutLineMode}
                  aria-hidden="true"
                  width={paperWidthPx}
                  height={paperHeightPx}
                  className="absolute inset-0 pointer-events-none z-20 overflow-visible"
                >
                  {cutGuides.outlines.map((item) => {
                    const xPx = item.xMm * pxPerMm;
                    const yPx = item.yMm * pxPerMm;
                    const wPx = item.widthMm * pxPerMm;
                    const hPx = item.heightMm * pxPerMm;
                    const cx = xPx + wPx / 2;
                    const cy = yPx + hPx / 2;
                    const transform = item.rotation
                      ? `rotate(${item.rotation} ${cx} ${cy})`
                      : undefined;

                    return item.shape === 'circle' ? (
                      <ellipse
                        key={`cut-outline-${item.id}`}
                        cx={cx}
                        cy={cy}
                        rx={wPx / 2}
                        ry={hPx / 2}
                        fill="none"
                        stroke="rgba(100, 116, 139, 0.55)"
                        strokeWidth={strokeW}
                        strokeDasharray={`${dashA} ${dashB}`}
                        transform={transform}
                      />
                    ) : (
                      <rect
                        key={`cut-outline-${item.id}`}
                        x={xPx}
                        y={yPx}
                        width={wPx}
                        height={hPx}
                        fill="none"
                        stroke="rgba(100, 116, 139, 0.55)"
                        strokeWidth={strokeW}
                        strokeDasharray={`${dashA} ${dashB}`}
                        transform={transform}
                      />
                    );
                  })}

                  {cutGuides.lines.map((seg, idx) => (
                    <line
                      key={`cut-line-${idx}`}
                      data-cut-part="grid-line"
                      x1={seg.x1Mm * pxPerMm}
                      y1={seg.y1Mm * pxPerMm}
                      x2={seg.x2Mm * pxPerMm}
                      y2={seg.y2Mm * pxPerMm}
                      stroke="rgba(100, 116, 139, 0.55)"
                      strokeWidth={strokeW}
                      strokeDasharray={`${dashA} ${dashB}`}
                    />
                  ))}

                  {cutGuides.marginTicks.map((tick, idx) => (
                    <line
                      key={`cut-tick-${idx}`}
                      data-cut-part="margin-tick"
                      x1={tick.x1Mm * pxPerMm}
                      y1={tick.y1Mm * pxPerMm}
                      x2={tick.x2Mm * pxPerMm}
                      y2={tick.y2Mm * pxPerMm}
                      stroke="rgba(100, 116, 139, 0.6)"
                      strokeWidth={strokeW}
                    />
                  ))}
                </svg>
              );
            })()}

            {/* Đường căn thông minh (Smart Guides màu hồng #00aeff) */}
            {activeGuides.map((g, idx) =>
              g.type === 'vertical' ? (
                <div
                  key={`guide-v-${idx}`}
                  className="absolute pointer-events-none z-40"
                  style={{
                    left: g.positionMm * pxPerMm,
                    top: g.startMm * pxPerMm,
                    height: Math.max(1, (g.endMm - g.startMm) * pxPerMm),
                    borderLeft: '1.5px dashed #00aeff',
                  }}
                />
              ) : (
                <div
                  key={`guide-h-${idx}`}
                  className="absolute pointer-events-none z-40"
                  style={{
                    top: g.positionMm * pxPerMm,
                    left: g.startMm * pxPerMm,
                    width: Math.max(1, (g.endMm - g.startMm) * pxPerMm),
                    borderTop: '1.5px dashed #00aeff',
                  }}
                />
              )
            )}

            {/* Thước đo khoảng cách thực tế bằng mm giữa các khung (#00aeff) */}
            {activeDistances.map((d, idx) => {
              const isHoriz = d.orientation === 'horizontal';
              const leftPx = Math.min(d.x1Mm, d.x2Mm) * pxPerMm;
              const topPx = Math.min(d.y1Mm, d.y2Mm) * pxPerMm;
              const widthPx = Math.abs(d.x2Mm - d.x1Mm) * pxPerMm;
              const heightPx = Math.abs(d.y2Mm - d.y1Mm) * pxPerMm;

              return (
                <div
                  key={`dist-${idx}`}
                  className="absolute pointer-events-none z-50 flex items-center justify-center"
                  style={{
                    left: leftPx,
                    top: topPx,
                    width: isHoriz ? widthPx : 1,
                    height: isHoriz ? 1 : heightPx,
                    backgroundColor: '#00aeff',
                  }}
                >
                  <span className="bg-[#00aeff] text-white text-[10px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded shadow-md whitespace-nowrap">
                    {d.distanceMm} mm
                  </span>
                </div>
              );
            })}

            {/* Vùng kéo chọn nhiều khung (Marquee Selection Box) */}
            {interaction?.type === 'marquee' && (
              <div
                className="absolute border border-brand-500 bg-brand-500/15 pointer-events-none z-40"
                style={{
                  left:
                    Math.min(interaction.startXMm, interaction.currentXMm) *
                    pxPerMm,
                  top:
                    Math.min(interaction.startYMm, interaction.currentYMm) *
                    pxPerMm,
                  width:
                    Math.abs(interaction.currentXMm - interaction.startXMm) *
                    pxPerMm,
                  height:
                    Math.abs(interaction.currentYMm - interaction.startYMm) *
                    pxPerMm,
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Thanh dưới cùng: Quản lý danh sách nhiều trang & Thanh Zoom góc nhìn */}
      <div className="h-14 px-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3 shrink-0 z-20">
        {/* Cụm chuyển trang gọn: chỉ hiện số trang, không chữ "Trang", không nút nhân bản */}
        <div
          data-testid="page-navigation-bar"
          className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto py-1"
        >
          <div className="flex items-center gap-1 pr-2 border-r border-slate-800">
            <button
              type="button"
              aria-label="Trang trước"
              disabled={activePageIndex <= 0}
              onClick={() => onSelectPage(Math.max(0, activePageIndex - 1))}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-tabular text-slate-300 px-1.5 whitespace-nowrap">
              {activePageIndex + 1} / {pages.length}
            </span>
            <button
              type="button"
              aria-label="Trang tiếp theo"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() =>
                onSelectPage(Math.min(pages.length - 1, activePageIndex + 1))
              }
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Danh sách nút số trang */}
          <div className="flex items-center gap-1.5">
            {pages.map((p, idx) => {
              const filledCount = p.elements.filter(
                (e) => isPhotoFrameElement(e) && Boolean(e.imageId)
              ).length;
              const totalFrames = p.elements.filter(isPhotoFrameElement).length;
              const isActive = idx === activePageIndex;

              return (
                <div
                  key={p.id}
                  className={`flex items-center rounded border text-xs transition-colors ${
                    isActive
                      ? 'bg-brand-600/20 border-brand-500 text-white'
                      : 'bg-slate-800/70 border-slate-700/80 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPage(idx)}
                    aria-label={`Trang ${idx + 1}`}
                    title={`Trang ${idx + 1} (${filledCount}/${totalFrames} khung)`}
                    className="min-w-7 px-2 py-1 font-mono-tabular font-semibold text-center whitespace-nowrap cursor-pointer"
                  >
                    {idx + 1}
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeletePage(idx)}
                      title={`Xóa trang ${idx + 1}`}
                      aria-label={`Xóa trang ${idx + 1}`}
                      className="p-1 pr-1.5 hover:text-rose-400 text-slate-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={onAddPage}
              aria-label="Thêm trang"
              title="Thêm trang mới"
              className="flex items-center justify-center w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-brand-400 hover:text-brand-300 transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thanh thu phóng góc nhìn (Zoom bar) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Thu nhỏ góc nhìn"
            onClick={() =>
              onZoomChange(Math.max(0.25, Math.round((zoom - 0.1) * 100) / 100))
            }
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            aria-label="Thanh trượt thu phóng góc nhìn"
            min={0.25}
            max={2.2}
            step={0.05}
            value={zoom}
            onChange={(e) => onZoomChange(parseFloat(e.target.value))}
            className="w-24 accent-brand-500 cursor-pointer"
          />
          <span className="text-xs font-mono-tabular text-slate-300 w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Phóng to góc nhìn"
            onClick={() =>
              onZoomChange(Math.min(2.2, Math.round((zoom + 0.1) * 100) / 100))
            }
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={fitZoomToViewport}
            title="Căn vừa khung nhìn"
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Vừa màn hình</span>
          </button>
        </div>
      </div>
    </main>
  );
};

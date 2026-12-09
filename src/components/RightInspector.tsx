import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Crop,
  Group,
  ImagePlus,
  RotateCcw,
  Sliders,
  Trash2,
  Ungroup,
} from 'lucide-react';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  ImageAdjustments,
  PaperSize,
  PhotoAsset,
  StudioElement,
} from '../types/studio';
import {
  clampPhotoOffsetsToPreventWhiteGaps,
  getAutoRotationForFrame,
  getFrameInnerSlotMm,
  isPhotoFrameElement,
  roundMm,
  syncPhotoRotationAndClampOnResize,
} from '../utils/layoutMath';

interface RightInspectorProps {
  paper: PaperSize;
  selectedElements: StudioElement[];
  assets: Record<string, PhotoAsset>;
  cropModeElementId: string | null;
  onSetCropModeElement: (id: string | null) => void;
  onUpdateSelectedElements: (
    updater: (el: StudioElement) => StudioElement
  ) => void;
  onTriggerBatchUpload: (targetFrameId?: string) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  paper,
  selectedElements,
  assets,
  cropModeElementId,
  onSetCropModeElement,
  onUpdateSelectedElements,
  onTriggerBatchUpload,
  onGroupSelected,
  onUngroupSelected,
  onDuplicateSelected,
  onDeleteSelected,
}) => {
  if (selectedElements.length === 0) {
    return (
      <aside className="w-80 bg-slate-950 border-l border-slate-800 p-4 flex flex-col justify-between shrink-0 z-20 select-none">
        <div className="space-y-4">
          <div className="text-xs font-semibold text-slate-200">
            Thuộc tính chi tiết (Inspector)
          </div>
          <div className="p-4 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2 text-xs text-slate-400">
            <p className="text-slate-200 font-medium">
              Chưa chọn đối tượng nào trên trang
            </p>
            <p className="leading-relaxed text-[11px]">
              Nhấp vào một khung ảnh, chữ hoặc đường kẻ trên trang để chỉnh kích
              thước chuẩn từng milimet (0.1mm), độ dày viền, căn chỉnh ảnh bên
              trong khung và bộ lọc màu/độ nét.
            </p>
            <p className="leading-relaxed text-[11px] text-slate-400 pt-1">
              Mẹo: Đè <strong className="text-amber-400">Shift + Click</strong>{' '}
              vào khung ảnh để kích hoạt nhanh chế độ căn chỉnh & kéo ảnh (có
              khóa biên chống hở trắng). Giữ{' '}
              <strong className="text-slate-200">Ctrl + Click</strong> hoặc kéo
              trên nền giấy để chọn nhiều khung.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/80 space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              Thông số trang hiện tại
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="text-slate-400">Khổ giấy:</div>
              <div className="text-right text-slate-200 font-medium">
                {paper.name}
              </div>
              <div className="text-slate-400">Kích thước mm:</div>
              <div className="text-right text-slate-200 font-mono-tabular">
                {paper.widthMm} × {paper.heightMm} mm
              </div>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 border-t border-slate-800/80 pt-3">
          Hỗ trợ phím tắt: Ctrl+C / Ctrl+V (Nhân bản), Delete (Xóa), Ctrl+Z /
          Ctrl+Y (Hoàn tác).
        </div>
      </aside>
    );
  }

  // Trường hợp chọn NHIỀU đối tượng cùng lúc
  if (selectedElements.length > 1) {
    const first = selectedElements[0];
    const hasGroup = selectedElements.some((el) => Boolean(el.groupId));

    return (
      <aside className="w-80 bg-slate-950 border-l border-slate-800 p-4 overflow-y-auto space-y-5 shrink-0 z-20 select-none">
        <div>
          <div className="text-xs font-semibold text-white">
            Đang chọn {selectedElements.length} đối tượng
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Thao tác nhóm, nhân bản hoặc đổi viền hàng loạt
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onGroupSelected}
            className="py-2 px-2.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Group className="w-3.5 h-3.5" />
            <span>Nhóm (Group)</span>
          </button>
          <button
            type="button"
            disabled={!hasGroup}
            onClick={onUngroupSelected}
            className="py-2 px-2.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Ungroup className="w-3.5 h-3.5" />
            <span>Bỏ nhóm</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            className="py-2 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Nhân bản</span>
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            className="py-2 px-2.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-200 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa ({selectedElements.length})</span>
          </button>
        </div>

        {/* Đổi viền hàng loạt cho các khung đang chọn */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">
            Đổi viền hàng loạt ({selectedElements.length} khung)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Độ dày viền (mm)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="30"
                value={first.borderWidthMm}
                onChange={(e) => {
                  const val = Math.max(0, parseFloat(e.target.value) || 0);
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    borderWidthMm: roundMm(val),
                  }));
                }}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Màu viền
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Màu viền hàng loạt"
                  value={first.borderColor || '#ffffff'}
                  onChange={(e) => {
                    const color = e.target.value;
                    onUpdateSelectedElements((item) => ({
                      ...item,
                      borderColor: color,
                    }));
                  }}
                  className="w-8 h-8 rounded bg-slate-900 border border-slate-700 cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-slate-300">
                  {first.borderColor || '#ffffff'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Đổi kích thước hàng loạt theo mm */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">
            Đồng bộ kích thước hàng loạt (mm)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Rộng (mm)
              </label>
              <input
                type="number"
                step="0.1"
                min="5"
                max="1000"
                value={first.widthMm}
                onChange={(e) => {
                  const val = Math.max(5, parseFloat(e.target.value) || 10);
                  onUpdateSelectedElements((item) => {
                    const updated: StudioElement = {
                      ...item,
                      widthMm: roundMm(val),
                    };
                    const asset = updated.imageId ? assets[updated.imageId] : undefined;
                    if (asset && isPhotoFrameElement(updated)) {
                      updated.imageAdjustments = syncPhotoRotationAndClampOnResize(
                        item,
                        updated,
                        asset.widthPx,
                        asset.heightPx
                      );
                    }
                    return updated;
                  });
                }}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Cao (mm)
              </label>
              <input
                type="number"
                step="0.1"
                min="5"
                max="1000"
                value={first.heightMm}
                onChange={(e) => {
                  const val = Math.max(5, parseFloat(e.target.value) || 10);
                  onUpdateSelectedElements((item) => {
                    const updated: StudioElement = {
                      ...item,
                      heightMm: roundMm(val),
                    };
                    const asset = updated.imageId ? assets[updated.imageId] : undefined;
                    if (asset && isPhotoFrameElement(updated)) {
                      updated.imageAdjustments = syncPhotoRotationAndClampOnResize(
                        item,
                        updated,
                        asset.widthPx,
                        asset.heightPx
                      );
                    }
                    return updated;
                  });
                }}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Trường hợp chọn 1 đối tượng duy nhất
  const el = selectedElements[0];
  const isPhotoFrame = isPhotoFrameElement(el);
  const isCropActive = cropModeElementId === el.id;

  const applyClampedGeometryUpdate = (
    patchFn: (item: StudioElement) => StudioElement
  ) => {
    onUpdateSelectedElements((item) => {
      const updated = patchFn(item);
      const asset = updated.imageId ? assets[updated.imageId] : undefined;
      if (asset && isPhotoFrameElement(updated)) {
        return {
          ...updated,
          imageAdjustments: syncPhotoRotationAndClampOnResize(
            item,
            updated,
            asset.widthPx,
            asset.heightPx
          ),
        };
      }
      return updated;
    });
  };

  const updateAdjustment = (
    key: keyof ImageAdjustments,
    value: number
  ) => {
    onUpdateSelectedElements((item) => {
      const nextAdj: ImageAdjustments = {
        ...item.imageAdjustments,
        [key]: value,
      };
      if (
        (key === 'scale' ||
          key === 'offsetX' ||
          key === 'offsetY' ||
          key === 'rotation') &&
        item.imageId &&
        assets[item.imageId]
      ) {
        const asset = assets[item.imageId];
        const slot = getFrameInnerSlotMm(item);
        const clamped = clampPhotoOffsetsToPreventWhiteGaps(
          asset.widthPx,
          asset.heightPx,
          slot.widthMm,
          slot.heightMm,
          nextAdj
        );
        nextAdj.offsetX = clamped.offsetX;
        nextAdj.offsetY = clamped.offsetY;
        nextAdj.scale = clamped.scale;
      }
      return {
        ...item,
        imageAdjustments: nextAdj,
      };
    });
  };

  return (
    <aside className="w-80 bg-slate-950 border-l border-slate-800 p-4 overflow-y-auto space-y-5 shrink-0 z-20 select-none">
      {/* Tiêu đề đối tượng */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <div className="text-xs font-semibold text-white">
            {el.name ||
              (el.type === 'polaroid-frame'
                ? 'Khung Polaroid'
                : el.type === 'circle-frame'
                ? 'Khung ảnh tròn'
                : el.type === 'rect-frame'
                ? 'Khung ảnh chữ nhật'
                : el.type === 'text'
                ? 'Phần tử Chữ'
                : 'Đường kẻ')}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-tabular">
            {el.widthMm} × {el.heightMm} mm (Tọa độ {el.xMm}, {el.yMm} mm)
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicateSelected}
            title="Nhân bản"
            aria-label="Nhân bản đối tượng"
            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            title="Xóa"
            aria-label="Xóa đối tượng"
            className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 1. KÍCH THƯỚC & TỌA ĐỘ CHUẨN MILIMET (0.1mm) */}
      <div className="space-y-3">
        <div className="text-xs font-semibold text-slate-200">
          Kích thước & Tọa độ chuẩn (mm)
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="insp-x-mm"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Tọa độ X (mm)
            </label>
            <input
              id="insp-x-mm"
              type="number"
              step="0.1"
              value={el.xMm}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isNaN(val)) {
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    xMm: roundMm(val),
                  }));
                }
              }}
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="insp-y-mm"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Tọa độ Y (mm)
            </label>
            <input
              id="insp-y-mm"
              type="number"
              step="0.1"
              value={el.yMm}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isNaN(val)) {
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    yMm: roundMm(val),
                  }));
                }
              }}
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="insp-w-mm"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Chiều rộng (mm)
            </label>
            <input
              id="insp-w-mm"
              type="number"
              step="0.1"
              min="2"
              max="1000"
              value={el.widthMm}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isNaN(val) && val >= 2) {
                  applyClampedGeometryUpdate((item) => ({
                    ...item,
                    widthMm: roundMm(val),
                  }));
                }
              }}
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="insp-h-mm"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Chiều cao (mm)
            </label>
            <input
              id="insp-h-mm"
              type="number"
              step="0.1"
              min="2"
              max="1000"
              value={el.heightMm}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isNaN(val) && val >= 2) {
                  applyClampedGeometryUpdate((item) => ({
                    ...item,
                    heightMm: roundMm(val),
                  }));
                }
              }}
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Góc xoay & Viền */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <label
              htmlFor="insp-rot-deg"
              className="block text-[11px] text-slate-400 mb-1"
            >
              Góc xoay (°)
            </label>
            <input
              id="insp-rot-deg"
              type="number"
              step="1"
              min="-360"
              max="360"
              value={el.rotation}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isNaN(val)) {
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    rotation: val,
                  }));
                }
              }}
              className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          {el.type !== 'text' && (
            <>
              <div>
                <label
                  htmlFor="insp-border-mm"
                  className="block text-[11px] text-slate-400 mb-1"
                >
                  Độ dày viền (mm)
                </label>
                <input
                  id="insp-border-mm"
                  type="number"
                  step="0.1"
                  min="0"
                  max="40"
                  value={el.borderWidthMm}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val) && val >= 0) {
                      applyClampedGeometryUpdate((item) => ({
                        ...item,
                        borderWidthMm: roundMm(val),
                      }));
                    }
                  }}
                  className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="insp-border-color"
                  className="block text-[11px] text-slate-400 mb-1"
                >
                  Màu viền
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="insp-border-color"
                    type="color"
                    value={el.borderColor || '#ffffff'}
                    onChange={(e) =>
                      onUpdateSelectedElements((item) => ({
                        ...item,
                        borderColor: e.target.value,
                      }))
                    }
                    className="w-7 h-7 rounded bg-slate-900 border border-slate-700 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] font-mono-tabular text-slate-300 truncate">
                    {el.borderColor}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 2. THUỘC TÍNH RIÊNG CỦA POLAROID */}
      {el.type === 'polaroid-frame' && (
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">
            Viền trắng Polaroid chuẩn (mm)
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Lề trên (mm)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="30"
                value={el.polaroidPaddingTopMm ?? 4}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    polaroidPaddingTopMm: Math.max(
                      0,
                      parseFloat(e.target.value) || 0
                    ),
                  }))
                }
                className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Lề 2 bên (mm)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="30"
                value={el.polaroidPaddingSideMm ?? 4}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    polaroidPaddingSideMm: Math.max(
                      0,
                      parseFloat(e.target.value) || 0
                    ),
                  }))
                }
                className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Chân dưới (mm)
              </label>
              <input
                type="number"
                step="0.5"
                min="2"
                max="45"
                value={el.polaroidPaddingBottomMm ?? 16}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    polaroidPaddingBottomMm: Math.max(
                      2,
                      parseFloat(e.target.value) || 16
                    ),
                  }))
                }
                className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Dòng chữ ghi chú dưới chân Polaroid
            </label>
            <input
              type="text"
              placeholder="Ví dụ: Đà Lạt · 2026..."
              value={el.polaroidCaption || ''}
              onChange={(e) =>
                onUpdateSelectedElements((item) => ({
                  ...item,
                  polaroidCaption: e.target.value,
                }))
              }
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-white focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* 3. CĂN CHỈNH ẢNH BÊN TRONG KHUNG & CHỈNH MÀU / ĐỘ NÉT */}
      {isPhotoFrame && (
        <div className="pt-4 border-t border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Ảnh bên trong khung
            </span>
            <button
              type="button"
              onClick={() => onTriggerBatchUpload(el.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-medium cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{el.imageId ? 'Đổi / Nạp thêm ảnh' : 'Chọn ảnh'}</span>
            </button>
          </div>

          {el.imageId ? (
            <>
              {/* Chế độ căn chỉnh ảnh trong vùng cắt (Zoom / Pan / Rotate) */}
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-200">
                    Căn chỉnh vùng cắt (Crop & Pan)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSetCropModeElement(isCropActive ? null : el.id)
                    }
                    className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      isCropActive
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-800 hover:bg-slate-700 text-amber-400'
                    }`}
                  >
                    <Crop className="w-3 h-3" />
                    <span>
                      {isCropActive ? 'Đang bật kéo ảnh' : 'Căn chỉnh ảnh'}
                    </span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>Phóng to (Zoom)</span>
                      <span className="font-mono-tabular text-slate-200">
                        {Math.round(el.imageAdjustments.scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Phóng to ảnh bên trong khung"
                      min={1}
                      max={3.5}
                      step={0.05}
                      value={el.imageAdjustments.scale}
                      onChange={(e) =>
                        updateAdjustment('scale', parseFloat(e.target.value))
                      }
                      className="w-full accent-brand-500 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                        <span>Dịch ngang (X)</span>
                        <span className="font-mono-tabular">
                          {el.imageAdjustments.offsetX}%
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Dịch ngang ảnh trong khung"
                        min={-100}
                        max={100}
                        step={1}
                        value={el.imageAdjustments.offsetX}
                        onChange={(e) =>
                          updateAdjustment(
                            'offsetX',
                            parseFloat(e.target.value)
                          )
                        }
                        className="w-full accent-brand-500 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                        <span>Dịch dọc (Y)</span>
                        <span className="font-mono-tabular">
                          {el.imageAdjustments.offsetY}%
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Dịch dọc ảnh trong khung"
                        min={-100}
                        max={100}
                        step={1}
                        value={el.imageAdjustments.offsetY}
                        onChange={(e) =>
                          updateAdjustment(
                            'offsetY',
                            parseFloat(e.target.value)
                          )
                        }
                        className="w-full accent-brand-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                      <span>Xoay ảnh trong khung</span>
                      <span className="font-mono-tabular text-slate-200">
                        {el.imageAdjustments.rotation}°
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Xoay ảnh bên trong khung"
                      min={-180}
                      max={180}
                      step={1}
                      value={el.imageAdjustments.rotation}
                      onChange={(e) =>
                        updateAdjustment('rotation', parseFloat(e.target.value))
                      }
                      className="w-full accent-brand-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                      {([-90, 0, 90] as const).map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => updateAdjustment('rotation', deg)}
                          className={`py-1 rounded text-[11px] font-mono-tabular border cursor-pointer transition-colors ${
                            el.imageAdjustments.rotation === deg
                              ? 'bg-brand-600/20 border-brand-500 text-white font-semibold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {deg > 0 ? `+${deg}°` : `${deg}°`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 pt-1 leading-relaxed border-t border-slate-800/80">
                    Tự động xoay <span className="text-brand-400 font-medium">-90°</span> khi ảnh lệch chiều (ngang/đứng) với khung ·{' '}
                    <span className="text-emerald-400 font-medium">
                      Khóa biên chống hở trắng
                    </span>{' '}
                    · Đè{' '}
                    <span className="text-amber-400 font-medium">
                      Shift + Click
                    </span>{' '}
                    vào ảnh để căn chỉnh nhanh.
                  </p>
                </div>
              </div>

              {/* Bộ chỉnh màu sắc & Độ nét tích chập (Convolution Sharpen Filter) */}
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Sliders className="w-3.5 h-3.5 text-brand-400" />
                    <span>Chỉnh màu & Độ nét in</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSelectedElements((item) => {
                        const asset = item.imageId
                          ? assets[item.imageId]
                          : undefined;
                        const slot = getFrameInnerSlotMm(item);
                        const smartRot = asset
                          ? getAutoRotationForFrame(
                              asset.widthPx,
                              asset.heightPx,
                              slot.widthMm,
                              slot.heightMm
                            )
                          : 0;
                        return {
                          ...item,
                          imageAdjustments: {
                            ...DEFAULT_IMAGE_ADJUSTMENTS,
                            rotation: smartRot,
                          },
                        };
                      })
                    }
                    className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
                    title="Đặt lại toàn bộ thông số chỉnh ảnh về mặc định"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Đặt lại</span>
                  </button>
                </div>

                {/* Độ sáng (Brightness) */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                    <label htmlFor="slider-brightness">
                      Độ sáng (Brightness)
                    </label>
                    <span className="font-mono-tabular text-slate-200">
                      {el.imageAdjustments.brightness > 0
                        ? `+${el.imageAdjustments.brightness}`
                        : el.imageAdjustments.brightness}
                    </span>
                  </div>
                  <input
                    id="slider-brightness"
                    type="range"
                    min={-100}
                    max={100}
                    step={1}
                    value={el.imageAdjustments.brightness}
                    onChange={(e) =>
                      updateAdjustment('brightness', parseInt(e.target.value, 10))
                    }
                    className="w-full accent-brand-500 cursor-pointer"
                  />
                </div>

                {/* Tương phản (Contrast) */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                    <label htmlFor="slider-contrast">
                      Tương phản (Contrast)
                    </label>
                    <span className="font-mono-tabular text-slate-200">
                      {el.imageAdjustments.contrast > 0
                        ? `+${el.imageAdjustments.contrast}`
                        : el.imageAdjustments.contrast}
                    </span>
                  </div>
                  <input
                    id="slider-contrast"
                    type="range"
                    min={-100}
                    max={100}
                    step={1}
                    value={el.imageAdjustments.contrast}
                    onChange={(e) =>
                      updateAdjustment('contrast', parseInt(e.target.value, 10))
                    }
                    className="w-full accent-brand-500 cursor-pointer"
                  />
                </div>

                {/* Độ bão hòa (Saturation) */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                    <label htmlFor="slider-saturation">
                      Độ bão hòa (Saturation)
                    </label>
                    <span className="font-mono-tabular text-slate-200">
                      {el.imageAdjustments.saturation > 0
                        ? `+${el.imageAdjustments.saturation}`
                        : el.imageAdjustments.saturation}
                    </span>
                  </div>
                  <input
                    id="slider-saturation"
                    type="range"
                    min={-100}
                    max={100}
                    step={1}
                    value={el.imageAdjustments.saturation}
                    onChange={(e) =>
                      updateAdjustment('saturation', parseInt(e.target.value, 10))
                    }
                    className="w-full accent-brand-500 cursor-pointer"
                  />
                </div>

                {/* Độ nét (Sharpness - Convolution Filter) */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                    <label htmlFor="slider-sharpness">
                      Độ nét (Sharpness 3×3)
                    </label>
                    <span className="font-mono-tabular text-amber-400 font-semibold">
                      {el.imageAdjustments.sharpness}%
                    </span>
                  </div>
                  <input
                    id="slider-sharpness"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={el.imageAdjustments.sharpness}
                    onChange={(e) =>
                      updateAdjustment('sharpness', parseInt(e.target.value, 10))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Áp dụng bộ lọc làm nét tích chập (Convolution Sharpen) đồng
                    nhất 100% khi xuất 300 DPI & khi in.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="p-3.5 rounded-lg bg-slate-900/60 border border-slate-800 text-center space-y-2">
              <p className="text-[11px] text-slate-400">
                Khung này chưa có ảnh. Bấm &ldquo;Chọn ảnh&rdquo; để nạp 1 hoặc
                nhiều ảnh liên tiếp từ máy tính.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4. THUỘC TÍNH PHẦN TỬ CHỮ (TEXT) */}
      {el.type === 'text' && (
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">
            Định dạng Văn bản (Text)
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Nội dung chữ
            </label>
            <textarea
              rows={2}
              value={el.text || ''}
              onChange={(e) =>
                onUpdateSelectedElements((item) => ({
                  ...item,
                  text: e.target.value,
                }))
              }
              className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Phông chữ
              </label>
              <select
                value={el.fontFamily || 'Plus Jakarta Sans'}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    fontFamily: e.target.value,
                  }))
                }
                className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs text-white"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="IBM Plex Mono">IBM Plex Mono</option>
                <option value="Georgia">Georgia Serif</option>
                <option value="Arial">Arial</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Cỡ chữ (mm)
              </label>
              <input
                type="number"
                step="0.2"
                min="1.5"
                max="50"
                value={el.fontSizeMm || 5}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    fontSizeMm: Math.max(1.5, parseFloat(e.target.value) || 5),
                  }))
                }
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono-tabular text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                aria-label="Màu chữ"
                value={el.textColor || '#0f172a'}
                onChange={(e) =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    textColor: e.target.value,
                  }))
                }
                className="w-7 h-7 rounded bg-slate-900 border border-slate-700 cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateSelectedElements((item) => ({
                    ...item,
                    fontWeight:
                      item.fontWeight === 'bold' ? 'normal' : 'bold',
                  }))
                }
                className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                  el.fontWeight === 'bold'
                    ? 'bg-brand-600 border-brand-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                B
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded border border-slate-800">
              {(
                [
                  { align: 'left', icon: AlignLeft, label: 'Căn trái' },
                  { align: 'center', icon: AlignCenter, label: 'Căn giữa' },
                  { align: 'right', icon: AlignRight, label: 'Căn phải' },
                ] as const
              ).map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.align}
                    type="button"
                    aria-label={btn.label}
                    onClick={() =>
                      onUpdateSelectedElements((item) => ({
                        ...item,
                        textAlign: btn.align,
                      }))
                    }
                    className={`p-1 rounded cursor-pointer ${
                      (el.textAlign || 'center') === btn.align
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. THUỘC TÍNH ĐƯỜNG KẺ (LINE) */}
      {el.type === 'line' && (
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">
            Kiểu đường kẻ
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateSelectedElements((item) => ({
                  ...item,
                  lineStyle: 'solid',
                }))
              }
              className={`py-2 px-3 rounded border text-xs font-medium cursor-pointer ${
                (el.lineStyle || 'solid') === 'solid'
                  ? 'bg-brand-600/20 border-brand-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              Nét liền (Solid)
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelectedElements((item) => ({
                  ...item,
                  lineStyle: 'dashed',
                }))
              }
              className={`py-2 px-3 rounded border text-xs font-medium cursor-pointer ${
                el.lineStyle === 'dashed'
                  ? 'bg-brand-600/20 border-brand-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              Nét đứt (Đường cắt)
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

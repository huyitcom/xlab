import React from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Printer,
  Redo2,
  Undo2,
} from 'lucide-react';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  saveStatus: 'saving' | 'saved';
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTriggerBatchUpload: () => void;
  onOpenSaveTemplate: () => void;
  onOpenPrintPreview: () => void;
  onExportPng300Dpi: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onProjectNameChange,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onTriggerBatchUpload,
  onOpenSaveTemplate,
  onOpenPrintPreview,
  onExportPng300Dpi,
}) => {
  return (
    <header className="h-14 px-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-6 shrink-0 z-30">
      {/* Khu vực 1: Thương hiệu & Tên dự án + Trạng thái tự động lưu */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center shrink-0">
          <img
            src="/assets/aistudio/Photobook_logo_am_ban_0f62859c.png"
            alt="PHOTOBOOK VIETNAM"
            className="h-9 w-auto object-contain select-none"
          />
        </div>

        <span className="text-slate-700" aria-hidden="true">
          /
        </span>

        <input
          type="text"
          aria-label="Tên dự án dàn trang"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          className="bg-slate-900 hover:bg-slate-800/80 focus:bg-slate-900 text-slate-100 text-xs font-medium px-2.5 py-1.5 rounded border border-slate-800 focus:border-brand-500 focus:outline-none w-52 truncate transition-colors"
          placeholder="Nhập tên dự án in..."
        />

        <div
          className="flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap shrink-0"
          aria-live="polite"
        >
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              <span className="text-amber-300">Đang lưu...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-300">Đã lưu</span>
            </>
          )}
        </div>
      </div>

      {/* Khu vực 2: Cụm nút Hoàn tác / Làm lại & Nạp ảnh nhanh */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Hoàn tác (Ctrl+Z)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-medium border border-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Làm lại (Ctrl+Y)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-medium border border-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
          <span>Làm lại</span>
        </button>

        <button
          type="button"
          onClick={onTriggerBatchUpload}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-1"
        >
          <ImagePlus className="w-3.5 h-3.5 text-brand-400" />
          <span>Thêm ảnh</span>
        </button>
      </div>

      {/* Khu vực 3: Lưu thành mẫu, Xem trước & In, Xuất PNG 300 DPI */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSaveTemplate}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium border border-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-brand-400" />
          <span>Lưu thành mẫu</span>
        </button>

        <button
          type="button"
          onClick={onOpenPrintPreview}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 text-brand-300" />
          <span>Xem trước & In</span>
        </button>

        <button
          type="button"
          onClick={onExportPng300Dpi}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất JPG 300 DPI</span>
        </button>
      </div>
    </header>
  );
};

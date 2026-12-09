import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Download,
  Loader2,
  Printer,
  Scissors,
  X,
} from 'lucide-react';
import {
  CutLineMode,
  PaperSize,
  PhotoAsset,
  StudioPage,
} from '../types/studio';
import { mmToPx300Dpi } from '../utils/layoutMath';
import {
  canvasTo300DpiJpegBlob,
  formatFileSize,
  renderPageTo300DpiCanvas,
} from '../utils/imageProcessor';

interface SaveTemplateModalProps {
  isOpen: boolean;
  paper: PaperSize;
  pageCount: number;
  onClose: () => void;
  onConfirmSave: (name: string, includePhotos: boolean) => void;
}

export const SaveTemplateModal: React.FC<SaveTemplateModalProps> = ({
  isOpen,
  paper,
  pageCount,
  onClose,
  onConfirmSave,
}) => {
  const [name, setName] = useState('Mẫu Polaroid 6×9 khách đặt');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập tên mẫu bố cục trước khi lưu.');
      return;
    }
    setErrorMsg('');
    onConfirmSave(trimmed, includePhotos);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-template-title"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="w-4 h-4 text-brand-400" />
            <h2
              id="save-template-title"
              className="text-sm font-bold text-white"
            >
              Lưu thành mẫu bố cục riêng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ lưu mẫu"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="template-name-input"
              className="block text-xs font-medium text-slate-200 mb-1.5"
            >
              Tên mẫu bố cục
            </label>
            <input
              id="template-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Ví dụ: Bộ Polaroid A4 tiệm ảnh..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:border-brand-500 focus:outline-none"
            />
            {errorMsg && (
              <p className="text-[11px] text-rose-400 mt-1">{errorMsg}</p>
            )}
          </div>

          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs space-y-1">
            <div className="text-slate-300 font-medium">
              Thông số cấu trúc được lưu:
            </div>
            <div className="text-slate-400 text-[11px] font-mono-tabular">
              Khổ giấy: {paper.name} ({paper.widthMm} × {paper.heightMm} mm) ·{' '}
              {pageCount} trang
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => setIncludePhotos(e.target.checked)}
              className="mt-0.5 accent-brand-500 rounded cursor-pointer"
            />
            <span>
              Giữ kèm hình ảnh và thông số chỉnh màu/độ nét hiện tại trong mẫu
              (bỏ chọn nếu chỉ muốn lưu khung trống)
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold cursor-pointer"
            >
              Lưu vào Mẫu của tôi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ExportAndPrintModalProps {
  mode: 'export-jpg' | 'print-preview' | null;
  projectName: string;
  paper: PaperSize;
  pages: StudioPage[];
  assets: Record<string, PhotoAsset>;
  cutLineMode: CutLineMode;
  onChangeCutLineMode: (mode: CutLineMode) => void;
  onClose: () => void;
  onAutoDownloaded?: (message: string) => void;
}

interface RenderedPageFile {
  url: string;
  sizeBytes: number;
}

export const ExportAndPrintModal: React.FC<ExportAndPrintModalProps> = ({
  mode,
  projectName,
  paper,
  pages,
  assets,
  cutLineMode,
  onChangeCutLineMode,
  onClose,
  onAutoDownloaded,
}) => {
  const [renderedFiles, setRenderedFiles] = useState<RenderedPageFile[]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const hasAutoDownloadedRef = useRef(false);

  const targetWidthPx = mmToPx300Dpi(paper.widthMm);
  const targetHeightPx = mmToPx300Dpi(paper.heightMm);

  useEffect(() => {
    if (!mode) {
      hasAutoDownloadedRef.current = false;
      setRenderedFiles([]);
      return;
    }

    let cancelled = false;
    const createdUrls: string[] = [];
    setIsRendering(true);

    const timer = setTimeout(async () => {
      const files: RenderedPageFile[] = [];
      for (const page of pages) {
        if (cancelled) return;
        // Nhường luồng chính để UI luôn mượt mà
        await new Promise((r) => setTimeout(r, 20));
        const canvas = await renderPageTo300DpiCanvas(
          page,
          paper,
          assets,
          300,
          { cutLineMode }
        );
        if (cancelled) return;
        const jpgBlob = await canvasTo300DpiJpegBlob(canvas, 300, 0.96);
        if (cancelled) return;
        const jpgUrl = URL.createObjectURL(jpgBlob);
        createdUrls.push(jpgUrl);
        files.push({
          url: jpgUrl,
          sizeBytes: jpgBlob.size,
        });
      }
      if (!cancelled) {
        setRenderedFiles(files);
        setIsRendering(false);
        if (
          mode === 'export-jpg' &&
          files.length === 1 &&
          !hasAutoDownloadedRef.current
        ) {
          hasAutoDownloadedRef.current = true;
          const safeName = (projectName || 'dan-trang-in-anh')
            .trim()
            .replace(/\s+/g, '-');
          const link = document.createElement('a');
          link.href = files[0].url;
          link.download = `${safeName}-${paper.widthMm}x${paper.heightMm}mm-300DPI.jpg`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          onAutoDownloaded?.(
            `Đã tải xuống file JPG chuẩn 300 DPI (${targetWidthPx} × ${targetHeightPx} px · ${formatFileSize(files[0].sizeBytes)}).`
          );
        }
      }
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      for (const u of createdUrls) {
        URL.revokeObjectURL(u);
      }
    };
  }, [mode, pages, paper, assets, cutLineMode]);

  if (!mode) return null;

  const downloadSinglePageJpg = (fileUrl: string, pageNumber: number) => {
    const safeName = (projectName || 'dan-trang-in-anh')
      .trim()
      .replace(/\s+/g, '-');
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download =
      pages.length === 1
        ? `${safeName}-${paper.widthMm}x${paper.heightMm}mm-300DPI.jpg`
        : `${safeName}-Trang-${pageNumber}-${paper.widthMm}x${paper.heightMm}mm-300DPI.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAllPagesJpg = () => {
    renderedFiles.forEach((file, idx) => {
      setTimeout(() => {
        downloadSinglePageJpg(file.url, idx + 1);
      }, idx * 250);
    });
  };

  const handlePrintNow = () => {
    // Tạo iframe in ẩn cùng trang để không dùng window.open (bị chặn trong sandbox)
    const existingFrame = document.getElementById('studio-print-iframe');
    if (existingFrame) {
      existingFrame.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'studio-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const pagesHtml = renderedFiles
      .map(
        (file, i) => `
        <div class="print-page">
          <img src="${file.url}" alt="Trang ${i + 1}" />
        </div>
      `
      )
      .join('');

    doc.open();
    doc.write(`
      <!doctype html>
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <title>${projectName} - In chuẩn ${paper.widthMm}x${paper.heightMm}mm</title>
          <style>
            @page {
              size: ${paper.widthMm}mm ${paper.heightMm}mm;
              margin: 0;
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            html, body {
              width: ${paper.widthMm}mm;
              margin: 0;
              padding: 0;
              background: #ffffff;
            }
            .print-page {
              width: ${paper.widthMm}mm;
              height: ${paper.heightMm}mm;
              page-break-after: always;
              break-after: page;
              overflow: hidden;
            }
            .print-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            .print-page img {
              width: ${paper.widthMm}mm;
              height: ${paper.heightMm}mm;
              display: block;
            }
          </style>
        </head>
        <body>
          ${pagesHtml}
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 300);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-print-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2
              id="export-print-modal-title"
              className="text-sm font-bold text-white flex items-center gap-2"
            >
              {mode === 'print-preview' ? (
                <>
                  <Printer className="w-4 h-4 text-brand-400" />
                  <span>Xem trước & In trực tiếp ({pages.length} trang)</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-brand-400" />
                  <span>
                    Xuất file JPG chuẩn 300 DPI ({targetWidthPx} ×{' '}
                    {targetHeightPx} px)
                  </span>
                </>
              )}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
              Khổ giấy: {paper.name} ({paper.widthMm} × {paper.heightMm} mm) ·
              Độ phân giải 300 DPI (JFIF + EXIF): {targetWidthPx} ×{' '}
              {targetHeightPx} px
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hộp nhắc nhỏ nổi bật + tùy chọn đường cắt mờ khi in / xuất file */}
        <div className="mx-6 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex-1 p-3.5 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-200 leading-relaxed">
              <strong className="font-semibold text-amber-300">
                Lưu ý: Khi in hãy đặt Tỷ lệ (Scale) = 100% và Lề (Margins) = Không
                (None) để giữ đúng kích thước mm đã dàn.
              </strong>
              <div className="text-[11px] text-amber-300/80 mt-0.5 font-mono-tabular">
                File JPG nhúng sẵn chuẩn 300 DPI (Pixels/Inch) · @page &#123;
                size: {paper.widthMm}mm {paper.heightMm}mm; margin: 0; &#125;
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="Chế độ đường cắt mờ khi in"
            className="px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-950 flex flex-col gap-1.5 shrink-0"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 whitespace-nowrap">
                <Scissors className="w-3.5 h-3.5 text-brand-400" />
                <span>Đường cắt mờ</span>
              </span>
              <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded border border-slate-800">
                {(
                  [
                    { id: 'off', label: 'Tắt' },
                    { id: 'single', label: 'Đơn' },
                    { id: 'double', label: 'Đôi' },
                  ] as const
                ).map((opt) => {
                  const isActive = cutLineMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onChangeCutLineMode(opt.id)}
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
            <div className="text-[10px] text-slate-400">
              {cutLineMode === 'off'
                ? 'Không in đường cắt lên bản xuất'
                : cutLineMode === 'single'
                ? 'Cắt đơn: 1 đường cắt chung giữa các khe hở'
                : 'Cắt đôi: viền cắt riêng quanh từng khung ảnh'}
            </div>
          </div>
        </div>

        {/* Danh sách các trang đã render chuẩn 300 DPI */}
        <div className="flex-1 overflow-y-auto p-6">
          {isRendering ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-300 space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
              <div className="text-xs font-medium">
                Đang kết xuất JPG chất lượng cao chuẩn 300 DPI ({targetWidthPx}{' '}
                × {targetHeightPx} px)...
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg bg-slate-950 border border-slate-800 flex flex-col items-center space-y-3"
                >
                  <div className="w-full flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">
                      Trang {idx + 1} / {pages.length}
                    </span>
                    <span className="font-mono-tabular text-slate-400 text-[11px]">
                      300 DPI · {formatFileSize(file.sizeBytes)}
                    </span>
                  </div>

                  <div className="bg-slate-900 p-3 rounded border border-slate-800/80 flex items-center justify-center w-full">
                    <img
                      src={file.url}
                      alt={`Bản xem trước 300 DPI Trang ${idx + 1}`}
                      className="max-h-72 w-auto object-contain shadow-lg bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => downloadSinglePageJpg(file.url, idx + 1)}
                    className="w-full py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-brand-400" />
                    <span>
                      Tải JPG Trang {idx + 1} ({formatFileSize(file.sizeBytes)})
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-400">
            Hạ phân giải đa bước sắc nét, nhúng chuẩn 300 DPI & đồng nhất bộ lọc
            màu.
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
            >
              Đóng
            </button>

            {!isRendering && renderedFiles.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={
                    renderedFiles.length === 1
                      ? () => downloadSinglePageJpg(renderedFiles[0].url, 1)
                      : downloadAllPagesJpg
                  }
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {renderedFiles.length === 1
                      ? 'Tải file JPG 300 DPI'
                      : `Tải tất cả (${renderedFiles.length} trang JPG 300 DPI)`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintNow}
                  className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In ngay (Tỷ lệ 100%)</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

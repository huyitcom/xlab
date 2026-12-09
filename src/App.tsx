import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CutLineMode,
  DEFAULT_IMAGE_ADJUSTMENTS,
  ElementType,
  PaperPresetId,
  PaperSize,
  PhotoAsset,
  SavedTemplate,
  StudioElement,
  StudioPage,
  StudioProjectState,
} from './types/studio';
import {
  clampPhotoOffsetsToPreventWhiteGaps,
  clonePageElementsEmpty,
  countAssetUsageAcrossPages,
  createFrameForDroppedAsset,
  createUid,
  distributePhotosAcrossPages,
  generatePresetElements,
  getAutoRotationForFrame,
  getFrameInnerSlotMm,
  isPhotoFrameElement,
  mmToPx300Dpi,
  roundMm,
} from './utils/layoutMath';
import {
  createPhotoAssetFromFile,
  createPhotoAssetFromUrl,
} from './utils/imageProcessor';
import {
  deleteTemplateFromIdb,
  loadAllTemplatesFromIdb,
  loadWorkspaceFromIdb,
  saveTemplateToIdb,
  saveWorkspaceToIdb,
} from './utils/storageIdb';
import { BUILTIN_SAMPLE_PHOTOS } from './utils/sampleAssets';
import { TopBar } from './components/TopBar';
import {
  LeftSidebar,
  PresetsSubTabId,
  SidebarTabId,
} from './components/LeftSidebar';
import { StudioCanvas } from './components/StudioCanvas';
import { RightInspector } from './components/RightInspector';
import { ExportAndPrintModal, SaveTemplateModal } from './components/Modals';

interface HistorySnapshot {
  paper: PaperSize;
  pages: StudioPage[];
  activePageIndex: number;
  assets?: Record<string, PhotoAsset>;
}

const DEFAULT_PAPER_A4: PaperSize = {
  id: 'A4',
  name: 'Khổ A4 chuẩn',
  widthMm: 210,
  heightMm: 297,
  orientation: 'portrait',
};

function createInitialPages(): StudioPage[] {
  return [
    {
      id: createUid('page'),
      name: 'Trang 1',
      presetApplied: 'polaroid-6x9',
      elements: generatePresetElements('polaroid-6x9', 210, 297),
    },
  ];
}

export default function App() {
  const [projectName, setProjectName] = useState<string>(
    'Đơn in Polaroid & Ảnh thẻ khách lẻ'
  );
  const [paper, setPaper] = useState<PaperSize>(DEFAULT_PAPER_A4);
  const [pages, setPages] = useState<StudioPage[]>(createInitialPages);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [assets, setAssets] = useState<Record<string, PhotoAsset>>({});

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cropModeElementId, setCropModeElementId] = useState<string | null>(
    null
  );
  const [clipboardElements, setClipboardElements] = useState<StudioElement[]>(
    []
  );
  const [activeSidebarTab, setActiveSidebarTab] =
    useState<SidebarTabId>('library');
  const [activePresetsSubTab, setActivePresetsSubTab] =
    useState<PresetsSubTabId>('builtin');
  const [recentUploadedAssetIds, setRecentUploadedAssetIds] = useState<
    string[]
  >([]);
  const [cutLineMode, setCutLineMode] = useState<CutLineMode>('off');
  const [zoom, setZoom] = useState<number>(0.85);

  // Lịch sử Hoàn tác / Làm lại (Undo / Redo)
  const [historyPast, setHistoryPast] = useState<HistorySnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<HistorySnapshot[]>([]);

  // Trạng thái tự động lưu IndexedDB
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved'>('saved');
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  // Danh sách mẫu đã lưu của người dùng
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);

  // Hộp thoại (Modals) & Thông báo
  const [isSaveTemplateOpen, setIsSaveTemplateOpen] = useState<boolean>(false);
  const [exportPrintMode, setExportPrintMode] = useState<
    'export-jpg' | 'print-preview' | null
  >(null);
  const [isLoadingSamplePhotos, setIsLoadingSamplePhotos] =
    useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Input chọn file ẩn
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetFrameIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // 1. Khôi phục phiên làm việc và danh sách mẫu từ IndexedDB khi mở ứng dụng
  useEffect(() => {
    let mounted = true;

    async function initFromIndexedDb() {
      const [savedState, templates] = await Promise.all([
        loadWorkspaceFromIdb(),
        loadAllTemplatesFromIdb(),
      ]);

      if (!mounted) return;
      setSavedTemplates(templates);

      if (savedState && savedState.pages && savedState.pages.length > 0) {
        setProjectName(savedState.projectName || 'Dự án in ảnh');
        setPaper(savedState.paper || DEFAULT_PAPER_A4);
        setPages(savedState.pages);
        setActivePageIndex(
          Math.min(
            savedState.activePageIndex || 0,
            savedState.pages.length - 1
          )
        );
        setAssets(savedState.assets || {});
        const hydratedCutMode: CutLineMode =
          savedState.cutLineMode === 'single' ||
          savedState.cutLineMode === 'double' ||
          savedState.cutLineMode === 'off'
            ? savedState.cutLineMode
            : savedState.showCutLines
            ? 'double'
            : 'off';
        setCutLineMode(hydratedCutMode);
        setIsHydrated(true);
      } else {
        // Lần đầu tiên mở ứng dụng: nạp sẵn 4 ảnh mẫu chất lượng cao vào 4 khung Polaroid đầu tiên
        try {
          const loadedAssets: Record<string, PhotoAsset> = {};
          const assetIdList: string[] = [];
          for (const sample of BUILTIN_SAMPLE_PHOTOS) {
            const asset = await createPhotoAssetFromUrl(
              sample.url,
              sample.name
            );
            loadedAssets[asset.id] = asset;
            assetIdList.push(asset.id);
          }
          if (!mounted) return;
          const initialPages = createInitialPages();
          const dist = distributePhotosAcrossPages(
            initialPages,
            0,
            null,
            assetIdList,
            loadedAssets
          );
          setAssets(loadedAssets);
          setPages(dist.pages);
        } catch {
          // Nếu không tải được ảnh mẫu thì vẫn giữ khung trống
        } finally {
          if (mounted) setIsHydrated(true);
        }
      }
    }

    initFromIndexedDb();
    return () => {
      mounted = false;
    };
  }, []);

  // 2. Tự động lưu vào IndexedDB sau mỗi thay đổi
  useEffect(() => {
    if (!isHydrated) return;
    setSaveStatus('saving');

    const timer = setTimeout(() => {
      const stateToSave: StudioProjectState = {
        projectName,
        paper,
        pages,
        activePageIndex,
        assets,
        cutLineMode,
        updatedAt: Date.now(),
      };
      saveWorkspaceToIdb(stateToSave)
        .then(() => {
          setSaveStatus('saved');
        })
        .catch(() => {
          setSaveStatus('saved');
        });
    }, 320);

    return () => clearTimeout(timer);
  }, [isHydrated, projectName, paper, pages, activePageIndex, assets, cutLineMode]);

  // Hàm ghi nhận snapshot vào lịch sử Undo
  const pushHistory = useCallback(
    (
      currentPaper: PaperSize = paper,
      currentPages: StudioPage[] = pages,
      currentIdx: number = activePageIndex,
      currentAssets: Record<string, PhotoAsset> = assets
    ) => {
      const snapshot: HistorySnapshot = {
        paper: { ...currentPaper },
        pages: currentPages.map((p) => ({
          ...p,
          elements: p.elements.map((el) => ({
            ...el,
            imageAdjustments: { ...el.imageAdjustments },
          })),
        })),
        activePageIndex: currentIdx,
        assets: { ...currentAssets },
      };
      setHistoryPast((prev) => [...prev.slice(-29), snapshot]);
      setHistoryFuture([]);
    },
    [paper, pages, activePageIndex, assets]
  );

  // Ref lưu snapshot trước khi bắt đầu kéo chuột trên Canvas
  const preDragSnapshotRef = useRef<HistorySnapshot | null>(null);

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    const currentSnapshot: HistorySnapshot = {
      paper: { ...paper },
      pages: pages.map((p) => ({
        ...p,
        elements: p.elements.map((el) => ({
          ...el,
          imageAdjustments: { ...el.imageAdjustments },
        })),
      })),
      activePageIndex,
      assets: { ...assets },
    };
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [currentSnapshot, ...prev]);
    setPaper(previous.paper);
    setPages(previous.pages);
    if (previous.assets) {
      setAssets(previous.assets);
    }
    setActivePageIndex(
      Math.min(previous.activePageIndex, previous.pages.length - 1)
    );
    setSelectedIds([]);
    setCropModeElementId(null);
  }, [historyPast, paper, pages, activePageIndex, assets]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    const currentSnapshot: HistorySnapshot = {
      paper: { ...paper },
      pages: pages.map((p) => ({
        ...p,
        elements: p.elements.map((el) => ({
          ...el,
          imageAdjustments: { ...el.imageAdjustments },
        })),
      })),
      activePageIndex,
      assets: { ...assets },
    };
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev, currentSnapshot]);
    setPaper(next.paper);
    setPages(next.pages);
    if (next.assets) {
      setAssets(next.assets);
    }
    setActivePageIndex(Math.min(next.activePageIndex, next.pages.length - 1));
    setSelectedIds([]);
    setCropModeElementId(null);
  }, [historyFuture, paper, pages, activePageIndex, assets]);

  // Cập nhật các phần tử trên trang hiện tại
  const updateCurrentPageElements = useCallback(
    (
      updater: (elements: StudioElement[]) => StudioElement[],
      recordHistory = true
    ) => {
      if (recordHistory) {
        pushHistory();
      } else if (!preDragSnapshotRef.current) {
        preDragSnapshotRef.current = {
          paper: { ...paper },
          pages: pages.map((p) => ({
            ...p,
            elements: p.elements.map((el) => ({
              ...el,
              imageAdjustments: { ...el.imageAdjustments },
            })),
          })),
          activePageIndex,
        };
      }

      setPages((prevPages) =>
        prevPages.map((p, idx) =>
          idx === activePageIndex ? { ...p, elements: updater(p.elements) } : p
        )
      );
    },
    [activePageIndex, paper, pages, pushHistory]
  );

  const commitDragHistory = useCallback(() => {
    if (preDragSnapshotRef.current) {
      const snap = preDragSnapshotRef.current;
      preDragSnapshotRef.current = null;
      setHistoryPast((prev) => [...prev.slice(-29), snap]);
      setHistoryFuture([]);
    }
  }, []);

  // Quản lý khổ giấy
  const applyPaperSizeAndRefitPreset = (newPaper: PaperSize) => {
    pushHistory();
    setPaper(newPaper);

    // Nếu trang hiện tại đang áp dụng một mẫu preset, tự động dàn lại vừa khít khổ giấy mới nhưng giữ lại các ảnh đã nạp!
    setPages((prevPages) =>
      prevPages.map((page) => {
        if (!page.presetApplied) return page;
        const existingPhotoIds = page.elements
          .filter((e) => isPhotoFrameElement(e) && Boolean(e.imageId))
          .map((e) => e.imageId as string);
        const newElements = generatePresetElements(
          page.presetApplied,
          newPaper.widthMm,
          newPaper.heightMm
        );
        let photoIdx = 0;
        for (const el of newElements) {
          if (isPhotoFrameElement(el) && photoIdx < existingPhotoIds.length) {
            const imgId = existingPhotoIds[photoIdx++];
            el.imageId = imgId;
            const asset = assets[imgId];
            if (asset) {
              const slot = getFrameInnerSlotMm(el);
              const autoRot = getAutoRotationForFrame(
                asset.widthPx,
                asset.heightPx,
                slot.widthMm,
                slot.heightMm
              );
              el.imageAdjustments = {
                ...DEFAULT_IMAGE_ADJUSTMENTS,
                rotation: autoRot,
              };
            }
          }
        }
        return {
          ...page,
          elements: newElements,
        };
      })
    );
    setSelectedIds([]);
    setCropModeElementId(null);
  };

  const handleSelectPaperPreset = (presetId: PaperPresetId) => {
    if (presetId === 'A4') {
      applyPaperSizeAndRefitPreset({
        id: 'A4',
        name: 'Khổ A4 chuẩn',
        widthMm: 210,
        heightMm: 297,
        orientation: 'portrait',
      });
    } else if (presetId === 'A5') {
      applyPaperSizeAndRefitPreset({
        id: 'A5',
        name: 'Khổ A5 chuẩn',
        widthMm: 148,
        heightMm: 210,
        orientation: 'portrait',
      });
    } else if (presetId === '10x15') {
      applyPaperSizeAndRefitPreset({
        id: '10x15',
        name: 'Khổ 10×15 cm (4R)',
        widthMm: 100,
        heightMm: 150,
        orientation: 'portrait',
      });
    } else {
      setPaper((prev) => ({
        ...prev,
        id: 'CUSTOM',
        name: 'Khổ tùy chỉnh',
      }));
    }
  };

  const handleCustomPaperChange = (widthMm: number, heightMm: number) => {
    const w = roundMm(widthMm);
    const h = roundMm(heightMm);
    applyPaperSizeAndRefitPreset({
      id: 'CUSTOM',
      name: `Tùy chỉnh ${w}×${h}mm`,
      widthMm: w,
      heightMm: h,
      orientation: w > h ? 'landscape' : 'portrait',
    });
    showToast(`Đã áp dụng khổ giấy tùy chỉnh ${w} × ${h} mm.`);
  };

  const handleTogglePaperOrientation = () => {
    const nextW = paper.heightMm;
    const nextH = paper.widthMm;
    applyPaperSizeAndRefitPreset({
      ...paper,
      widthMm: nextW,
      heightMm: nextH,
      orientation: nextW > nextH ? 'landscape' : 'portrait',
    });
  };

  // Áp dụng mẫu bố cục dựng sẵn (Presets) lên trang hiện tại
  const handleApplyLayoutPreset = (presetId: string) => {
    pushHistory();
    const currentPage = pages[activePageIndex];
    const existingAssetsOnPage = currentPage.elements
      .filter((e) => isPhotoFrameElement(e) && Boolean(e.imageId))
      .map((e) => ({
        imageId: e.imageId as string,
        adjustments: { ...e.imageAdjustments },
      }));

    const newElements = generatePresetElements(
      presetId,
      paper.widthMm,
      paper.heightMm
    );

    let pIdx = 0;
    let autoRotatedCount = 0;
    for (const el of newElements) {
      if (isPhotoFrameElement(el) && pIdx < existingAssetsOnPage.length) {
        const entry = existingAssetsOnPage[pIdx++];
        el.imageId = entry.imageId;
        const asset = assets[entry.imageId];
        if (asset) {
          const slot = getFrameInnerSlotMm(el);
          const autoRot = getAutoRotationForFrame(
            asset.widthPx,
            asset.heightPx,
            slot.widthMm,
            slot.heightMm
          );
          if (autoRot === -90) {
            autoRotatedCount += 1;
          }
          const clamped = clampPhotoOffsetsToPreventWhiteGaps(
            asset.widthPx,
            asset.heightPx,
            slot.widthMm,
            slot.heightMm,
            {
              scale: 1,
              rotation: autoRot,
              offsetX: 0,
              offsetY: 0,
            }
          );
          el.imageAdjustments = {
            ...entry.adjustments,
            scale: clamped.scale,
            offsetX: clamped.offsetX,
            offsetY: clamped.offsetY,
            rotation: autoRot,
          };
        } else {
          el.imageAdjustments = entry.adjustments;
        }
      }
    }

    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activePageIndex
          ? { ...p, presetApplied: presetId, elements: newElements }
          : p
      )
    );
    setSelectedIds([]);
    setCropModeElementId(null);
    const frameCount = newElements.filter(isPhotoFrameElement).length;
    if (autoRotatedCount > 0) {
      showToast(
        `Đã dàn ${frameCount} khung vừa khít khổ ${paper.widthMm}×${paper.heightMm}mm · Tự xoay -90° cho ${autoRotatedCount} ảnh lệch chiều khung.`
      );
    } else {
      showToast(
        `Đã dàn mẫu bố cục (${frameCount} khung ảnh) vừa khít khổ ${paper.widthMm}×${paper.heightMm}mm.`
      );
    }
  };

  // Thêm phần tử mở rộng trực tiếp lên trang
  const handleAddElement = (type: ElementType) => {
    pushHistory();
    const offsetMm = (pages[activePageIndex].elements.length % 5) * 4;
    let newEl: StudioElement;

    if (type === 'polaroid-frame') {
      newEl = {
        id: createUid('polaroid'),
        type: 'polaroid-frame',
        name: 'Khung Polaroid 6×9cm',
        xMm: roundMm(Math.max(5, (paper.widthMm - 60) / 2 + offsetMm)),
        yMm: roundMm(Math.max(5, (paper.heightMm - 90) / 2 + offsetMm)),
        widthMm: 60,
        heightMm: 90,
        rotation: 0,
        borderWidthMm: 0.3,
        borderColor: '#cbd5e1',
        backgroundColor: '#ffffff',
        polaroidPaddingTopMm: 4,
        polaroidPaddingSideMm: 4,
        polaroidPaddingBottomMm: 16,
        polaroidCaption: 'Kỷ niệm đẹp',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      };
    } else if (type === 'circle-frame') {
      newEl = {
        id: createUid('circle'),
        type: 'circle-frame',
        name: 'Khung ảnh tròn',
        xMm: roundMm(Math.max(5, (paper.widthMm - 55) / 2 + offsetMm)),
        yMm: roundMm(Math.max(5, (paper.heightMm - 55) / 2 + offsetMm)),
        widthMm: 55,
        heightMm: 55,
        rotation: 0,
        borderWidthMm: 2,
        borderColor: '#ffffff',
        backgroundColor: '#f1f5f9',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      };
    } else if (type === 'text') {
      newEl = {
        id: createUid('text'),
        type: 'text',
        name: 'Dòng chữ',
        xMm: roundMm(Math.max(5, (paper.widthMm - 80) / 2)),
        yMm: roundMm(Math.max(5, (paper.heightMm - 14) / 2 + offsetMm)),
        widthMm: 80,
        heightMm: 14,
        rotation: 0,
        borderWidthMm: 0,
        borderColor: '#000000',
        text: 'KỶ NIỆM TIỆM ẢNH · 2026',
        fontFamily: 'Plus Jakarta Sans',
        fontSizeMm: 4.5,
        textColor: '#0f172a',
        textAlign: 'center',
        fontWeight: 'bold',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      };
    } else if (type === 'line') {
      newEl = {
        id: createUid('line'),
        type: 'line',
        name: 'Đường kẻ / Đường cắt',
        xMm: roundMm(Math.max(5, (paper.widthMm - 100) / 2)),
        yMm: roundMm(Math.max(5, paper.heightMm / 2 + offsetMm)),
        widthMm: 100,
        heightMm: 6,
        rotation: 0,
        borderWidthMm: 0.6,
        borderColor: '#475569',
        lineStyle: 'dashed',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      };
    } else {
      newEl = {
        id: createUid('rect'),
        type: 'rect-frame',
        name: 'Khung ảnh chữ nhật',
        xMm: roundMm(Math.max(5, (paper.widthMm - 60) / 2 + offsetMm)),
        yMm: roundMm(Math.max(5, (paper.heightMm - 90) / 2 + offsetMm)),
        widthMm: 60,
        heightMm: 90,
        rotation: 0,
        borderWidthMm: 2.5,
        borderColor: '#ffffff',
        backgroundColor: '#f1f5f9',
        imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
      };
    }

    updateCurrentPageElements((prev) => [...prev, newEl], false);
    setSelectedIds([newEl.id]);
    setCropModeElementId(null);
  };

  // Nạp ảnh hàng loạt từ máy tính & Tự động phân trang
  const handleTriggerBatchUpload = (targetFrameId?: string) => {
    uploadTargetFrameIdRef.current =
      targetFrameId || (selectedIds.length === 1 ? selectedIds[0] : null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    pushHistory();

    const newAssetsMap: Record<string, PhotoAsset> = {};
    const newAssetIds: string[] = [];

    for (const file of files) {
      try {
        const asset = await createPhotoAssetFromFile(file);
        newAssetsMap[asset.id] = asset;
        newAssetIds.push(asset.id);
      } catch {
        // Bỏ qua file lỗi
      }
    }

    if (newAssetIds.length === 0) return;

    const mergedAssets = { ...assets, ...newAssetsMap };
    setAssets(mergedAssets);

    const result = distributePhotosAcrossPages(
      pages,
      activePageIndex,
      uploadTargetFrameIdRef.current,
      newAssetIds,
      mergedAssets
    );

    setPages(result.pages);
    if (result.pagesCreated > 0) {
      showToast(
        `Đã nạp ${result.assignedCount} ảnh và tự động tạo thêm ${result.pagesCreated} trang mới giữ nguyên bố cục.`
      );
    } else {
      showToast(`Đã điền ${result.assignedCount} ảnh vào các khung trên trang.`);
    }
  };

  // Nạp bộ ảnh mẫu thử nghiệm (4 hoặc 12 ảnh để test tự động phân trang)
  const handleLoadSamplePhotos = async (count: number) => {
    setIsLoadingSamplePhotos(true);
    pushHistory();
    try {
      const newAssetsMap: Record<string, PhotoAsset> = {};
      const newAssetIds: string[] = [];

      for (let i = 0; i < count; i++) {
        const sample = BUILTIN_SAMPLE_PHOTOS[i % BUILTIN_SAMPLE_PHOTOS.length];
        const asset = await createPhotoAssetFromUrl(
          sample.url,
          `${sample.name.replace('.jpg', '')}-${i + 1}.jpg`
        );
        newAssetsMap[asset.id] = asset;
        newAssetIds.push(asset.id);
      }

      const mergedAssets = { ...assets, ...newAssetsMap };
      setAssets(mergedAssets);
      const targetId = selectedIds.length === 1 ? selectedIds[0] : null;
      const result = distributePhotosAcrossPages(
        pages,
        activePageIndex,
        targetId,
        newAssetIds,
        mergedAssets
      );
      setPages(result.pages);
      if (result.pagesCreated > 0) {
        showToast(
          `Đã nạp ${result.assignedCount} ảnh mẫu và tự động tạo thêm ${result.pagesCreated} trang mới.`
        );
      } else {
        showToast(`Đã điền ${result.assignedCount} ảnh mẫu vào các khung.`);
      }
    } finally {
      setIsLoadingSamplePhotos(false);
    }
  };

  // Tải ảnh trực tiếp vào Thư viện ảnh (sau khi xong hiện gợi ý rải ảnh tự động luôn)
  const handleUploadFilesToLibrary = async (files: File[]) => {
    if (files.length === 0) return;
    const newAssetsMap: Record<string, PhotoAsset> = {};
    const newAssetIds: string[] = [];

    for (const file of files) {
      try {
        const asset = await createPhotoAssetFromFile(file);
        newAssetsMap[asset.id] = asset;
        newAssetIds.push(asset.id);
      } catch {
        // Bỏ qua file lỗi
      }
    }

    if (newAssetIds.length > 0) {
      setAssets((prev) => ({ ...prev, ...newAssetsMap }));
      setRecentUploadedAssetIds(newAssetIds);
      setActiveSidebarTab('library');
      showToast(
        `Đã thêm ${newAssetIds.length} ảnh vào Thư viện. Bạn có thể bấm rải ảnh tự động hoặc kéo thả từng ảnh.`
      );
    }
  };

  // Rải tự động ngay các ảnh vừa mới kéo thả / tải vào thư viện
  const handleAutoDistributeRecentUploads = () => {
    const validIds = recentUploadedAssetIds.filter((id) => Boolean(assets[id]));
    if (validIds.length === 0) {
      setRecentUploadedAssetIds([]);
      return;
    }

    pushHistory();
    const result = distributePhotosAcrossPages(
      pages,
      activePageIndex,
      null,
      validIds,
      assets
    );
    setPages(result.pages);
    setRecentUploadedAssetIds([]);
    if (result.pagesCreated > 0) {
      showToast(
        `Đã rải tự động ${result.assignedCount} ảnh mới và tự tạo thêm ${result.pagesCreated} trang giữ nguyên bố cục.`
      );
    } else {
      showToast(`Đã rải tự động ${result.assignedCount} ảnh mới vào các khung trống.`);
    }
  };

  // Kéo thả 1 ảnh từ Thư viện vào đúng 1 khung ảnh trên Canvas
  const handleDropAssetOnFrame = (frameId: string, assetId: string) => {
    const asset = assets[assetId];
    if (!asset) return;
    let didAutoRotate = false;
    updateCurrentPageElements((prev) =>
      prev.map((el) => {
        if (el.id !== frameId || !isPhotoFrameElement(el)) return el;
        const slot = getFrameInnerSlotMm(el);
        const autoRot = getAutoRotationForFrame(
          asset.widthPx,
          asset.heightPx,
          slot.widthMm,
          slot.heightMm
        );
        if (autoRot === -90) {
          didAutoRotate = true;
        }
        return {
          ...el,
          imageId: assetId,
          imageAdjustments: {
            ...DEFAULT_IMAGE_ADJUSTMENTS,
            rotation: autoRot,
          },
        };
      })
    );
    setSelectedIds([frameId]);
    setCropModeElementId(null);
    showToast(
      didAutoRotate
        ? `Đã đặt ảnh "${asset.name}" vào khung (tự động xoay -90° vừa khít chiều khung).`
        : `Đã đặt ảnh "${asset.name}" vào khung.`
    );
  };

  // Kéo thả 1 ảnh từ Thư viện lên vùng trống mặt giấy -> Tạo khung ảnh mới đúng vị trí thả
  const handleDropAssetOnPaper = (
    assetId: string,
    dropXMm: number,
    dropYMm: number
  ) => {
    const asset = assets[assetId];
    if (!asset) return;
    const newFrame = createFrameForDroppedAsset(
      asset,
      dropXMm,
      dropYMm,
      paper.widthMm,
      paper.heightMm
    );
    updateCurrentPageElements((prev) => [...prev, newFrame]);
    setSelectedIds([newFrame.id]);
    setCropModeElementId(null);
    showToast(
      `Đã tạo khung mới (${newFrame.widthMm}×${newFrame.heightMm}mm) với ảnh "${asset.name}".`
    );
  };

  // Kéo thả trực tiếp file ảnh từ máy tính lên Canvas (khung ảnh hoặc nền giấy)
  const handleDropFilesOnCanvas = async (
    files: File[],
    targetFrameId: string | null
  ) => {
    if (files.length === 0) return;
    pushHistory();
    const newAssetsMap: Record<string, PhotoAsset> = {};
    const newAssetIds: string[] = [];

    for (const file of files) {
      try {
        const asset = await createPhotoAssetFromFile(file);
        newAssetsMap[asset.id] = asset;
        newAssetIds.push(asset.id);
      } catch {
        // ignore invalid file
      }
    }

    if (newAssetIds.length === 0) return;
    const mergedAssets = { ...assets, ...newAssetsMap };
    setAssets(mergedAssets);

    const result = distributePhotosAcrossPages(
      pages,
      activePageIndex,
      targetFrameId,
      newAssetIds,
      mergedAssets
    );
    setPages(result.pages);
    if (result.pagesCreated > 0) {
      showToast(
        `Đã thêm ${result.assignedCount} ảnh và tự động tạo thêm ${result.pagesCreated} trang mới.`
      );
    } else {
      showToast(`Đã đặt ${result.assignedCount} ảnh vừa thả vào khung.`);
    }
  };

  // Đặt nhanh 1 ảnh từ thư viện vào khung đang chọn hoặc khung trống tiếp theo
  const handleQuickPlaceAsset = (assetId: string) => {
    const asset = assets[assetId];
    if (!asset) return;
    pushHistory();
    const targetFrameId =
      selectedIds.length === 1 &&
      currentPage.elements.some(
        (el) => el.id === selectedIds[0] && isPhotoFrameElement(el)
      )
        ? selectedIds[0]
        : null;

    const result = distributePhotosAcrossPages(
      pages,
      activePageIndex,
      targetFrameId,
      [assetId],
      assets
    );
    setPages(result.pages);
    if (result.pagesCreated > 0) {
      setActivePageIndex(result.pages.length - 1);
      showToast(
        `Đã tạo thêm trang mới và đặt "${asset.name}" vào khung đầu tiên.`
      );
    } else {
      showToast(`Đã đặt "${asset.name}" vào khung ảnh.`);
    }
  };

  // Điền tự động các ảnh từ Thư viện vào các khung còn trống
  const handleAutoFillFromLibrary = () => {
    const allAssetIds = Object.keys(assets);
    if (allAssetIds.length === 0) return;
    const usage = countAssetUsageAcrossPages(pages);
    const unusedIds = allAssetIds.filter((id) => !usage[id]);
    const queue = unusedIds.length > 0 ? unusedIds : allAssetIds;

    pushHistory();
    const result = distributePhotosAcrossPages(
      pages,
      activePageIndex,
      null,
      queue,
      assets
    );
    setPages(result.pages);
    setRecentUploadedAssetIds([]);
    if (result.pagesCreated > 0) {
      showToast(
        `Đã điền ${result.assignedCount} ảnh từ thư viện và tạo thêm ${result.pagesCreated} trang mới.`
      );
    } else {
      showToast(`Đã điền ${result.assignedCount} ảnh từ thư viện vào các khung trống.`);
    }
  };

  // Xóa 1 ảnh khỏi Thư viện (đồng thời gỡ khỏi các khung đang dùng ảnh đó)
  const handleDeleteAssetFromLibrary = (assetId: string) => {
    const target = assets[assetId];
    pushHistory();
    setAssets((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
    setRecentUploadedAssetIds((prev) => prev.filter((id) => id !== assetId));
    setPages((prevPages) =>
      prevPages.map((p) => ({
        ...p,
        elements: p.elements.map((el) =>
          el.imageId === assetId
            ? {
                ...el,
                imageId: undefined,
                imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
              }
            : el
        ),
      }))
    );
    if (target) {
      showToast(`Đã xóa "${target.name}" khỏi thư viện ảnh.`);
    }
  };

  // Xóa hết toàn bộ ảnh trong Thư viện (hỗ trợ Hoàn tác Ctrl+Z)
  const handleClearAllAssetsFromLibrary = () => {
    const count = Object.keys(assets).length;
    if (count === 0) return;
    pushHistory();
    setAssets({});
    setRecentUploadedAssetIds([]);
    setPages((prevPages) =>
      prevPages.map((p) => ({
        ...p,
        elements: p.elements.map((el) =>
          isPhotoFrameElement(el) && el.imageId
            ? {
                ...el,
                imageId: undefined,
                imageAdjustments: { ...DEFAULT_IMAGE_ADJUSTMENTS },
              }
            : el
        ),
      }))
    );
    setCropModeElementId(null);
    showToast(
      `Đã xóa hết ${count} ảnh khỏi thư viện (bấm Hoàn tác nếu muốn khôi phục).`
    );
  };

  // Nhóm / Bỏ nhóm / Nhân bản / Xóa các khung đang chọn
  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const newGroupId = createUid('group');
    updateCurrentPageElements((prev) =>
      prev.map((el) =>
        selectedIds.includes(el.id) ? { ...el, groupId: newGroupId } : el
      )
    );
    showToast(`Đã nhóm ${selectedIds.length} phần tử để di chuyển đồng bộ.`);
  }, [selectedIds, updateCurrentPageElements, showToast]);

  const handleUngroupSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    updateCurrentPageElements((prev) =>
      prev.map((el) =>
        selectedIds.includes(el.id) ? { ...el, groupId: undefined } : el
      )
    );
    showToast('Đã bỏ nhóm các phần tử đang chọn.');
  }, [selectedIds, updateCurrentPageElements, showToast]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const currentPage = pages[activePageIndex];
    const toClone = currentPage.elements.filter((el) =>
      selectedIds.includes(el.id)
    );
    if (toClone.length === 0) return;

    const groupMap = new Map<string, string>();
    const clonedElements: StudioElement[] = toClone.map((el) => {
      let nextGroupId: string | undefined;
      if (el.groupId) {
        if (!groupMap.has(el.groupId)) {
          groupMap.set(el.groupId, createUid('group'));
        }
        nextGroupId = groupMap.get(el.groupId);
      }
      return {
        ...el,
        id: createUid(el.type),
        xMm: roundMm(Math.min(paper.widthMm - el.widthMm, el.xMm + 6)),
        yMm: roundMm(Math.min(paper.heightMm - el.heightMm, el.yMm + 6)),
        groupId: nextGroupId,
        imageAdjustments: { ...el.imageAdjustments },
      };
    });

    updateCurrentPageElements((prev) => [...prev, ...clonedElements]);
    setSelectedIds(clonedElements.map((c) => c.id));
  }, [
    selectedIds,
    pages,
    activePageIndex,
    paper.widthMm,
    paper.heightMm,
    updateCurrentPageElements,
  ]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    updateCurrentPageElements((prev) =>
      prev.filter((el) => !selectedIds.includes(el.id))
    );
    setSelectedIds([]);
    setCropModeElementId(null);
  }, [selectedIds, updateCurrentPageElements]);

  // Quản lý danh sách nhiều trang (Thêm / Nhân bản / Xóa trang)
  const handleAddPage = () => {
    pushHistory();
    const currentPage = pages[activePageIndex];
    // Tạo trang mới giữ nguyên bố cục khung trống của trang hiện tại
    const newElements =
      currentPage && currentPage.elements.length > 0
        ? clonePageElementsEmpty(currentPage.elements)
        : generatePresetElements('polaroid-6x9', paper.widthMm, paper.heightMm);

    const newPage: StudioPage = {
      id: createUid('page'),
      name: `Trang ${pages.length + 1}`,
      presetApplied: currentPage?.presetApplied || 'polaroid-6x9',
      elements: newElements,
    };
    const nextPages = [...pages, newPage];
    setPages(nextPages);
    setActivePageIndex(nextPages.length - 1);
    setSelectedIds([]);
    setCropModeElementId(null);
  };

  const handleDuplicatePage = (index: number) => {
    pushHistory();
    const sourcePage = pages[index];
    if (!sourcePage) return;

    const groupMap = new Map<string, string>();
    const clonedElements = sourcePage.elements.map((el) => {
      let nextGroup: string | undefined;
      if (el.groupId) {
        if (!groupMap.has(el.groupId)) {
          groupMap.set(el.groupId, createUid('group'));
        }
        nextGroup = groupMap.get(el.groupId);
      }
      return {
        ...el,
        id: createUid(el.type),
        groupId: nextGroup,
        imageAdjustments: { ...el.imageAdjustments },
      };
    });

    const duplicatedPage: StudioPage = {
      id: createUid('page'),
      name: `Trang ${pages.length + 1}`,
      presetApplied: sourcePage.presetApplied,
      elements: clonedElements,
    };

    const nextPages = [
      ...pages.slice(0, index + 1),
      duplicatedPage,
      ...pages.slice(index + 1),
    ];
    setPages(nextPages);
    setActivePageIndex(index + 1);
    setSelectedIds([]);
    setCropModeElementId(null);
    showToast(`Đã nhân bản Trang ${index + 1}.`);
  };

  const handleDeletePage = (index: number) => {
    if (pages.length <= 1) return;
    pushHistory();
    const nextPages = pages.filter((_, idx) => idx !== index);
    setPages(nextPages);
    setActivePageIndex(Math.max(0, Math.min(activePageIndex, nextPages.length - 1)));
    setSelectedIds([]);
    setCropModeElementId(null);
  };

  // Lưu thành mẫu (Save Template vào IndexedDB)
  const handleConfirmSaveTemplate = async (
    name: string,
    includePhotos: boolean
  ) => {
    const pagesCopy: StudioPage[] = pages.map((p) => ({
      ...p,
      elements: p.elements.map((el) => ({
        ...el,
        imageId: includePhotos ? el.imageId : undefined,
        imageAdjustments: includePhotos
          ? { ...el.imageAdjustments }
          : { ...DEFAULT_IMAGE_ADJUSTMENTS },
      })),
    }));

    const referencedAssets: Record<string, PhotoAsset> = {};
    if (includePhotos) {
      for (const p of pagesCopy) {
        for (const el of p.elements) {
          if (el.imageId && assets[el.imageId]) {
            referencedAssets[el.imageId] = assets[el.imageId];
          }
        }
      }
    }

    const newTemplate: SavedTemplate = {
      id: createUid('tpl'),
      name,
      createdAt: Date.now(),
      paper: { ...paper },
      pages: pagesCopy,
      includePhotos,
      assets: includePhotos ? referencedAssets : undefined,
    };

    await saveTemplateToIdb(newTemplate);
    const updatedList = await loadAllTemplatesFromIdb();
    setSavedTemplates(updatedList);
    setIsSaveTemplateOpen(false);
    setActiveSidebarTab('presets');
    setActivePresetsSubTab('saved');
    showToast(`Đã lưu mẫu "${name}" vào mục Đã lưu trong tab Mẫu.`);
  };

  const handleApplySavedTemplate = (tpl: SavedTemplate) => {
    pushHistory();
    setPaper({ ...tpl.paper });
    if (tpl.includePhotos && tpl.assets) {
      setAssets((prev) => ({ ...prev, ...tpl.assets }));
    }
    const restoredPages: StudioPage[] = tpl.pages.map((p) => ({
      ...p,
      id: createUid('page'),
      elements: p.elements.map((el) => ({
        ...el,
        id: createUid(el.type),
        imageAdjustments: { ...el.imageAdjustments },
      })),
    }));
    setPages(restoredPages);
    setActivePageIndex(0);
    setSelectedIds([]);
    setCropModeElementId(null);
    showToast(`Đã áp dụng mẫu "${tpl.name}" (${tpl.paper.widthMm}×${tpl.paper.heightMm}mm).`);
  };

  const handleDeleteSavedTemplate = async (id: string) => {
    await deleteTemplateFromIdb(id);
    const updatedList = await loadAllTemplatesFromIdb();
    setSavedTemplates(updatedList);
    showToast('Đã xóa mẫu khỏi danh sách.');
  };

  // Chọn chế độ đường cắt mờ thành phẩm: Tắt / Đơn / Đôi (hiển thị cả trên Canvas lẫn khi in & xuất JPG 300 DPI)
  const handleChangeCutLineMode = useCallback(
    (mode: CutLineMode) => {
      setCutLineMode(mode);
      if (mode === 'off') {
        showToast('Đã tắt đường cắt mờ.');
      } else if (mode === 'single') {
        showToast(
          'Đường cắt mờ (Đơn): 1 đường cắt chung ở chính giữa khe hở giữa các khung để cắt nhanh 1 nhát.'
        );
      } else {
        showToast(
          'Đường cắt mờ (Đôi): vẽ viền cắt riêng quanh từng khung ảnh (2 đường cắt hai bên khe hở).'
        );
      }
    },
    [showToast]
  );

  // Xuất JPG 300 DPI: Mở hộp thoại kết xuất 1 lần duy nhất (tự động tải thẳng .jpg nếu có 1 trang)
  const handleExportPng300DpiClick = () => {
    setExportPrintMode('export-jpg');
  };

  // Phím tắt bàn phím (Ctrl+Z, Ctrl+Y, Ctrl+C, Ctrl+V, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      const isTypingInInput =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select';
      if (isTypingInInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          const currentPage = pages[activePageIndex];
          const copied = currentPage.elements.filter((el) =>
            selectedIds.includes(el.id)
          );
          setClipboardElements(copied);
          showToast(`Đã sao chép ${copied.length} phần tử.`);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardElements.length > 0) {
          e.preventDefault();
          const pasted = clipboardElements.map((el) => ({
            ...el,
            id: createUid(el.type),
            xMm: roundMm(Math.min(paper.widthMm - el.widthMm, el.xMm + 6)),
            yMm: roundMm(Math.min(paper.heightMm - el.heightMm, el.yMm + 6)),
            imageAdjustments: { ...el.imageAdjustments },
          }));
          updateCurrentPageElements((prev) => [...prev, ...pasted]);
          setSelectedIds(pasted.map((p) => p.id));
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleUndo,
    handleRedo,
    selectedIds,
    pages,
    activePageIndex,
    clipboardElements,
    paper.widthMm,
    paper.heightMm,
    updateCurrentPageElements,
    handleDeleteSelected,
    showToast,
  ]);

  const currentPage = pages[activePageIndex] || pages[0];
  const selectedElements = currentPage.elements.filter((el) =>
    selectedIds.includes(el.id)
  );
  const assetUsageCounts = useMemo(
    () => countAssetUsageAcrossPages(pages),
    [pages]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Input ẩn dùng để chọn nhiều file ảnh cùng lúc từ máy tính */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleFilesSelected}
        className="hidden"
      />

      {/* Thanh trên cùng (Top Bar) */}
      <TopBar
        projectName={projectName}
        onProjectNameChange={setProjectName}
        saveStatus={saveStatus}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onTriggerBatchUpload={() => handleTriggerBatchUpload()}
        onOpenSaveTemplate={() => setIsSaveTemplateOpen(true)}
        onOpenPrintPreview={() => setExportPrintMode('print-preview')}
        onExportPng300Dpi={handleExportPng300DpiClick}
      />

      {/* Bố cục 3 cột chuẩn Studio: Cột trái (Công cụ & Mẫu) - Trung tâm (Canvas) - Cột phải (Thuộc tính Inspector) */}
      <div className="flex-1 flex overflow-hidden">
        <LeftSidebar
          activeTab={activeSidebarTab}
          onSelectTab={setActiveSidebarTab}
          activePresetsSubTab={activePresetsSubTab}
          onSelectPresetsSubTab={setActivePresetsSubTab}
          paper={paper}
          onSelectPaperPreset={handleSelectPaperPreset}
          onCustomPaperChange={handleCustomPaperChange}
          onTogglePaperOrientation={handleTogglePaperOrientation}
          activePresetId={currentPage.presetApplied}
          onApplyLayoutPreset={handleApplyLayoutPreset}
          onAddElement={handleAddElement}
          onTriggerBatchUpload={() => handleTriggerBatchUpload()}
          onLoadSamplePhotos={handleLoadSamplePhotos}
          isLoadingSamplePhotos={isLoadingSamplePhotos}
          assets={assets}
          assetUsageCounts={assetUsageCounts}
          recentUploadedAssetIds={recentUploadedAssetIds}
          onUploadFilesToLibrary={handleUploadFilesToLibrary}
          onAutoDistributeRecentUploads={handleAutoDistributeRecentUploads}
          onDismissRecentUploadsPrompt={() => setRecentUploadedAssetIds([])}
          onQuickPlaceAsset={handleQuickPlaceAsset}
          onAutoFillFromLibrary={handleAutoFillFromLibrary}
          onDeleteAssetFromLibrary={handleDeleteAssetFromLibrary}
          onClearAllAssetsFromLibrary={handleClearAllAssetsFromLibrary}
          savedTemplates={savedTemplates}
          onApplySavedTemplate={handleApplySavedTemplate}
          onDeleteSavedTemplate={handleDeleteSavedTemplate}
          onOpenSaveTemplate={() => setIsSaveTemplateOpen(true)}
        />

        <StudioCanvas
          paper={paper}
          pages={pages}
          activePageIndex={activePageIndex}
          selectedIds={selectedIds}
          cropModeElementId={cropModeElementId}
          assets={assets}
          zoom={zoom}
          onZoomChange={setZoom}
          onSelectElements={setSelectedIds}
          onSetCropModeElement={setCropModeElementId}
          onUpdateElements={updateCurrentPageElements}
          onCommitHistory={commitDragHistory}
          onTriggerBatchUpload={handleTriggerBatchUpload}
          onSelectPage={(idx) => {
            setActivePageIndex(idx);
            setSelectedIds([]);
            setCropModeElementId(null);
          }}
          onAddPage={handleAddPage}
          onDuplicatePage={handleDuplicatePage}
          onDeletePage={handleDeletePage}
          onGroupSelected={handleGroupSelected}
          onUngroupSelected={handleUngroupSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
          onDropAssetOnFrame={handleDropAssetOnFrame}
          onDropAssetOnPaper={handleDropAssetOnPaper}
          onDropFilesOnCanvas={handleDropFilesOnCanvas}
          cutLineMode={cutLineMode}
          onChangeCutLineMode={handleChangeCutLineMode}
        />

        <RightInspector
          paper={paper}
          selectedElements={selectedElements}
          assets={assets}
          cropModeElementId={cropModeElementId}
          onSetCropModeElement={setCropModeElementId}
          onUpdateSelectedElements={(updater) => {
            updateCurrentPageElements((prev) =>
              prev.map((el) => (selectedIds.includes(el.id) ? updater(el) : el))
            );
          }}
          onTriggerBatchUpload={handleTriggerBatchUpload}
          onGroupSelected={handleGroupSelected}
          onUngroupSelected={handleUngroupSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
        />
      </div>

      {/* Hộp thoại Lưu thành mẫu */}
      <SaveTemplateModal
        isOpen={isSaveTemplateOpen}
        paper={paper}
        pageCount={pages.length}
        onClose={() => setIsSaveTemplateOpen(false)}
        onConfirmSave={handleConfirmSaveTemplate}
      />

      {/* Hộp thoại Xem trước & In / Xuất JPG 300 DPI */}
      <ExportAndPrintModal
        mode={exportPrintMode}
        projectName={projectName}
        paper={paper}
        pages={pages}
        assets={assets}
        cutLineMode={cutLineMode}
        onChangeCutLineMode={handleChangeCutLineMode}
        onClose={() => setExportPrintMode(null)}
        onAutoDownloaded={(msg) => showToast(msg)}
      />

      {/* Thông báo nhanh (Toast) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-16 right-6 z-50 bg-slate-900 border border-brand-500/60 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

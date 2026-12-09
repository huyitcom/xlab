import {
  CutLineMode,
  ImageAdjustments,
  PaperSize,
  PhotoAsset,
  StudioElement,
  StudioPage,
} from '../types/studio';
import {
  clampPhotoOffsetsToPreventWhiteGaps,
  computeCutGuides,
  computeRotatedCoverDrawSize,
  createUid,
  mmToPx300Dpi,
} from './layoutMath';

/**
 * Áp dụng Độ sáng (Brightness), Tương phản (Contrast), Độ bão hòa (Saturation)
 * và Độ nét (3x3 Convolution Sharpen Filter) trực tiếp trên mảng pixel RGBA.
 * Hàm thuần túy (pure function) dùng chung cho cả khung xem trước trực tiếp trên Canvas
 * và bộ kết xuất 300 DPI / In ấn để đảm bảo đồng nhất 100%.
 */
export function applyPixelColorAndSharpen(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  adjustments: ImageAdjustments
): Uint8ClampedArray {
  const { brightness, contrast, saturation, sharpness } = adjustments;
  const hasColorChange =
    brightness !== 0 || contrast !== 0 || saturation !== 0;
  const hasSharpen = sharpness > 0;

  if (!hasColorChange && !hasSharpen) {
    return new Uint8ClampedArray(srcData);
  }

  const totalPixels = width * height * 4;
  const colorAdjusted = new Uint8ClampedArray(totalPixels);

  // Hệ số chỉnh màu
  // Brightness: -100..100 -> cộng thêm offset (-128..128)
  const bOffset = (brightness / 100) * 110;
  // Contrast: -100..100 -> factor
  const cVal = (contrast / 100) * 128;
  const cFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
  // Saturation: -100..100 -> factor (0..2)
  const sFactor = 1 + saturation / 100;

  for (let i = 0; i < totalPixels; i += 4) {
    let r = srcData[i];
    let g = srcData[i + 1];
    let b = srcData[i + 2];
    const a = srcData[i + 3];

    if (hasColorChange) {
      // 1. Brightness
      r += bOffset;
      g += bOffset;
      b += bOffset;

      // 2. Contrast
      r = cFactor * (r - 128) + 128;
      g = cFactor * (g - 128) + 128;
      b = cFactor * (b - 128) + 128;

      // 3. Saturation (Rec. 709 luminance)
      if (saturation !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = luma + (r - luma) * sFactor;
        g = luma + (g - luma) * sFactor;
        b = luma + (b - luma) * sFactor;
      }
    }

    colorAdjusted[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    colorAdjusted[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    colorAdjusted[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    colorAdjusted[i + 3] = a;
  }

  if (!hasSharpen || width < 3 || height < 3) {
    return colorAdjusted;
  }

  // 4. Convolution Sharpen Filter (Ma trận làm nét 3x3: [0, -k, 0, -k, 1+4k, -k, 0, -k, 0])
  const amount = (sharpness / 100) * 1.15; // k từ 0 đến 1.15
  const centerWeight = 1 + 4 * amount;
  const neighborWeight = -amount;

  const output = new Uint8ClampedArray(colorAdjusted);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * stride;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x * 4;
      const topIdx = idx - stride;
      const bottomIdx = idx + stride;
      const leftIdx = idx - 4;
      const rightIdx = idx + 4;

      for (let c = 0; c < 3; c++) {
        const val =
          colorAdjusted[idx + c] * centerWeight +
          (colorAdjusted[topIdx + c] +
            colorAdjusted[bottomIdx + c] +
            colorAdjusted[leftIdx + c] +
            colorAdjusted[rightIdx + c]) *
            neighborWeight;
        output[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }
  }

  return output;
}

// Bộ nhớ đệm HTMLImageElement để không phải tạo lại khi kéo thanh trượt
const imageElementCache = new Map<string, HTMLImageElement>();

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  const cached = imageElementCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageElementCache.set(url, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Tạo thumbnail nhẹ (~700px cạnh dài) để hiển thị mượt trên Canvas khi tải 20-30 ảnh,
 * đồng thời giữ nguyên ảnh gốc độ phân giải cao cho xuất 300 DPI.
 */
export async function createPhotoAssetFromFile(file: File): Promise<PhotoAsset> {
  const originalUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });

  return createPhotoAssetFromUrl(originalUrl, file.name);
}

export async function createPhotoAssetFromUrl(
  url: string,
  name: string
): Promise<PhotoAsset> {
  const img = await loadImageElement(url);
  const maxThumbDim = 720;
  const scale = Math.min(1, maxThumbDim / Math.max(img.naturalWidth, img.naturalHeight));
  const thumbW = Math.max(1, Math.round(img.naturalWidth * scale));
  const thumbH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = thumbW;
  canvas.height = thumbH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, thumbW, thumbH);
  }
  const thumbnailUrl = canvas.toDataURL('image/jpeg', 0.86);

  // Nếu url là đường dẫn tĩnh (/src/assets/...), chuyển về dataUrl gốc để lưu bền vững trong IndexedDB
  let persistentOriginalUrl = url;
  if (!url.startsWith('data:')) {
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = img.naturalWidth;
    fullCanvas.height = img.naturalHeight;
    const fullCtx = fullCanvas.getContext('2d');
    if (fullCtx) {
      fullCtx.drawImage(img, 0, 0);
      persistentOriginalUrl = fullCanvas.toDataURL('image/jpeg', 0.94);
    }
  }

  return {
    id: createUid('photo'),
    name,
    originalUrl: persistentOriginalUrl,
    thumbnailUrl,
    widthPx: img.naturalWidth,
    heightPx: img.naturalHeight,
  };
}

/**
 * Hạ độ phân giải ảnh nhiều bước (Progressive Mipmap Downsampling — mỗi bước giảm ~50%)
 * trước bước vẽ cuối để tránh hiện tượng mờ / răng cưa khi thu nhỏ ảnh máy ảnh 12MP–24MP
 * xuống khung in nhỏ (tương đương thuật toán Bicubic Sharper trong Photoshop).
 */
function progressiveDownscaleImage(
  img: HTMLImageElement,
  targetDrawW: number,
  targetDrawH: number
): HTMLCanvasElement | HTMLImageElement {
  let curW = img.naturalWidth;
  let curH = img.naturalHeight;
  const safeTargetW = Math.max(2, targetDrawW);
  const safeTargetH = Math.max(2, targetDrawH);

  if (curW <= safeTargetW * 1.75 && curH <= safeTargetH * 1.75) {
    return img;
  }

  let source: HTMLImageElement | HTMLCanvasElement = img;
  let passes = 0;

  while (
    passes < 5 &&
    curW * 0.5 >= safeTargetW * 1.15 &&
    curH * 0.5 >= safeTargetH * 1.15
  ) {
    const nextW = Math.max(2, Math.round(curW * 0.5));
    const nextH = Math.max(2, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(source, 0, 0, nextW, nextH);
    source = stepCanvas;
    curW = nextW;
    curH = nextH;
    passes += 1;
  }

  return source;
}

/**
 * Vẽ ảnh đã qua bộ chỉnh màu + convolution sharpen + cover fit + pan/zoom/rotate
 * vào một vùng khung (innerX, innerY, innerW, innerH) trên context 2D.
 * Khi `isHighQualityExport = true` (xuất 300 DPI / In): bật hạ phân giải đa bước,
 * bù nét vi chi tiết khi thu nhỏ ảnh lớn và ghép 1:1 theo pixel nguyên để ảnh sắc nét như file gốc.
 */
export function drawAdjustedPhotoIntoSlot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
  adjustments: ImageAdjustments,
  isCircle: boolean,
  isHighQualityExport = false
): void {
  const drawX = isHighQualityExport ? Math.round(innerX) : innerX;
  const drawY = isHighQualityExport ? Math.round(innerY) : innerY;
  const targetW = Math.max(2, Math.round(innerW));
  const targetH = Math.max(2, Math.round(innerH));

  // Tạo offscreen canvas đúng kích thước slot để vừa thực hiện cover + pan/zoom/rotate vừa chạy convolution sharpen
  const slotCanvas = document.createElement('canvas');
  slotCanvas.width = targetW;
  slotCanvas.height = targetH;
  const slotCtx = slotCanvas.getContext('2d');
  if (!slotCtx) return;

  slotCtx.imageSmoothingEnabled = true;
  slotCtx.imageSmoothingQuality = 'high';

  // Tính toán kích thước cover chuẩn theo góc xoay (cả 2 chiều đứng/ngang)
  const { baseDrawW, baseDrawH } = computeRotatedCoverDrawSize(
    img.naturalWidth,
    img.naturalHeight,
    targetW,
    targetH,
    adjustments.rotation || 0
  );

  // Khóa biên chống hở trắng tuyệt đối cho cả bản xem trước lẫn bản xuất 300 DPI / In
  const clamped = clampPhotoOffsetsToPreventWhiteGaps(
    img.naturalWidth,
    img.naturalHeight,
    targetW,
    targetH,
    adjustments
  );

  const userScale = clamped.scale;
  const offsetXInPx = (clamped.offsetX / 100) * targetW;
  const offsetYInPx = (clamped.offsetY / 100) * targetH;
  const innerRotRad = ((adjustments.rotation || 0) * Math.PI) / 180;

  const effDrawW = baseDrawW * userScale;
  const effDrawH = baseDrawH * userScale;
  const downscaleRatio = Math.max(
    img.naturalWidth / Math.max(1, effDrawW),
    img.naturalHeight / Math.max(1, effDrawH)
  );

  const renderSource = isHighQualityExport
    ? progressiveDownscaleImage(img, effDrawW, effDrawH)
    : img;

  slotCtx.save();
  slotCtx.translate(targetW / 2 + offsetXInPx, targetH / 2 + offsetYInPx);
  slotCtx.rotate(innerRotRad);
  slotCtx.scale(userScale, userScale);
  slotCtx.drawImage(
    renderSource,
    -baseDrawW / 2,
    -baseDrawH / 2,
    baseDrawW,
    baseDrawH
  );
  slotCtx.restore();

  // Khi xuất in 300 DPI mà ảnh gốc lớn bị thu nhỏ > 1.35x, tự động bù vi nét nhẹ (kiểu Bicubic Sharper)
  // để khôi phục độ sắc nét tương đương ảnh gốc mà không tạo viền gắt.
  const autoDownscaleSharpness =
    isHighQualityExport && downscaleRatio > 1.35
      ? Math.min(22, Math.round((downscaleRatio - 1.2) * 9))
      : 0;
  const effectiveSharpness = Math.min(
    100,
    (adjustments.sharpness || 0) + autoDownscaleSharpness
  );

  // Áp dụng chỉnh màu (Brightness, Contrast, Saturation) & Convolution Sharpen trên pixel của slotCanvas
  if (
    adjustments.brightness !== 0 ||
    adjustments.contrast !== 0 ||
    adjustments.saturation !== 0 ||
    effectiveSharpness > 0
  ) {
    const imgData = slotCtx.getImageData(0, 0, targetW, targetH);
    const processed = applyPixelColorAndSharpen(
      imgData.data,
      targetW,
      targetH,
      {
        ...adjustments,
        sharpness: effectiveSharpness,
      }
    );
    const nextData = new ImageData(new Uint8ClampedArray(processed), targetW, targetH);
    slotCtx.putImageData(nextData, 0, 0);
  }

  // Vẽ từ slotCanvas vào trang đích kèm Clipping Mask (Chữ nhật hoặc Tròn)
  // Ở chế độ xuất 300 DPI, ghép đúng tỷ lệ 1:1 theo pixel nguyên để tránh mờ do nội suy lần 2
  const finalW = isHighQualityExport ? targetW : innerW;
  const finalH = isHighQualityExport ? targetH : innerH;

  ctx.save();
  ctx.beginPath();
  if (isCircle) {
    ctx.ellipse(
      drawX + finalW / 2,
      drawY + finalH / 2,
      finalW / 2,
      finalH / 2,
      0,
      0,
      Math.PI * 2
    );
  } else {
    ctx.rect(drawX, drawY, finalW, finalH);
  }
  ctx.clip();
  if (isHighQualityExport) {
    ctx.imageSmoothingEnabled = false;
  }
  ctx.drawImage(slotCanvas, drawX, drawY, finalW, finalH);
  ctx.restore();
}

/**
 * Kết xuất một trang bất kỳ ra Offscreen HTML5 Canvas theo chuẩn 300 DPI tuyệt đối:
 * pixel = Math.round((mm / 25.4) * 300)
 */
export async function renderPageTo300DpiCanvas(
  page: StudioPage,
  paper: PaperSize,
  assets: Record<string, PhotoAsset>,
  dpi = 300,
  options?: { cutLineMode?: CutLineMode }
): Promise<HTMLCanvasElement> {
  const mmToPx = (mm: number) => Math.round((mm / 25.4) * dpi);
  const mmToPxFloat = (mm: number) => (mm / 25.4) * dpi;

  const canvasW =
    dpi === 300 ? mmToPx300Dpi(paper.widthMm) : mmToPx(paper.widthMm);
  const canvasH =
    dpi === 300 ? mmToPx300Dpi(paper.heightMm) : mmToPx(paper.heightMm);

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Nền giấy trắng chuẩn in
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Tải trước toàn bộ ảnh gốc (originalUrl) có trên trang
  const loadedImages = new Map<string, HTMLImageElement>();
  for (const el of page.elements) {
    if (el.imageId && assets[el.imageId]) {
      const asset = assets[el.imageId];
      try {
        const img = await loadImageElement(asset.originalUrl);
        loadedImages.set(el.imageId, img);
      } catch {
        // Fallback sang thumbnail nếu cần
        try {
          const thumbImg = await loadImageElement(asset.thumbnailUrl);
          loadedImages.set(el.imageId, thumbImg);
        } catch {
          // ignore
        }
      }
    }
  }

  // 2. Vẽ từng phần tử theo đúng tọa độ mm quy đổi sang pixel
  for (const el of page.elements) {
    const xPx = mmToPxFloat(el.xMm);
    const yPx = mmToPxFloat(el.yMm);
    const wPx = mmToPxFloat(el.widthMm);
    const hPx = mmToPxFloat(el.heightMm);
    const borderPx = mmToPxFloat(el.borderWidthMm || 0);

    ctx.save();
    // Xoay quanh tâm phần tử
    const centerX = xPx + wPx / 2;
    const centerY = yPx + hPx / 2;
    ctx.translate(centerX, centerY);
    if (el.rotation) {
      ctx.rotate((el.rotation * Math.PI) / 180);
    }

    const localX = -wPx / 2;
    const localY = -hPx / 2;

    if (el.type === 'polaroid-frame') {
      // Vẽ thân khung Polaroid trắng
      ctx.fillStyle = el.backgroundColor || '#ffffff';
      ctx.fillRect(localX, localY, wPx, hPx);

      // Viền mảnh bên ngoài Polaroid để dễ cắt khi in trên giấy trắng
      if (borderPx > 0) {
        ctx.strokeStyle = el.borderColor || '#cbd5e1';
        ctx.lineWidth = Math.max(1, borderPx);
        ctx.strokeRect(localX, localY, wPx, hPx);
      }

      const padTopPx = mmToPxFloat(el.polaroidPaddingTopMm ?? 4);
      const padSidePx = mmToPxFloat(el.polaroidPaddingSideMm ?? 4);
      const padBottomPx = mmToPxFloat(el.polaroidPaddingBottomMm ?? 16);

      const innerX = localX + padSidePx;
      const innerY = localY + padTopPx;
      const innerW = Math.max(2, wPx - padSidePx * 2);
      const innerH = Math.max(2, hPx - padTopPx - padBottomPx);

      const img = el.imageId ? loadedImages.get(el.imageId) : undefined;
      if (img) {
        drawAdjustedPhotoIntoSlot(
          ctx,
          img,
          innerX,
          innerY,
          innerW,
          innerH,
          el.imageAdjustments,
          false,
          true
        );
      } else {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(innerX, innerY, innerW, innerH);
      }

      if (el.polaroidCaption) {
        ctx.fillStyle = '#334155';
        const captionFontPx = mmToPxFloat(3.2);
        ctx.font = `500 ${captionFontPx}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          el.polaroidCaption,
          0,
          localY + hPx - padBottomPx / 2
        );
      }
    } else if (el.type === 'rect-frame' || el.type === 'circle-frame') {
      const isCircle = el.type === 'circle-frame';

      // Vẽ nền khung / viền khung
      if (borderPx > 0) {
        ctx.fillStyle = el.borderColor || '#ffffff';
        ctx.beginPath();
        if (isCircle) {
          ctx.ellipse(0, 0, wPx / 2, hPx / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.rect(localX, localY, wPx, hPx);
        }
        ctx.fill();
      }

      const innerX = localX + borderPx;
      const innerY = localY + borderPx;
      const innerW = Math.max(2, wPx - borderPx * 2);
      const innerH = Math.max(2, hPx - borderPx * 2);

      const img = el.imageId ? loadedImages.get(el.imageId) : undefined;
      if (img) {
        drawAdjustedPhotoIntoSlot(
          ctx,
          img,
          innerX,
          innerY,
          innerW,
          innerH,
          el.imageAdjustments,
          isCircle,
          true
        );
      } else {
        ctx.fillStyle = el.backgroundColor || '#f1f5f9';
        ctx.beginPath();
        if (isCircle) {
          ctx.ellipse(0, 0, innerW / 2, innerH / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.rect(innerX, innerY, innerW, innerH);
        }
        ctx.fill();
      }
    } else if (el.type === 'text') {
      const fontSizePx = mmToPxFloat(el.fontSizeMm || 5);
      const weight = el.fontWeight === 'bold' ? '700' : '500';
      const family = el.fontFamily || 'Plus Jakarta Sans';
      ctx.font = `${weight} ${fontSizePx}px "${family}", sans-serif`;
      ctx.fillStyle = el.textColor || '#0f172a';
      ctx.textBaseline = 'middle';

      const align = el.textAlign || 'center';
      ctx.textAlign = align;
      let textX = 0;
      if (align === 'left') textX = localX + mmToPxFloat(1);
      if (align === 'right') textX = localX + wPx - mmToPxFloat(1);

      const lines = (el.text || '').split('\n');
      const lineHeight = fontSizePx * 1.25;
      const startTextY = -((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, textX, startTextY + idx * lineHeight);
      });
    } else if (el.type === 'line') {
      const strokeW = Math.max(1, mmToPxFloat(el.borderWidthMm || 0.8));
      ctx.strokeStyle = el.borderColor || '#334155';
      ctx.lineWidth = strokeW;
      if (el.lineStyle === 'dashed') {
        ctx.setLineDash([strokeW * 3, strokeW * 2]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.moveTo(localX, 0);
      ctx.lineTo(localX + wPx, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  // 3. Vẽ đường cắt mờ (Đơn / Đôi) nếu người dùng bật tùy chọn
  const cutLineMode = options?.cutLineMode || 'off';
  if (cutLineMode !== 'off') {
    const cutGuides = computeCutGuides(
      page.elements,
      paper.widthMm,
      paper.heightMm,
      cutLineMode
    );
    const hairlinePx = Math.max(1.2, mmToPxFloat(0.2));
    const dashLenPx = Math.max(3, mmToPxFloat(1.8));
    const gapLenPx = Math.max(2.5, mmToPxFloat(1.4));

    ctx.save();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = hairlinePx;
    ctx.setLineDash([dashLenPx, gapLenPx]);

    // Đường viền cắt mờ quanh khung (chế độ Đôi, hoặc khung tròn/khung xoay ở chế độ Đơn)
    for (const item of cutGuides.outlines) {
      const xPx = mmToPxFloat(item.xMm);
      const yPx = mmToPxFloat(item.yMm);
      const wPx = mmToPxFloat(item.widthMm);
      const hPx = mmToPxFloat(item.heightMm);

      ctx.save();
      ctx.translate(xPx + wPx / 2, yPx + hPx / 2);
      if (item.rotation) {
        ctx.rotate((item.rotation * Math.PI) / 180);
      }
      ctx.beginPath();
      if (item.shape === 'circle') {
        ctx.ellipse(0, 0, wPx / 2, hPx / 2, 0, 0, Math.PI * 2);
      } else {
        ctx.rect(-wPx / 2, -hPx / 2, wPx, hPx);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Lưới đường cắt đơn chung ở chính giữa khe hở giữa các hàng/cột (chế độ Đơn)
    if (cutGuides.lines.length > 0) {
      ctx.beginPath();
      for (const seg of cutGuides.lines) {
        ctx.moveTo(mmToPxFloat(seg.x1Mm), mmToPxFloat(seg.y1Mm));
        ctx.lineTo(mmToPxFloat(seg.x2Mm), mmToPxFloat(seg.y2Mm));
      }
      ctx.stroke();
    }

    // Dấu căn bàn cắt giấy (crop ticks) ở 4 lề trắng mép giấy
    if (cutGuides.marginTicks.length > 0) {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.5)';
      ctx.lineWidth = hairlinePx;
      ctx.beginPath();
      for (const tick of cutGuides.marginTicks) {
        ctx.moveTo(mmToPxFloat(tick.x1Mm), mmToPxFloat(tick.y1Mm));
        ctx.lineTo(mmToPxFloat(tick.x2Mm), mmToPxFloat(tick.y2Mm));
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  return canvas;
}

/**
 * Tạo đoạn JFIF APP0 (FF E0) chứa chính xác thông số DPI (units = 1: Pixels/Inch, Xdensity = Ydensity = dpi).
 */
function buildJfifDpiApp0Segment(dpi: number): Uint8Array {
  const safeDpi = Math.max(72, Math.min(65535, Math.round(dpi)));
  return new Uint8Array([
    0xff, 0xe0, // APP0 marker
    0x00, 0x10, // Length = 16 bytes
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // Version 1.01
    0x01, // Density units: 1 = dots per inch (DPI)
    (safeDpi >> 8) & 0xff, safeDpi & 0xff, // Xdensity
    (safeDpi >> 8) & 0xff, safeDpi & 0xff, // Ydensity
    0x00, 0x00, // No thumbnail
  ]);
}

/**
 * Tạo đoạn EXIF APP1 (FF E1) chuẩn TIFF Big-Endian ("MM") chứa 3 thẻ độ phân giải:
 * - 0x011A XResolution = dpi / 1
 * - 0x011B YResolution = dpi / 1
 * - 0x0128 ResolutionUnit = 2 (inches)
 * Giúp Photoshop, Lightroom, Windows Explorer, macOS Preview và máy lab in ảnh
 * đều nhận diện chính xác 300 Pixels/Inch (kích thước thật 21×29.7cm cho khổ A4).
 */
function buildExifDpiApp1Segment(dpi: number): Uint8Array {
  const safeDpi = Math.max(72, Math.min(65535, Math.round(dpi)));
  const seg = new Uint8Array(76);
  const view = new DataView(seg.buffer);

  // APP1 marker + length (74 bytes = 0x004A)
  seg[0] = 0xff;
  seg[1] = 0xe1;
  view.setUint16(2, 74, false);

  // "Exif\0\0"
  seg[4] = 0x45; // E
  seg[5] = 0x78; // x
  seg[6] = 0x69; // i
  seg[7] = 0x66; // f
  seg[8] = 0x00;
  seg[9] = 0x00;

  // TIFF Header at offset 10 ("MM" big-endian, 42, IFD0 offset = 8)
  const tiff = 10;
  seg[tiff] = 0x4d;
  seg[tiff + 1] = 0x4d;
  view.setUint16(tiff + 2, 0x002a, false);
  view.setUint32(tiff + 4, 8, false);

  // 0th IFD at tiff + 8 (3 entries)
  const ifd = tiff + 8;
  view.setUint16(ifd, 3, false);

  // Entry 0: XResolution (0x011A), RATIONAL (5), count 1, offset 50
  view.setUint16(ifd + 2, 0x011a, false);
  view.setUint16(ifd + 4, 5, false);
  view.setUint32(ifd + 6, 1, false);
  view.setUint32(ifd + 10, 50, false);

  // Entry 1: YResolution (0x011B), RATIONAL (5), count 1, offset 58
  view.setUint16(ifd + 14, 0x011b, false);
  view.setUint16(ifd + 16, 5, false);
  view.setUint32(ifd + 18, 1, false);
  view.setUint32(ifd + 22, 58, false);

  // Entry 2: ResolutionUnit (0x0128), SHORT (3), count 1, value = 2 (inches)
  view.setUint16(ifd + 26, 0x0128, false);
  view.setUint16(ifd + 28, 3, false);
  view.setUint32(ifd + 30, 1, false);
  view.setUint16(ifd + 34, 2, false);
  view.setUint16(ifd + 36, 0, false);

  // Next IFD offset = 0
  view.setUint32(ifd + 38, 0, false);

  // XResolution rational at tiff + 50 (dpi / 1)
  view.setUint32(tiff + 50, safeDpi, false);
  view.setUint32(tiff + 54, 1, false);

  // YResolution rational at tiff + 58 (dpi / 1)
  view.setUint32(tiff + 58, safeDpi, false);
  view.setUint32(tiff + 62, 1, false);

  return seg;
}

/**
 * Gắn siêu dữ liệu chuẩn DPI (cả JFIF APP0 và EXIF APP1) vào luồng byte JPEG
 * mà vẫn bảo toàn toàn bộ ICC profile (APP2) và dữ liệu nén ảnh gốc.
 */
export function injectJpegDpiMetadata(
  jpegBytes: Uint8Array,
  dpi = 300
): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }

  const keptHeaders: Uint8Array[] = [];
  let offset = 2;

  while (offset + 4 <= jpegBytes.length && jpegBytes[offset] === 0xff) {
    const marker = jpegBytes[offset + 1];
    // Dừng khi gặp dữ liệu ảnh hoặc bảng lượng tử / khung hình
    if (
      marker === 0xda || // SOS
      marker === 0xd9 || // EOI
      marker === 0xdb || // DQT
      (marker >= 0xc0 && marker <= 0xc3) // SOF0..SOF3
    ) {
      break;
    }

    const segLen = (jpegBytes[offset + 2] << 8) | jpegBytes[offset + 3];
    if (segLen < 2 || offset + 2 + segLen > jpegBytes.length) {
      break;
    }

    const segEnd = offset + 2 + segLen;
    const isExistingJfifApp0 = marker === 0xe0;
    const isExistingExifApp1 =
      marker === 0xe1 &&
      segLen >= 8 &&
      jpegBytes[offset + 4] === 0x45 && // E
      jpegBytes[offset + 5] === 0x78 && // x
      jpegBytes[offset + 6] === 0x69 && // i
      jpegBytes[offset + 7] === 0x66 && // f
      jpegBytes[offset + 8] === 0x00 &&
      jpegBytes[offset + 9] === 0x00;

    if (!isExistingJfifApp0 && !isExistingExifApp1) {
      keptHeaders.push(jpegBytes.subarray(offset, segEnd));
    }

    offset = segEnd;
  }

  const jfifSeg = buildJfifDpiApp0Segment(dpi);
  const exifSeg = buildExifDpiApp1Segment(dpi);
  const tail = jpegBytes.subarray(offset);

  let totalLength = 2 + jfifSeg.length + exifSeg.length + tail.length;
  for (const h of keptHeaders) {
    totalLength += h.length;
  }

  const output = new Uint8Array(totalLength);
  let writePos = 0;
  output[writePos++] = 0xff;
  output[writePos++] = 0xd8;

  output.set(jfifSeg, writePos);
  writePos += jfifSeg.length;

  output.set(exifSeg, writePos);
  writePos += exifSeg.length;

  for (const h of keptHeaders) {
    output.set(h, writePos);
    writePos += h.length;
  }

  output.set(tail, writePos);
  return output;
}

/**
 * Đọc lại thông số DPI từ cả JFIF APP0 và EXIF APP1 của 1 file JPEG (dùng để kiểm chứng chuẩn 300 DPI).
 */
export function readJpegDpiMetadata(jpegBytes: Uint8Array): {
  jfifUnits: number | null;
  jfifX: number | null;
  jfifY: number | null;
  exifX: number | null;
  exifY: number | null;
  exifUnit: number | null;
} {
  const result: {
    jfifUnits: number | null;
    jfifX: number | null;
    jfifY: number | null;
    exifX: number | null;
    exifY: number | null;
    exifUnit: number | null;
  } = {
    jfifUnits: null,
    jfifX: null,
    jfifY: null,
    exifX: null,
    exifY: null,
    exifUnit: null,
  };

  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return result;
  }

  let offset = 2;
  while (offset + 4 <= jpegBytes.length && jpegBytes[offset] === 0xff) {
    const marker = jpegBytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const segLen = (jpegBytes[offset + 2] << 8) | jpegBytes[offset + 3];
    if (segLen < 2 || offset + 2 + segLen > jpegBytes.length) break;

    if (
      marker === 0xe0 &&
      segLen >= 16 &&
      jpegBytes[offset + 4] === 0x4a && // J
      jpegBytes[offset + 5] === 0x46 && // F
      jpegBytes[offset + 6] === 0x49 && // I
      jpegBytes[offset + 7] === 0x46 && // F
      jpegBytes[offset + 8] === 0x00
    ) {
      result.jfifUnits = jpegBytes[offset + 11];
      result.jfifX = (jpegBytes[offset + 12] << 8) | jpegBytes[offset + 13];
      result.jfifY = (jpegBytes[offset + 14] << 8) | jpegBytes[offset + 15];
    } else if (
      marker === 0xe1 &&
      segLen >= 20 &&
      jpegBytes[offset + 4] === 0x45 && // E
      jpegBytes[offset + 5] === 0x78 && // x
      jpegBytes[offset + 6] === 0x69 && // i
      jpegBytes[offset + 7] === 0x66 && // f
      jpegBytes[offset + 8] === 0x00 &&
      jpegBytes[offset + 9] === 0x00
    ) {
      const tiffStart = offset + 10;
      const littleEndian =
        jpegBytes[tiffStart] === 0x49 && jpegBytes[tiffStart + 1] === 0x49;
      const view = new DataView(
        jpegBytes.buffer,
        jpegBytes.byteOffset + tiffStart,
        offset + 2 + segLen - tiffStart
      );
      const ifdOffset = view.getUint32(4, littleEndian);
      if (ifdOffset + 2 <= view.byteLength) {
        const entryCount = view.getUint16(ifdOffset, littleEndian);
        for (let i = 0; i < entryCount; i++) {
          const entryPos = ifdOffset + 2 + i * 12;
          if (entryPos + 12 > view.byteLength) break;
          const tag = view.getUint16(entryPos, littleEndian);
          if (tag === 0x011a || tag === 0x011b) {
            const valOffset = view.getUint32(entryPos + 8, littleEndian);
            if (valOffset + 8 <= view.byteLength) {
              const num = view.getUint32(valOffset, littleEndian);
              const den = view.getUint32(valOffset + 4, littleEndian) || 1;
              const val = Math.round(num / den);
              if (tag === 0x011a) result.exifX = val;
              else result.exifY = val;
            }
          } else if (tag === 0x0128) {
            result.exifUnit = view.getUint16(entryPos + 8, littleEndian);
          }
        }
      }
    }

    offset += 2 + segLen;
  }

  return result;
}

/**
 * Kết xuất HTML5 Canvas sang file JPG chất lượng cao (mặc định 0.96)
 * và nhúng metadata chuẩn 300 DPI (cả JFIF APP0 lẫn EXIF APP1) để Photoshop & máy in nhận đúng 300 DPI.
 */
export async function canvasTo300DpiJpegBlob(
  canvas: HTMLCanvasElement,
  dpi = 300,
  quality = 0.96
): Promise<Blob> {
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    if (canvas.toBlob) {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Không thể tạo file JPG từ Canvas.'));
        },
        'image/jpeg',
        quality
      );
    } else {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const binStr = atob(dataUrl.split(',')[1]);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      resolve(new Blob([bytes], { type: 'image/jpeg' }));
    }
  });

  const buffer = await rawBlob.arrayBuffer();
  const taggedBytes = injectJpegDpiMetadata(new Uint8Array(buffer), dpi);
  return new Blob([taggedBytes.buffer as ArrayBuffer], { type: 'image/jpeg' });
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}


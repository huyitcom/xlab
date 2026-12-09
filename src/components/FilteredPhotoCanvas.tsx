import React, { useEffect, useRef } from 'react';
import { ImageAdjustments, PhotoAsset } from '../types/studio';
import { drawAdjustedPhotoIntoSlot, loadImageElement } from '../utils/imageProcessor';

interface FilteredPhotoCanvasProps {
  asset: PhotoAsset;
  widthPx: number;
  heightPx: number;
  adjustments: ImageAdjustments;
  isCircle?: boolean;
}

export const FilteredPhotoCanvas: React.FC<FilteredPhotoCanvasProps> = ({
  asset,
  widthPx,
  heightPx,
  adjustments,
  isCircle = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const renderW = Math.max(4, Math.round(widthPx * dpr));
    const renderH = Math.max(4, Math.round(heightPx * dpr));

    canvas.width = renderW;
    canvas.height = renderH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dùng thumbnail nhẹ cho preview mượt mà, nhưng vẫn áp dụng chính xác 100% ma trận màu + convolution sharpen
    loadImageElement(asset.thumbnailUrl || asset.originalUrl)
      .then((img) => {
        if (cancelled) return;
        ctx.clearRect(0, 0, renderW, renderH);
        drawAdjustedPhotoIntoSlot(
          ctx,
          img,
          0,
          0,
          renderW,
          renderH,
          adjustments,
          isCircle
        );
      })
      .catch(() => {
        // Fallback nếu ảnh chưa tải xong
      });

    return () => {
      cancelled = true;
    };
  }, [
    asset.thumbnailUrl,
    asset.originalUrl,
    widthPx,
    heightPx,
    adjustments.brightness,
    adjustments.contrast,
    adjustments.saturation,
    adjustments.sharpness,
    adjustments.scale,
    adjustments.offsetX,
    adjustments.offsetY,
    adjustments.rotation,
    isCircle,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block pointer-events-none"
      style={{
        borderRadius: isCircle ? '9999px' : '0px',
      }}
    />
  );
};

import { useRef, useState } from 'react';
import { Crop, X } from 'lucide-react';
import {
  RATIO_SPECS,
  type CompressedPhoto,
  type CropRatioKey,
} from '../../lib/imageTools';

interface ImageCropEnhanceModalProps {
  imageSrc: string;
  onClose: () => void;
  onApply: (cropped: CompressedPhoto, ratioLabel: string) => Promise<void> | void;
}

export function ImageCropEnhanceModal({
  imageSrc,
  onClose,
  onApply,
}: ImageCropEnhanceModalProps) {
  const [cropRatio, setCropRatio] = useState<CropRatioKey>('fit');
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [cropBox, setCropBox] = useState<{
    top: number;
    right: number;
    bottom: number;
    left: number;
  }>({ top: 8, right: 8, bottom: 8, left: 8 });
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');

  const dragStateRef = useRef<{
    mode: 'pan' | 'move' | 'top' | 'right' | 'bottom' | 'left';
    startX: number;
    startY: number;
    startPan: { x: number; y: number };
    startBox: { top: number; right: number; bottom: number; left: number };
  } | null>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);

  const startStageDrag = (
    mode: 'pan' | 'move' | 'top' | 'right' | 'bottom' | 'left',
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startPan: { ...panOffset },
      startBox: { ...cropBox },
    };
  };

  const onStagePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const stage = cropStageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;

    if (drag.mode === 'pan') {
      setPanOffset({
        x: Math.max(0, Math.min(100, drag.startPan.x - dxPct)),
        y: Math.max(0, Math.min(100, drag.startPan.y - dyPct)),
      });
      return;
    }

    const minSize = 15;
    const b = drag.startBox;
    if (drag.mode === 'move') {
      const w = 100 - b.left - b.right;
      const h = 100 - b.top - b.bottom;
      const nextLeft = Math.max(0, Math.min(100 - w, b.left + dxPct));
      const nextTop = Math.max(0, Math.min(100 - h, b.top + dyPct));
      setCropBox({
        left: nextLeft,
        right: 100 - nextLeft - w,
        top: nextTop,
        bottom: 100 - nextTop - h,
      });
    } else if (drag.mode === 'top') {
      setCropBox((p) => ({ ...p, top: Math.max(0, Math.min(100 - p.bottom - minSize, b.top + dyPct)) }));
    } else if (drag.mode === 'bottom') {
      setCropBox((p) => ({ ...p, bottom: Math.max(0, Math.min(100 - p.top - minSize, b.bottom - dyPct)) }));
    } else if (drag.mode === 'left') {
      setCropBox((p) => ({ ...p, left: Math.max(0, Math.min(100 - p.right - minSize, b.left + dxPct)) }));
    } else if (drag.mode === 'right') {
      setCropBox((p) => ({ ...p, right: Math.max(0, Math.min(100 - p.left - minSize, b.right - dxPct)) }));
    }
  };

  const endStageDrag = () => {
    dragStateRef.current = null;
  };

  const renderCroppedWebP = (): Promise<CompressedPhoto> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!imageSrc.startsWith('data:') && !imageSrc.startsWith('blob:') && !imageSrc.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.onerror = () => reject(new Error('Could not load image for cropping'));
      img.onload = () => {
        const spec = RATIO_SPECS[cropRatio];
        if (spec.mode === 'free') {
          const sx = Math.round((cropBox.left / 100) * img.width);
          const sy = Math.round((cropBox.top / 100) * img.height);
          const sw = Math.max(20, Math.round(((100 - cropBox.left - cropBox.right) / 100) * img.width));
          const sh = Math.max(20, Math.round(((100 - cropBox.top - cropBox.bottom) / 100) * img.height));
          const maxW = 960;
          const outScale = sw > maxW ? maxW / sw : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(sw * outScale);
          canvas.height = Math.round(sh * outScale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas unavailable'));
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('Failed to crop image'));
              resolve({ blob, previewUrl: URL.createObjectURL(blob) });
            },
            'image/webp',
            0.84
          );
          return;
        }

        const outW = spec.w;
        const outH = spec.h;
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.fillStyle = '#F4F4F0';
        ctx.fillRect(0, 0, outW, outH);

        const drawScale =
          spec.mode === 'cover'
            ? Math.max(outW / img.width, outH / img.height)
            : Math.min(outW / img.width, outH / img.height);
        const drawW = img.width * drawScale;
        const drawH = img.height * drawScale;
        const dx = (outW - drawW) * (panOffset.x / 100);
        const dy = (outH - drawH) * (panOffset.y / 100);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, dx, dy, drawW, drawH);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error('Failed to render image'));
            resolve({ blob, previewUrl: URL.createObjectURL(blob) });
          },
          'image/webp',
          0.82
        );
      };
      img.src = imageSrc;
    });
  };

  const handleConfirm = async () => {
    setError('');
    setApplying(true);
    try {
      const cropped = await renderCroppedWebP();
      await onApply(cropped, RATIO_SPECS[cropRatio].label);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Crop failed');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose ratio and crop image"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-[#BECABC] bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1B1C1A]">Choose Ratio &amp; Crop Image</h2>
            <p className="text-xs text-[#3F493F]">Select a frame ratio or Real Crop, then tap Crop</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crop dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#BECABC] text-[#1B1C1A] hover:bg-[#F4F4F0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}

        <div className="flex justify-center rounded-xl bg-[#F4F4F0] p-3">
          {cropRatio === 'free' ? (
            <div
              ref={cropStageRef}
              onPointerMove={onStagePointerMove}
              onPointerUp={endStageDrag}
              onPointerCancel={endStageDrag}
              className="relative max-h-[260px] w-full touch-none select-none overflow-hidden rounded-xl border border-[#BECABC] bg-black/90"
            >
              <img
                src={imageSrc}
                alt="Real crop stage"
                draggable={false}
                className="mx-auto block max-h-[260px] w-full object-contain"
              />
              <div
                onPointerDown={(e) => startStageDrag('move', e)}
                style={{
                  top: `${cropBox.top}%`,
                  right: `${cropBox.right}%`,
                  bottom: `${cropBox.bottom}%`,
                  left: `${cropBox.left}%`,
                }}
                className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              >
                <button
                  type="button"
                  aria-label="Adjust top crop edge"
                  onPointerDown={(e) => startStageDrag('top', e)}
                  className="absolute -top-2 left-1/2 h-4 w-10 -translate-x-1/2 cursor-ns-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                />
                <button
                  type="button"
                  aria-label="Adjust bottom crop edge"
                  onPointerDown={(e) => startStageDrag('bottom', e)}
                  className="absolute -bottom-2 left-1/2 h-4 w-10 -translate-x-1/2 cursor-ns-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                />
                <button
                  type="button"
                  aria-label="Adjust left crop edge"
                  onPointerDown={(e) => startStageDrag('left', e)}
                  className="absolute -left-2 top-1/2 h-10 w-4 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                />
                <button
                  type="button"
                  aria-label="Adjust right crop edge"
                  onPointerDown={(e) => startStageDrag('right', e)}
                  className="absolute -right-2 top-1/2 h-10 w-4 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                />
              </div>
            </div>
          ) : (
            <div
              ref={cropStageRef}
              onPointerDown={(e) => startStageDrag('pan', e)}
              onPointerMove={onStagePointerMove}
              onPointerUp={endStageDrag}
              onPointerCancel={endStageDrag}
              className={`relative max-h-[250px] w-full touch-none select-none overflow-hidden rounded-xl border-2 border-[#167A3E] bg-white ${
                RATIO_SPECS[cropRatio].mode === 'cover' ? 'cursor-grab active:cursor-grabbing' : ''
              } ${RATIO_SPECS[cropRatio].aspectClass}`}
            >
              <img
                src={imageSrc}
                alt="Crop preview"
                draggable={false}
                style={{ objectPosition: `${panOffset.x}% ${panOffset.y}%` }}
                className={`h-full w-full ${
                  RATIO_SPECS[cropRatio].mode === 'cover' ? 'object-cover' : 'object-contain'
                }`}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(['fit', '16:10', '16:9', '4:3', '1:1', 'free'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setCropRatio(key)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                cropRatio === key
                  ? 'border-[#167A3E] bg-[#167A3E] text-white'
                  : 'border-[#BECABC] bg-white text-[#1B1C1A] hover:bg-[#F4F4F0]'
              }`}
            >
              {RATIO_SPECS[key].label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] flex-1 rounded-xl border border-[#BECABC] bg-white text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={handleConfirm}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#167A3E] text-xs font-semibold text-white hover:bg-[#005F2C] disabled:opacity-50"
          >
            <Crop className="h-4 w-4" aria-hidden="true" />
            {applying ? 'Cropping...' : 'Crop'}
          </button>
        </div>
      </div>
    </div>
  );
}

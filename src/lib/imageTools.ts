import { supabase } from './supabase';

export interface CompressedPhoto {
  blob: Blob;
  previewUrl: string;
}

export type CropRatioKey = 'fit' | '16:10' | '16:9' | '4:3' | '1:1' | 'free';

export const RATIO_SPECS: Record<
  CropRatioKey,
  { label: string; w: number; h: number; aspectClass: string; mode: 'cover' | 'contain' | 'free' }
> = {
  fit: { label: 'Fit Full (No Cut)', w: 800, h: 500, aspectClass: 'aspect-[16/10]', mode: 'contain' },
  '16:10': { label: '16:10 (Slide)', w: 800, h: 500, aspectClass: 'aspect-[16/10]', mode: 'cover' },
  '16:9': { label: '16:9 (Wide)', w: 800, h: 450, aspectClass: 'aspect-video', mode: 'cover' },
  '4:3': { label: '4:3 (Photo)', w: 800, h: 600, aspectClass: 'aspect-[4/3]', mode: 'cover' },
  '1:1': { label: '1:1 (Square)', w: 640, h: 640, aspectClass: 'aspect-square', mode: 'cover' },
  free: { label: 'Real Crop (4-Side)', w: 960, h: 600, aspectClass: 'aspect-[16/10]', mode: 'free' },
};

export function compressImageToWebP(file: File): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not available'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = 'contrast(1.08) saturate(1.12) brightness(1.03)';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none';
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress image'));
              return;
            }
            resolve({ blob, previewUrl: URL.createObjectURL(blob) });
          },
          'image/webp',
          0.78
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Failed to convert image'));
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });
}

export function cropSourceByBox(
  srcUrl: string,
  box: { top: number; left: number; bottom: number; right: number }
): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!srcUrl.startsWith('data:') && !srcUrl.startsWith('blob:') && !srcUrl.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onerror = () => reject(new Error('Could not load image'));
    img.onload = () => {
      const sx = Math.round((Math.max(0, box.left) / 100) * img.width);
      const sy = Math.round((Math.max(0, box.top) / 100) * img.height);
      const sw = Math.max(20, Math.round(((100 - box.left - box.right) / 100) * img.width));
      const sh = Math.max(20, Math.round(((100 - box.top - box.bottom) / 100) * img.height));
      const maxW = 960;
      const scale = sw > maxW ? maxW / sw : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas not available'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.filter = 'contrast(1.08) saturate(1.12) brightness(1.03)';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none';
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to crop image'));
            return;
          }
          resolve({ blob, previewUrl: URL.createObjectURL(blob) });
        },
        'image/webp',
        0.84
      );
    };
    img.src = srcUrl;
  });
}

export async function enhancePhotoWithCloudOrLocal(
  srcUrl: string
): Promise<{ photo: CompressedPhoto; usedCloud: boolean }> {
  let workingPhoto = await cropSourceByBox(srcUrl, { top: 0, left: 0, bottom: 0, right: 0 });
  let usedCloud = false;

  try {
    const dataUrl = await blobToDataUrl(workingPhoto.blob);
    const { data: cropData } = await supabase.functions.invoke('enhance-image', {
      body: { action: 'smart_crop', imageBase64: dataUrl, mimeType: 'image/webp' },
    });
    if (cropData?.cropped && cropData.box) {
      const smartCropped = await cropSourceByBox(srcUrl, cropData.box);
      URL.revokeObjectURL(workingPhoto.previewUrl);
      workingPhoto = smartCropped;
      usedCloud = true;
    }

    const croppedDataUrl = await blobToDataUrl(workingPhoto.blob);
    const { data: fnData } = await supabase.functions.invoke('enhance-image', {
      body: { action: 'enhance', imageBase64: croppedDataUrl, mimeType: 'image/webp' },
    });
    if (fnData?.enhanced && typeof fnData.imageBase64 === 'string') {
      const resp = await fetch(fnData.imageBase64);
      const cloudBlob = await resp.blob();
      URL.revokeObjectURL(workingPhoto.previewUrl);
      workingPhoto = { blob: cloudBlob, previewUrl: URL.createObjectURL(cloudBlob) };
      usedCloud = true;
    }
  } catch {
    // Keep instant on-device enhanced WebP cleanly
  }

  return { photo: workingPhoto, usedCloud };
}

export async function uploadImageToSupabase(
  photo: CompressedPhoto,
  folder: 'slides' | 'services',
  index = 0
): Promise<string> {
  const filePath = `${folder}/${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error: uploadErr } = await supabase.storage
    .from('fpo-images')
    .upload(filePath, photo.blob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (!uploadErr) {
    const { data: pub } = supabase.storage.from('fpo-images').getPublicUrl(filePath);
    if (pub?.publicUrl) return pub.publicUrl;
  }

  return blobToDataUrl(photo.blob);
}

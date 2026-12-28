import { useEffect, useRef, useState } from 'react';
import { Check, Crop, ImagePlus, Mic, MicOff, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../lib/i18n';
import { clearSlidesCache, setInstantHomeSlides } from '../../lib/dataApi';
import type { HomeSlide } from '../../types/database';

interface CompressedPhoto {
  blob: Blob;
  previewUrl: string;
}

function compressImageToWebP(file: File): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxW = 720;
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
        // Instant on-device auto-enhance on the spot (crisp daylight contrast, vibrancy & clarity)
        ctx.filter = 'contrast(1.08) saturate(1.12) brightness(1.03)';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none';
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to compress image'));
              return;
            }
            const previewUrl = URL.createObjectURL(blob);
            resolve({ blob, previewUrl });
          },
          'image/webp',
          0.72
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Failed to convert image'));
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });
}

export function AdminSlidesPage() {
  const { adminPhone, profile } = useAuth();
  const { bi } = useLanguage();
  const [slides, setSlides] = useState<HomeSlide[]>([]);
  const [loadingSlides, setLoadingSlides] = useState(true);
  const [pendingImages, setPendingImages] = useState<CompressedPhoto[]>([]);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [cropTarget, setCropTarget] = useState<
    | { type: 'pending'; index: number; src: string }
    | { type: 'slide'; slide: HomeSlide }
    | null
  >(null);
  const [cropRatio, setCropRatio] = useState<'fit' | '16:10' | '16:9' | '4:3' | '1:1' | 'free'>('fit');
  // Move image inside ratio frame (panX / panY in %)
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  // 4-side real crop box in % inset from each edge (top, right, bottom, left)
  const [cropBox, setCropBox] = useState<{ top: number; right: number; bottom: number; left: number }>({
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  });
  const dragStateRef = useRef<{
    mode: 'pan' | 'move' | 'top' | 'right' | 'bottom' | 'left';
    startX: number;
    startY: number;
    startPan: { x: number; y: number };
    startBox: { top: number; right: number; bottom: number; left: number };
  } | null>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const [enhancingSlideId, setEnhancingSlideId] = useState<string | null>(null);
  const [batchEnhancing, setBatchEnhancing] = useState(false);
  const [speechLang, setSpeechLang] = useState<'te-IN' | 'en-IN'>('te-IN');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const toggleSpeechToText = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Speech-to-text is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    setError('');
    const recognition = new SpeechRec();
    recognition.lang = speechLang;
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const transcript = event.results[i]?.[0]?.transcript;
        if (transcript) chunks.push(transcript.trim());
      }
      const spoken = chunks.join(' ').trim();
      if (spoken) {
        setCaption((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
      }
    };

    recognition.onerror = () => {
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const effectivePhone = adminPhone || profile?.phone || '';

  const load = async () => {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('admin_get_slides', {
      p_admin_phone: effectivePhone,
    });
    if (!rpcErr && Array.isArray(rpcData)) {
      const rows = rpcData as HomeSlide[];
      setSlides(rows);
      setInstantHomeSlides(rows.filter((s) => s.is_active));
      setLoadingSlides(false);
      return;
    }

    const { data, error: err } = await supabase
      .from('home_slides')
      .select('*')
      .order('sort_order', { ascending: true })
      .range(0, 999);
    if (err) {
      setError(err.message);
    } else {
      const rows = (data as HomeSlide[]) || [];
      setSlides(rows);
      setInstantHomeSlides(rows.filter((s) => s.is_active));
    }
    setLoadingSlides(false);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel('admin-live-slides')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'home_slides' }, () => {
        void load();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const cropSourceByBox = (
    srcUrl: string,
    box: { top: number; left: number; bottom: number; right: number }
  ): Promise<CompressedPhoto> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!srcUrl.startsWith('data:') && !srcUrl.startsWith('blob:') && !srcUrl.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.onerror = () => reject(new Error('Could not load image for smart crop'));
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
  };

  const enhancePhotoWithCloudOrLocal = async (srcUrl: string): Promise<{ photo: CompressedPhoto; usedCloud: boolean }> => {
    // 1. Instant on-device enhancement onto canvas (also prepares clean WebP for Cloud AI)
    let workingPhoto = await cropSourceByBox(srcUrl, { top: 0, left: 0, bottom: 0, right: 0 });
    let usedCloud = false;

    // 2. Try Cloud AI Face & Subject 4-Side Smart Crop + Cloud AI Enhance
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
      // Seamlessly keep instant on-device enhanced WebP if Edge Function or Cloud AI key is unavailable
    }

    return { photo: workingPhoto, usedCloud };
  };

  const handleSmartCropAllExisting = async () => {
    if (slides.length === 0) return;
    setError('');
    setStatusMsg('');
    setBatchEnhancing(true);
    let processed = 0;
    try {
      for (const slide of slides) {
        await handleEnhanceExistingSlide(slide);
        processed += 1;
      }
      setStatusMsg(`AI Smart-Crop & Enhance completed for all ${processed} existing images!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch smart crop failed');
    } finally {
      setBatchEnhancing(false);
    }
  };

  const handleEnhanceExistingSlide = async (slide: HomeSlide) => {
    setError('');
    setStatusMsg('');
    setEnhancingSlideId(slide.id);
    try {
      const { photo, usedCloud } = await enhancePhotoWithCloudOrLocal(slide.image_url);
      const uploadedUrl = await uploadToSupabaseStorage(photo, 0);
      URL.revokeObjectURL(photo.previewUrl);

      const { error: err } = await supabase.rpc('admin_update_slide', {
        p_admin_phone: effectivePhone,
        p_slide_id: slide.id,
        p_caption_en: slide.caption_en || '',
        p_caption_te: slide.caption_te || '',
        p_image_url: uploadedUrl,
      });

      if (err) {
        const { error: addErr } = await supabase.rpc('admin_add_slide', {
          p_admin_phone: effectivePhone,
          p_image_url: uploadedUrl,
          p_caption_en: slide.caption_en || '',
          p_caption_te: slide.caption_te || '',
        });
        if (addErr) throw new Error(addErr.message);
        await supabase.rpc('admin_delete_slide', {
          p_admin_phone: effectivePhone,
          p_slide_id: slide.id,
        });
      }

      const updated = slides.map((s) => (s.id === slide.id ? { ...s, image_url: uploadedUrl } : s));
      setSlides(updated);
      setInstantHomeSlides(updated.filter((s) => s.is_active));
      clearSlidesCache();
      setStatusMsg(
        usedCloud
          ? 'Photo upgraded with Cloud AI & live on Homepage!'
          : 'Photo auto-enhanced & live on Homepage!'
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enhance image');
    } finally {
      setEnhancingSlideId(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError('');
    try {
      const compressed = await Promise.all(files.map((file) => compressImageToWebP(file)));
      setPendingImages((prev) => [...prev, ...compressed]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process images');
    }
  };

  const uploadToSupabaseStorage = async (photo: CompressedPhoto, index: number): Promise<string> => {
    const filePath = `slides/${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.webp`;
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

    // If 'fpo-images' storage bucket isn't created yet, store compact WebP directly in Supabase home_slides DB
    // so every device immediately receives it via Supabase DB.
    return blobToDataUrl(photo.blob);
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingImages.length === 0) {
      setError('Please select one or more photos.');
      return;
    }
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      // Upload in batches of 5 (with optional Cloud AI enhancement + instant on-device enhancement)
      const uploadedUrls: string[] = [];
      for (let i = 0; i < pendingImages.length; i += 5) {
        const batch = pendingImages.slice(i, i + 5);
        const urls = await Promise.all(
          batch.map(async (photo, idx) => {
            const { photo: finalPhoto } = await enhancePhotoWithCloudOrLocal(photo.previewUrl);
            const url = await uploadToSupabaseStorage(finalPhoto, i + idx);
            URL.revokeObjectURL(finalPhoto.previewUrl);
            return url;
          })
        );
        uploadedUrls.push(...urls);
      }

      for (let i = 0; i < uploadedUrls.length; i += 10) {
        const urlBatch = uploadedUrls.slice(i, i + 10);
        const results = await Promise.all(
          urlBatch.map((imgUrl) =>
            supabase.rpc('admin_add_slide', {
              p_admin_phone: effectivePhone,
              p_image_url: imgUrl,
              p_caption_en: caption.trim(),
              p_caption_te: caption.trim(),
            })
          )
        );
        const firstErr = results.find((r) => r.error)?.error;
        if (firstErr) throw new Error(firstErr.message);
      }

      pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      const uploadedCount = pendingImages.length;
      clearSlidesCache();
      setPendingImages([]);
      setCaption('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg(
        uploadedCount === 1
          ? '1 photo uploaded to Supabase & live on Homepage!'
          : `${uploadedCount} photos uploaded to Supabase & live on Homepage!`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add slides');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slideId: string) => {
    setError('');
    const target = slides.find((s) => s.id === slideId);
    const { error: err } = await supabase.rpc('admin_delete_slide', {
      p_admin_phone: effectivePhone,
      p_slide_id: slideId,
    });
    if (err) {
      setError(err.message);
      return;
    }
    const remaining = slides.filter((s) => s.id !== slideId);
    setSlides(remaining);
    setInstantHomeSlides(remaining.filter((s) => s.is_active));
    clearSlidesCache();
    if (target?.image_url?.includes('/fpo-images/')) {
      const objectPath = target.image_url.split('/fpo-images/')[1];
      if (objectPath) {
        await supabase.storage.from('fpo-images').remove([objectPath]);
      }
    }
    await load();
  };

  const startEdit = (s: HomeSlide) => {
    setEditingSlideId(s.id);
    setEditCaption(bi(s.caption_en, s.caption_te) || s.caption_en || s.caption_te || '');
    setError('');
    setStatusMsg('');
  };

  const openCropModal = (
    target: { type: 'pending'; index: number; src: string } | { type: 'slide'; slide: HomeSlide }
  ) => {
    setCropRatio('fit');
    setPanOffset({ x: 50, y: 50 });
    setCropBox({ top: 8, right: 8, bottom: 8, left: 8 });
    setCropTarget(target);
    setError('');
  };

  const RATIO_SPECS: Record<
    'fit' | '16:10' | '16:9' | '4:3' | '1:1' | 'free',
    { label: string; w: number; h: number; aspectClass: string; mode: 'cover' | 'contain' | 'free' }
  > = {
    fit: { label: 'Fit Full (No Cut)', w: 800, h: 500, aspectClass: 'aspect-[16/10]', mode: 'contain' },
    '16:10': { label: '16:10 (Slide)', w: 800, h: 500, aspectClass: 'aspect-[16/10]', mode: 'cover' },
    '16:9': { label: '16:9 (Wide)', w: 800, h: 450, aspectClass: 'aspect-video', mode: 'cover' },
    '4:3': { label: '4:3 (Photo)', w: 800, h: 600, aspectClass: 'aspect-[4/3]', mode: 'cover' },
    '1:1': { label: '1:1 (Square)', w: 640, h: 640, aspectClass: 'aspect-square', mode: 'cover' },
    free: { label: 'Real Crop (4-Side)', w: 960, h: 600, aspectClass: 'aspect-[16/10]', mode: 'free' },
  };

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
      setCropBox((prev) => ({ ...prev, top: Math.max(0, Math.min(100 - prev.bottom - minSize, b.top + dyPct)) }));
    } else if (drag.mode === 'bottom') {
      setCropBox((prev) => ({ ...prev, bottom: Math.max(0, Math.min(100 - prev.top - minSize, b.bottom - dyPct)) }));
    } else if (drag.mode === 'left') {
      setCropBox((prev) => ({ ...prev, left: Math.max(0, Math.min(100 - prev.right - minSize, b.left + dxPct)) }));
    } else if (drag.mode === 'right') {
      setCropBox((prev) => ({ ...prev, right: Math.max(0, Math.min(100 - prev.left - minSize, b.right - dxPct)) }));
    }
  };

  const endStageDrag = () => {
    dragStateRef.current = null;
  };

  const renderCroppedWebP = (src: string): Promise<CompressedPhoto> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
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
          if (!ctx) {
            reject(new Error('Canvas not available'));
            return;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to render cropped image'));
                return;
              }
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
        if (!ctx) {
          reject(new Error('Canvas not available'));
          return;
        }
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
            if (!blob) {
              reject(new Error('Failed to render cropped image'));
              return;
            }
            resolve({ blob, previewUrl: URL.createObjectURL(blob) });
          },
          'image/webp',
          0.82
        );
      };
      img.src = src;
    });
  };

  const handleApplyCrop = async () => {
    if (!cropTarget) return;
    setApplyingCrop(true);
    setError('');
    try {
      const sourceUrl = cropTarget.type === 'pending' ? cropTarget.src : cropTarget.slide.image_url;
      const cropped = await renderCroppedWebP(sourceUrl);

      if (cropTarget.type === 'pending') {
        setPendingImages((prev) =>
          prev.map((item, idx) => {
            if (idx !== cropTarget.index) return item;
            URL.revokeObjectURL(item.previewUrl);
            return cropped;
          })
        );
        setStatusMsg(`Photo cropped to ${RATIO_SPECS[cropRatio].label}!`);
        setCropTarget(null);
      } else {
        const oldSlide = cropTarget.slide;
        const uploadedUrl = await uploadToSupabaseStorage(cropped, 0);
        URL.revokeObjectURL(cropped.previewUrl);

        const { error: err } = await supabase.rpc('admin_update_slide', {
          p_admin_phone: effectivePhone,
          p_slide_id: oldSlide.id,
          p_caption_en: oldSlide.caption_en || '',
          p_caption_te: oldSlide.caption_te || '',
          p_image_url: uploadedUrl,
        });

        if (err) {
          // Fallback if 5-arg admin_update_slide hasn't been run yet: insert new cropped slide & delete old
          const { error: addErr } = await supabase.rpc('admin_add_slide', {
            p_admin_phone: effectivePhone,
            p_image_url: uploadedUrl,
            p_caption_en: oldSlide.caption_en || '',
            p_caption_te: oldSlide.caption_te || '',
          });
          if (addErr) throw new Error(addErr.message);
          await supabase.rpc('admin_delete_slide', {
            p_admin_phone: effectivePhone,
            p_slide_id: oldSlide.id,
          });
        }

        const updatedList = slides.map((s) =>
          s.id === oldSlide.id ? { ...s, image_url: uploadedUrl } : s
        );
        setSlides(updatedList);
        setInstantHomeSlides(updatedList.filter((s) => s.is_active));
        clearSlidesCache();
        setCropTarget(null);
        setStatusMsg(`Image cropped (${RATIO_SPECS[cropRatio].label}) and updated!`);
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to crop image');
    } finally {
      setApplyingCrop(false);
    }
  };

  const saveEdit = async (slideId: string) => {
    setError('');
    setStatusMsg('');
    setSavingEdit(true);
    try {
      const { error: err } = await supabase.rpc('admin_update_slide', {
        p_admin_phone: effectivePhone,
        p_slide_id: slideId,
        p_caption_en: editCaption.trim(),
        p_caption_te: editCaption.trim(),
      });
      if (err) {
        throw new Error(
          err.message.includes('admin_update_slide')
            ? 'Please run supabase/migration_v5_edit_slide.sql in Supabase SQL Editor first.'
            : err.message
        );
      }
      clearSlidesCache();
      setEditingSlideId(null);
      setStatusMsg('Caption updated and live on Homepage!');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update caption');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">Homepage Slideshow Photos</h1>
          <p className="text-sm text-stone-600">
            Upload photos from your device. Changes appear immediately in the Homepage slideshow.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {slides.length > 0 && (
            <button
              type="button"
              disabled={batchEnhancing}
              onClick={handleSmartCropAllExisting}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#B7D7BF] bg-[#E9F4E6] px-3.5 py-1.5 text-xs font-semibold text-[#005F2C] transition-colors hover:bg-[#D2EAD7] disabled:opacity-50"
            >
              <Sparkles className={`h-3.5 w-3.5 ${batchEnhancing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{batchEnhancing ? 'AI Cropping...' : 'AI Smart-Crop All'}</span>
            </button>
          )}
          <span className="inline-flex items-center gap-2 rounded-full border border-[#BECABC]/70 bg-white px-4 py-1.5 text-xs font-semibold text-[#1B1C1A] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#167A3E]" aria-hidden="true" />
            <span className="tabular-nums">
              {slides.length} {slides.length === 1 ? 'Image' : 'Images'}
            </span>
          </span>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {statusMsg && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          {statusMsg}
        </p>
      )}

      <form onSubmit={handleAddSlide} className="grid gap-5 rounded-2xl border border-[#BECABC]/70 bg-white p-4 shadow-sm sm:p-6">
        <div>
          <span className="mb-2 block text-sm font-semibold text-[#1B1C1A]">
            Upload Photos (multiple selection supported, auto-compressed)
          </span>
          <label
            htmlFor="slide-photo-input"
            className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#BECABC] bg-[#FAF9F5] px-4 py-6 text-center transition-colors hover:border-[#167A3E] hover:bg-[#E9F4E6]/40"
          >
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E9F4E6] text-[#167A3E]">
              <ImagePlus className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-[#1B1C1A]">
              Tap to choose photos
            </span>
            <span className="text-xs text-[#3F493F]">
              Full image fit • Instant + Cloud AI auto-enhance on upload
            </span>
          </label>
          <input
            id="slide-photo-input"
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="sr-only"
          />
          {pendingImages.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="tabular-nums text-xs font-semibold text-[#005F2C]">
                {pendingImages.length} {pendingImages.length === 1 ? 'photo' : 'photos'} ready to upload
              </p>
              <div className="flex flex-wrap gap-2.5">
                {pendingImages.map((photo, idx) => (
                  <div key={photo.previewUrl} className="relative h-16 w-24 overflow-hidden rounded-xl border border-[#BECABC]">
                    <img src={photo.previewUrl} alt={`Selected ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => openCropModal({ type: 'pending', index: idx, src: photo.previewUrl })}
                      aria-label={`Crop photo ${idx + 1}`}
                      title="Crop & fit to 16:10 frame"
                      className="absolute bottom-1 left-1 flex h-6 items-center gap-0.5 rounded-md bg-black/75 px-1.5 text-[10px] font-semibold text-white hover:bg-[#167A3E]"
                    >
                      <Crop className="h-3 w-3" aria-hidden="true" />
                      Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(photo.previewUrl);
                        setPendingImages((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      aria-label={`Remove selected photo ${idx + 1}`}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-xs font-bold text-white hover:bg-red-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="slide-caption-input" className="mb-2 block text-sm font-semibold text-[#1B1C1A]">
            Caption (text below image)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="slide-caption-input"
              type="text"
              placeholder={
                listening
                  ? speechLang === 'te-IN'
                    ? 'మాట్లాడండి (తెలుగు)...'
                    : 'Listening (English)...'
                  : 'Enter text to display below the image'
              }
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="min-h-[44px] w-full flex-1 rounded-xl border border-[#BECABC] bg-white px-3.5 text-sm text-[#1B1C1A] focus:border-[#167A3E] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <select
                aria-label="Speech language"
                value={speechLang}
                onChange={(e) => setSpeechLang(e.target.value as 'te-IN' | 'en-IN')}
                className="min-h-[44px] flex-1 rounded-xl border border-[#BECABC] bg-white px-3 text-xs font-semibold text-[#1B1C1A] sm:flex-initial"
              >
                <option value="te-IN">తెలుగు (TE)</option>
                <option value="en-IN">English (EN)</option>
              </select>
              <button
                type="button"
                onClick={toggleSpeechToText}
                aria-label={listening ? 'Stop speech to text' : 'Start speech to text'}
                title={listening ? 'Stop recording' : 'Speak caption'}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                  listening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-[#BECABC] bg-white text-[#1B1C1A] hover:bg-[#F4F4F0]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />}
                <span>{listening ? 'Stop' : 'Mic'}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#167A3E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#005F2C] disabled:opacity-50 sm:w-fit"
        >
          <ImagePlus className="h-5 w-5" aria-hidden="true" />
          {saving ? 'Saving...' : 'Add Photo to Slideshow'}
        </button>
      </form>

      {loadingSlides ? (
        <div className="py-8 text-center text-sm font-medium text-[#3F493F]">
          Loading slides from Supabase...
        </div>
      ) : (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {slides.map((s) => {
          const isEditing = editingSlideId === s.id;
          return (
            <div key={s.id} className="overflow-hidden rounded-2xl border border-[#BECABC]/70 bg-white shadow-sm">
              <div className="aspect-[16/10] bg-[#F4F4F0]">
                <img src={s.image_url} alt={s.caption_en || 'Slide'} className="h-full w-full object-contain" />
              </div>

              {isEditing ? (
                <div className="space-y-2 p-3">
                  <input
                    type="text"
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    placeholder="Enter caption text"
                    aria-label="Edit slide caption"
                    className="min-h-[38px] w-full rounded-lg border border-[#BECABC] px-2.5 text-xs text-[#1B1C1A] focus:border-[#167A3E] focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => saveEdit(s.id)}
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#167A3E] px-2.5 text-xs font-semibold text-white hover:bg-[#005F2C] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {savingEdit ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSlideId(null)}
                      aria-label="Cancel edit"
                      className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#BECABC] px-2.5 text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 p-3">
                  <p className="truncate text-xs font-semibold text-[#1B1C1A] sm:text-sm">
                    {bi(s.caption_en, s.caption_te) || 'FPO Slide'}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={enhancingSlideId === s.id}
                      onClick={() => handleEnhanceExistingSlide(s)}
                      aria-label="Enhance image"
                      title="AI Enhance image"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#B7D7BF] bg-[#E9F4E6] text-[#005F2C] hover:bg-[#D2EAD7] disabled:opacity-50"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${enhancingSlideId === s.id ? 'animate-spin' : ''}`} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openCropModal({ type: 'slide', slide: s })}
                      aria-label="Crop and fit image"
                      title="Crop & fit ratio"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#BECABC] text-[#1B1C1A] hover:bg-[#F4F4F0]"
                    >
                      <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      aria-label="Edit caption"
                      title="Edit caption"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#BECABC] text-[#1B1C1A] hover:bg-[#F4F4F0]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      aria-label="Delete slide"
                      title="Delete slide"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {/* Ratio Crop & Frame Fit Modal */}
      {cropTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose aspect ratio and crop image"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-[#BECABC] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1B1C1A]">
                  Choose Ratio &amp; Crop Image
                </h2>
                <p className="text-xs text-[#3F493F]">
                  Select a frame ratio below, then tap Crop to save
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCropTarget(null)}
                aria-label="Close crop dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#BECABC] text-[#1B1C1A] hover:bg-[#F4F4F0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex justify-center rounded-xl bg-[#F4F4F0] p-3">
              {cropRatio === 'free' ? (
                <div
                  ref={cropStageRef}
                  onPointerMove={onStagePointerMove}
                  onPointerUp={endStageDrag}
                  onPointerCancel={endStageDrag}
                  className="relative w-full max-h-[280px] touch-none select-none overflow-hidden rounded-xl border border-[#BECABC] bg-black/90"
                >
                  <img
                    src={cropTarget.type === 'pending' ? cropTarget.src : cropTarget.slide.image_url}
                    alt="Real crop stage"
                    draggable={false}
                    className="mx-auto block max-h-[280px] w-full object-contain"
                  />
                  {/* Interactive 4-Side Crop Frame */}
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
                    {/* Top edge handle */}
                    <button
                      type="button"
                      aria-label="Adjust top crop edge"
                      onPointerDown={(e) => startStageDrag('top', e)}
                      className="absolute -top-2 left-1/2 h-4 w-10 -translate-x-1/2 cursor-ns-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                    />
                    {/* Bottom edge handle */}
                    <button
                      type="button"
                      aria-label="Adjust bottom crop edge"
                      onPointerDown={(e) => startStageDrag('bottom', e)}
                      className="absolute -bottom-2 left-1/2 h-4 w-10 -translate-x-1/2 cursor-ns-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                    />
                    {/* Left edge handle */}
                    <button
                      type="button"
                      aria-label="Adjust left crop edge"
                      onPointerDown={(e) => startStageDrag('left', e)}
                      className="absolute -left-2 top-1/2 h-10 w-4 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#167A3E] ring-2 ring-white"
                    />
                    {/* Right edge handle */}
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
                  className={`relative w-full max-h-[260px] touch-none select-none overflow-hidden rounded-xl border-2 border-[#167A3E] bg-white ${
                    RATIO_SPECS[cropRatio].mode === 'cover' ? 'cursor-grab active:cursor-grabbing' : ''
                  } ${RATIO_SPECS[cropRatio].aspectClass}`}
                >
                  <img
                    src={cropTarget.type === 'pending' ? cropTarget.src : cropTarget.slide.image_url}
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

            <p className="text-center text-[11px] font-medium text-[#3F493F]">
              {cropRatio === 'free'
                ? 'Drag any of the 4 green edge handles to crop, or drag the box to move'
                : RATIO_SPECS[cropRatio].mode === 'cover'
                ? 'Drag image inside frame to adjust position'
                : 'Full image fits inside the frame without cropping'}
            </p>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#3F493F]">
                Select Frame Ratio or Real Crop:
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(['fit', '16:10', '16:9', '4:3', '1:1', 'free'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCropRatio(key)}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      cropRatio === key
                        ? 'border-[#167A3E] bg-[#167A3E] text-white'
                        : 'border-[#BECABC] bg-white text-[#1B1C1A] hover:bg-[#F4F4F0]'
                    }`}
                  >
                    {RATIO_SPECS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCropTarget(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#BECABC] bg-white text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={applyingCrop}
                onClick={handleApplyCrop}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#167A3E] text-xs font-semibold text-white hover:bg-[#005F2C] disabled:opacity-50"
              >
                <Crop className="h-4 w-4" aria-hidden="true" />
                {applyingCrop ? 'Cropping...' : 'Crop'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Mic, MicOff, Pencil, Trash2, X } from 'lucide-react';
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
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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
      // Upload in batches of 5 so 100+ photos upload reliably without browser/network timeouts
      const uploadedUrls: string[] = [];
      for (let i = 0; i < pendingImages.length; i += 5) {
        const batch = pendingImages.slice(i, i + 5);
        const urls = await Promise.all(
          batch.map((photo, idx) => uploadToSupabaseStorage(photo, i + idx))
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
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">Homepage Slideshow Photos</h1>
        <p className="text-sm text-stone-600">
          Upload photos from your device. Changes appear immediately in the Homepage slideshow.
        </p>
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
              Select one or multiple images from your device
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
              <div className="aspect-[16/10] bg-stone-100">
                <img src={s.image_url} alt={s.caption_en || 'Slide'} className="h-full w-full object-cover" />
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
    </div>
  );
}

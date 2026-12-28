import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Mic, MicOff, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../lib/i18n';
import { clearSlidesCache, getInstantHomeSlides } from '../../lib/dataApi';
import type { HomeSlide } from '../../types/database';

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxW = 1200;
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
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminSlidesPage() {
  const { adminPhone, profile } = useAuth();
  const { bi } = useLanguage();
  const [slides, setSlides] = useState<HomeSlide[]>(() => getInstantHomeSlides());
  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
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
    const { data, error: err } = await supabase
      .from('home_slides')
      .select('*')
      .order('sort_order', { ascending: true });
    if (err) setError(err.message);
    else setSlides((data as HomeSlide[]) || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    }
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) {
      setError('Please upload a photo.');
      return;
    }
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('admin_add_slide', {
        p_admin_phone: effectivePhone,
        p_image_url: imageUrl.trim(),
        p_caption_en: caption.trim(),
        p_caption_te: caption.trim(),
      });
      if (err) throw new Error(err.message);
      clearSlidesCache();
      setImageUrl('');
      setCaption('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg('Slide added and live on Homepage!');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add slide');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slideId: string) => {
    setError('');
    const { error: err } = await supabase.rpc('admin_delete_slide', {
      p_admin_phone: effectivePhone,
      p_slide_id: slideId,
    });
    if (err) setError(err.message);
    else {
      clearSlidesCache();
      load();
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

      <form onSubmit={handleAddSlide} className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-5">
        <div>
          <label htmlFor="slide-photo-input" className="mb-1.5 block text-sm font-semibold text-stone-800">
            Upload Photo (auto-compressed for fast loading)
          </label>
          <input
            id="slide-photo-input"
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="block w-full rounded-xl border border-stone-300 bg-fpo-cream p-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="slide-caption-input" className="mb-1.5 block text-sm font-semibold text-stone-800">
            Caption (text below image)
          </label>
          <div className="flex flex-wrap items-center gap-2">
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
              className="min-h-11 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
            />
            <select
              aria-label="Speech language"
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value as 'te-IN' | 'en-IN')}
              className="min-h-11 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800"
            >
              <option value="te-IN">తెలుగు (TE)</option>
              <option value="en-IN">English (EN)</option>
            </select>
            <button
              type="button"
              onClick={toggleSpeechToText}
              aria-label={listening ? 'Stop speech to text' : 'Start speech to text'}
              title={listening ? 'Stop recording' : 'Speak caption'}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                listening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4 text-fpo-green" aria-hidden="true" />}
              <span>{listening ? 'Stop' : 'Mic'}</span>
            </button>
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary sm:w-fit">
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Add Photo to Slideshow'}
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {slides.map((s) => (
          <div key={s.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className="aspect-[16/9] bg-stone-100">
              <img src={s.image_url} alt={s.caption_en || 'Slide'} className="h-full w-full object-cover" />
            </div>
            <div className="flex items-center justify-between gap-2 p-4">
              <p className="truncate text-sm font-semibold text-stone-900">
                {bi(s.caption_en, s.caption_te) || 'FPO Slide'}
              </p>
              <button
                type="button"
                onClick={() => handleDelete(s.id)}
                aria-label="Delete slide"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

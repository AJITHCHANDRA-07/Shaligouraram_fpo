import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import type { Service } from '../../types/database';

export function ServiceQrModal({
  service,
  onClose,
}: {
  service: Service;
  onClose: () => void;
}) {
  const { lang, bi } = useLanguage();
  const [copied, setCopied] = useState(false);

  const directUrl = `${window.location.origin}/services/${service.slug}`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(directUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-fpo-green" aria-hidden="true" />
            <h2 id="qr-modal-title" className="text-lg font-extrabold text-stone-900">
              {bi(service.name_en, service.name_te)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs text-stone-600">
          {lang === 'te'
            ? 'ఈ QR కోడ్‌ను స్కాన్ చేస్తే రైతులు నేరుగా ఈ సేవ బుకింగ్ పేజీకి వస్తారు.'
            : 'Scan this QR code to open this service directly on any farmer phone.'}
        </p>

        <div className="mt-5 flex justify-center rounded-2xl border border-stone-200 bg-fpo-cream p-5">
          <QRCodeSVG
            value={directUrl}
            size={188}
            bgColor="#FAF8F2"
            fgColor="#14532D"
            level="M"
          />
        </div>

        <p className="mt-3 truncate rounded-xl bg-stone-100 px-3 py-2 text-center font-mono text-xs text-stone-700">
          {directUrl}
        </p>

        <div className="mt-4 flex gap-2">
          <button type="button" onClick={copyLink} className="btn-primary flex-1 text-sm">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied
              ? lang === 'te'
                ? 'కాపీ అయింది'
                : 'Copied!'
              : lang === 'te'
              ? 'లింక్ కాపీ చేయండి'
              : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
}

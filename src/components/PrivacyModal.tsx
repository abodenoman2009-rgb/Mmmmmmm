import { ShieldCheck, X } from 'lucide-react';
import type { Locale } from '../types/vton';
import { t } from '../i18n/translations';

interface PrivacyModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

export function PrivacyModal({ open, locale, onClose }: PrivacyModalProps) {
  const copy = t(locale);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl border border-black/15 dark:border-white/15 bg-[#F8F6F2] dark:bg-[#141417] p-6 sm:p-8 text-[#141416] dark:text-[#F4F1EA]">
        <div className="flex items-start justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#9E7B3E] dark:text-[#C9A96E]" aria-hidden="true" />
            <h2 id="privacy-modal-title" className="font-display text-2xl font-semibold">
              {copy.privacy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.privacy.close}
            className="inline-flex h-10 w-10 items-center justify-center border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-3 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
          {copy.privacy.points.map((point, idx) => (
            <li
              key={idx}
              className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#0E0E10] p-3.5"
            >
              {point}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[40px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            {copy.privacy.close}
          </button>
        </div>
      </div>
    </div>
  );
}

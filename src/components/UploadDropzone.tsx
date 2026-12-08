import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Upload, X } from 'lucide-react';
import type { ImageValidationResult, Locale } from '../types/vton';
import { t } from '../i18n/translations';
import { validateImageDimensions } from '../utils/vtonLogic';

interface UploadDropzoneProps {
  role: 'person' | 'garment';
  locale: Locale;
  stepNumber: string;
  title: string;
  hint: string;
  value: string;
  validation: ImageValidationResult | null;
  onChange: (dataUriOrUrl: string, validation: ImageValidationResult | null) => void;
}

export function UploadDropzone({
  role,
  locale,
  stepNumber,
  title,
  hint,
  value,
  validation,
  onChange,
}: UploadDropzoneProps) {
  const copy = t(locale);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imgError, setImgError] = useState(false);

  const inputId = `upload-input-${role}`;

  function processFile(file: File) {
    if (!file.type.startsWith('image/')) {
      onChange('', {
        valid: false,
        errors: [
          locale === 'ar'
            ? 'يرجى اختيار ملف صورة (PNG أو JPG أو WebP).'
            : 'Please select a valid image file (PNG, JPG, or WebP).',
        ],
        warnings: [],
        width: 0,
        height: 0,
        megapixels: 0,
        aspectRatio: 0,
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUri) return;
      const img = new Image();
      img.onload = () => {
        const res = validateImageDimensions(
          img.naturalWidth,
          img.naturalHeight,
          file.size,
          role,
          locale
        );
        setImgError(false);
        onChange(dataUri, res);
      };
      img.onerror = () => {
        onChange('', validateImageDimensions(0, 0, file.size, role, locale));
      };
      img.src = dataUri;
    };
    reader.readAsDataURL(file);
  }

  return (
    <div
      data-testid={`upload-card-${role}`}
      className="flex flex-col border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs tabular-nums text-[#9E7B3E] dark:text-[#C9A96E]">
              {stepNumber}
            </span>
            <h3 className="text-lg font-semibold text-[#141416] dark:text-[#F4F1EA]">
              {title}
            </h3>
          </div>
          <p className="text-xs text-[#52525B] dark:text-[#A1A1AA] mt-1">{hint}</p>
        </div>

        {value && (
          <button
            type="button"
            onClick={() => {
              setImgError(false);
              if (inputRef.current) inputRef.current.value = '';
              onChange('', null);
            }}
            aria-label={locale === 'ar' ? `إزالة ${title}` : `Clear ${title}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-black/10 dark:border-white/15 text-[#52525B] dark:text-[#A1A1AA] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) processFile(dropped);
        }}
        className={`group relative flex flex-col items-center justify-center min-h-[360px] sm:min-h-[420px] border border-dashed transition-colors cursor-pointer overflow-hidden ${
          isDragging
            ? 'border-[#9E7B3E] dark:border-[#C9A96E] bg-[#9E7B3E]/10 dark:bg-[#C9A96E]/10'
            : 'border-black/20 dark:border-white/20 bg-[#F8F6F2] dark:bg-[#0E0E10] hover:border-[#9E7B3E] dark:hover:border-[#C9A96E]'
        }`}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
          }}
        />

        {value && !imgError ? (
          <>
            <img
              src={value}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-[380px] sm:h-[400px] w-full object-contain p-3"
            />
            <span className="pointer-events-none absolute bottom-3 inset-x-0 mx-auto w-fit bg-black/75 px-3 py-1 text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity">
              {copy.studio.replaceImage}
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center border border-black/10 dark:border-white/15 bg-white dark:bg-[#18181C] text-[#9E7B3E] dark:text-[#C9A96E]">
              {value ? <ImagePlus className="h-6 w-6" /> : <Upload className="h-6 w-6" />}
            </div>
            <p className="text-sm sm:text-base font-medium text-[#141416] dark:text-[#F4F1EA]">
              {copy.studio.dropOrBrowse}
            </p>
            <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              PNG · JPG · WebP
            </p>
          </div>
        )}
      </label>

      {validation && (
        <div className="mt-3 space-y-1 text-xs">
          {validation.valid && validation.errors.length === 0 && (
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {copy.studio.validationPassed} ·{' '}
                <span className="font-mono tabular-nums">
                  {validation.width}×{validation.height}
                </span>
              </span>
            </div>
          )}
          {validation.warnings.map((w, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{w}</span>
            </div>
          ))}
          {validation.errors.map((err, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-red-700 dark:text-red-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

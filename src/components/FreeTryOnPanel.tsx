import { Sparkles } from 'lucide-react';
import type { GarmentCategory, ImageValidationResult, Locale } from '../types/vton';
import { t } from '../i18n/translations';
import { UploadDropzone } from './UploadDropzone';

interface FreeTryOnPanelProps {
  locale: Locale;
  personImage: string;
  personValidation: ImageValidationResult | null;
  garmentImage: string;
  garmentValidation: ImageValidationResult | null;
  freeMode: boolean;
  category: GarmentCategory;
  customPrompt: string;
  consentAccepted: boolean;
  isProcessing: boolean;
  formError: string | null;
  onChangePerson: (img: string, val: ImageValidationResult | null) => void;
  onChangeGarment: (img: string, val: ImageValidationResult | null) => void;
  onChangeFreeMode: (val: boolean) => void;
  onChangeCategory: (val: GarmentCategory) => void;
  onChangeCustomPrompt: (val: string) => void;
  onChangeConsent: (val: boolean) => void;
  onSubmit: () => void;
}

export function FreeTryOnPanel({
  locale,
  personImage,
  personValidation,
  garmentImage,
  garmentValidation,
  freeMode,
  category,
  customPrompt,
  consentAccepted,
  isProcessing,
  formError,
  onChangePerson,
  onChangeGarment,
  onChangeFreeMode,
  onChangeCategory,
  onChangeCustomPrompt,
  onChangeConsent,
  onSubmit,
}: FreeTryOnPanelProps) {
  const copy = t(locale);
  const canGenerate =
    !isProcessing &&
    Boolean(personImage) &&
    Boolean(garmentImage) &&
    consentAccepted &&
    (!personValidation || personValidation.valid) &&
    (!garmentValidation || garmentValidation.valid);

  return (
    <div data-testid="free-tryon-panel" className="space-y-6">
      {/* Free Mode Banner */}
      <label className="flex items-start gap-3.5 border border-[#9E7B3E]/60 dark:border-[#C9A96E]/60 bg-[#9E7B3E]/10 dark:bg-[#C9A96E]/10 p-4 sm:p-5 cursor-pointer">
        <input
          type="checkbox"
          checked={freeMode}
          onChange={(e) => onChangeFreeMode(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[#9E7B3E] dark:accent-[#C9A96E] cursor-pointer"
        />
        <div>
          <span className="block text-sm sm:text-base font-semibold text-[#141416] dark:text-[#F4F1EA]">
            {copy.freeTryOn.modeTitle}
          </span>
          <span className="block mt-0.5 text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
            {copy.freeTryOn.modeSubtitle}
          </span>
        </div>
      </label>

      {/* Dual Upload Dropzones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <UploadDropzone
          role="person"
          locale={locale}
          stepNumber="01"
          title={copy.freeTryOn.personTitle}
          hint={copy.freeTryOn.personHint}
          value={personImage}
          validation={personValidation}
          onChange={onChangePerson}
        />

        <UploadDropzone
          role="garment"
          locale={locale}
          stepNumber="02"
          title={copy.freeTryOn.garmentTitle}
          hint={copy.freeTryOn.garmentHint}
          value={garmentImage}
          validation={garmentValidation}
          onChange={onChangeGarment}
        />
      </div>

      {/* Category, Optional Prompt, Consent & Submit */}
      <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="free-garment-kind"
              className="block text-sm font-medium text-[#141416] dark:text-[#F4F1EA] mb-2"
            >
              {copy.freeTryOn.kindLabel}
            </label>
            <select
              id="free-garment-kind"
              value={category}
              onChange={(e) => onChangeCategory(e.target.value as GarmentCategory)}
              className="w-full min-h-[44px] border border-black/15 dark:border-white/15 bg-[#F8F6F2] dark:bg-[#0E0E10] px-3.5 py-2.5 text-sm text-[#141416] dark:text-[#F4F1EA] focus-visible:outline-2 focus-visible:outline-[#9E7B3E] dark:focus-visible:outline-[#C9A96E]"
            >
              <option value="auto">{copy.studio.categories.auto}</option>
              <option value="upper">{copy.freeTryOn.kinds.upper}</option>
              <option value="lower">{copy.freeTryOn.kinds.lower}</option>
              <option value="dress_abaya">{copy.freeTryOn.kinds.dress}</option>
              <option value="suit_full">{copy.freeTryOn.kinds.full}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="free-custom-prompt"
              className="block text-sm font-medium text-[#141416] dark:text-[#F4F1EA] mb-2"
            >
              {copy.freeTryOn.promptLabel}
            </label>
            <textarea
              id="free-custom-prompt"
              rows={2}
              maxLength={400}
              value={customPrompt}
              onChange={(e) => onChangeCustomPrompt(e.target.value)}
              placeholder={copy.freeTryOn.promptPlaceholder}
              className="w-full min-h-[76px] border border-black/15 dark:border-white/15 bg-[#F8F6F2] dark:bg-[#0E0E10] px-3.5 py-2.5 text-sm text-[#141416] dark:text-[#F4F1EA] placeholder:text-[#71717A] dark:placeholder:text-[#A1A1AA] focus-visible:outline-2 focus-visible:outline-[#9E7B3E] dark:focus-visible:outline-[#C9A96E]"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA] cursor-pointer">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => onChangeConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#9E7B3E] dark:accent-[#C9A96E] cursor-pointer"
          />
          <span>{copy.freeTryOn.consentLabel}</span>
        </label>

        <div className="flex flex-col items-start gap-3">
          <button
            type="button"
            disabled={!canGenerate}
            onClick={onSubmit}
            className="w-full inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[52px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] text-base font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {isProcessing ? copy.freeTryOn.generatingButton : copy.freeTryOn.generateButton}
            </span>
          </button>

          {formError && (
            <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
              {formError}
            </p>
          )}
        </div>

        <p className="border-t border-black/10 dark:border-white/10 pt-3.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
          {copy.freeTryOn.honestyNote}
        </p>
      </div>
    </div>
  );
}

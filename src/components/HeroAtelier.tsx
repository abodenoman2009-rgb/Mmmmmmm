import { useState } from 'react';
import { Globe, Moon, Shield, Sun, Trash2 } from 'lucide-react';
import type { Locale, ProviderStatus, ThemeMode } from '../types/vton';
import { t } from '../i18n/translations';
import { HERO_ATELIER_IMAGE } from '../data/studioSamples';

interface HeroAtelierProps {
  locale: Locale;
  theme: ThemeMode;
  providers: ProviderStatus[];
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onStartFitting: () => void;
  onOpenArchitecture: () => void;
  onOpenPrivacy: () => void;
  onPurgeImages: () => void;
  purgeNotice: string | null;
}

export function HeroAtelier({
  locale,
  theme,
  providers,
  onToggleLocale,
  onToggleTheme,
  onStartFitting,
  onOpenArchitecture,
  onOpenPrivacy,
  onPurgeImages,
  purgeNotice,
}: HeroAtelierProps) {
  const copy = t(locale);
  const [imgFailed, setImgFailed] = useState(false);
  const activeProviders = providers.filter((p) => p.configured);

  return (
    <section id="top" className="border-b border-black/10 dark:border-white/10">
      {/* Workspace Utility Toolbar */}
      <div className="border-b border-black/5 dark:border-white/5 bg-[#F2EFE9] dark:bg-[#121215]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#52525B] dark:text-[#A1A1AA]">
            {activeProviders.length > 0 ? (
              <span>
                {copy.toolbar.providersActive}{' '}
                <strong className="font-medium text-[#141416] dark:text-[#F4F1EA]">
                  {activeProviders.map((p) => p.name).join(' · ')}
                </strong>
              </span>
            ) : (
              <span>{copy.toolbar.noGpuNotice}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLocale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-black/10 dark:border-white/15 text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label={locale === 'ar' ? 'Switch language to English' : 'التبديل إلى العربية'}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.toolbar.langLabel}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-black/10 dark:border-white/15 text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label={theme === 'dark' ? copy.toolbar.themeLight : copy.toolbar.themeDark}
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? copy.toolbar.themeLight : copy.toolbar.themeDark}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-black/10 dark:border-white/15 text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.toolbar.privacyPolicy}</span>
            </button>

            <button
              type="button"
              onClick={onPurgeImages}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-red-600/30 dark:border-red-400/30 text-red-700 dark:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.toolbar.purgeNow}</span>
            </button>
          </div>
        </div>
        {purgeNotice && (
          <div
            role="status"
            className="mx-auto max-w-7xl px-4 pb-2.5 sm:px-6 lg:px-8 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            {purgeNotice}
          </div>
        )}
      </div>

      {/* Editorial Hero Split */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wider text-[#9E7B3E] dark:text-[#C9A96E] mb-3">
              {copy.hero.kicker}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.12] tracking-tight text-[#141416] dark:text-[#F4F1EA] mb-5">
              {copy.hero.title}
            </h1>
            <p className="text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA] max-w-xl mb-8">
              {copy.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartFitting}
                className="px-6 py-3 min-h-[44px] text-sm font-semibold bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                {copy.hero.primaryAction}
              </button>
              <button
                type="button"
                onClick={onOpenArchitecture}
                className="px-6 py-3 min-h-[44px] text-sm font-medium border border-black/15 dark:border-white/20 text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copy.hero.secondaryAction}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[400px] overflow-hidden border border-black/10 dark:border-white/10 bg-[#141417]">
            {!imgFailed ? (
              <img
                src={HERO_ATELIER_IMAGE}
                alt="Luxury digital fitting atelier interior"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full lg:h-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B1B1F] to-[#0C0C0E] p-8 text-center text-[#C9A96E]">
                <span className="font-display text-2xl">{copy.brand}</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <p className="text-xs text-white/80">
                {locale === 'ar'
                  ? 'تحليل القوام · استخراج النسيج · دمج يحفظ الهوية'
                  : 'Pose Parsing · Textile Extraction · Identity-Locked Synthesis'}
              </p>
            </div>
          </div>
        </div>

        {/* 4-column Highlights Strip placed cleanly below hero split */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-black/10 dark:border-white/10 pt-6">
          {copy.hero.highlights.map((item) => (
            <div key={item.label} className="space-y-1">
              <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">{item.label}</p>
              <p className="text-sm sm:text-base font-semibold text-[#141416] dark:text-[#F4F1EA] tabular-nums">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

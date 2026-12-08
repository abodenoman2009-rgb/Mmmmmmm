import type { Locale } from '../types/vton';
import { t } from '../i18n/translations';

interface HeaderBarProps {
  locale: Locale;
  onStartFitting: () => void;
  onOpenFreeTryOn: () => void;
  onOpenArchitecture: () => void;
}

export function HeaderBar({
  locale,
  onStartFitting,
  onOpenFreeTryOn,
  onOpenArchitecture,
}: HeaderBarProps) {
  const copy = t(locale);

  return (
    <header className="sticky top-0 z-40 border-b border-black/10 dark:border-white/10 bg-[#F8F6F2]/90 dark:bg-[#0C0C0E]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F1EA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
        >
          {copy.brand}
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52525B] dark:text-[#A1A1AA]"
        >
          <a
            href="#studio"
            onClick={onStartFitting}
            className="hover:text-[#141416] dark:hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.nav.studio}
          </a>
          <button
            type="button"
            onClick={onOpenFreeTryOn}
            className="hover:text-[#141416] dark:hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.nav.freeTryOn}
          </button>
          <a
            href="#lookbook"
            className="hover:text-[#141416] dark:hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.nav.lookbook}
          </a>
          <a
            href="#history"
            className="hover:text-[#141416] dark:hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.nav.history}
          </a>
          <button
            type="button"
            onClick={onOpenArchitecture}
            className="hover:text-[#141416] dark:hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.nav.architecture}
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartFitting}
            className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
          >
            {copy.ctaPrimary}
          </button>
        </div>
      </div>
    </header>
  );
}

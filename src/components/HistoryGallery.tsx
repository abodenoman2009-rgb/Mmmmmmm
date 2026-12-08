import { Eye, Trash2 } from 'lucide-react';
import type { Locale, TryOnHistoryItem } from '../types/vton';
import { t } from '../i18n/translations';

interface HistoryGalleryProps {
  locale: Locale;
  items: TryOnHistoryItem[];
  onSelect: (item: TryOnHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryGallery({
  locale,
  items,
  onSelect,
  onDeleteItem,
  onClearAll,
}: HistoryGalleryProps) {
  const copy = t(locale);

  return (
    <section id="history" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 border-t border-black/10 dark:border-white/10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#141416] dark:text-[#F4F1EA]">
            {copy.history.title}
          </h2>
          <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] mt-1">
            {copy.history.subtitle}
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] border border-red-600/30 dark:border-red-400/30 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.history.clearAll}</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="border border-dashed border-black/15 dark:border-white/15 p-10 text-center text-sm text-[#71717A] dark:text-[#A1A1AA]">
          {copy.history.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => (
            <article
              key={item.id}
              className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] flex flex-col"
            >
              <div className="aspect-[3/4] overflow-hidden bg-[#0E0E10]">
                <img
                  src={item.resultImage}
                  alt={item.garmentLabel}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#141416] dark:text-[#F4F1EA] truncate">
                    {item.garmentLabel}
                  </h3>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA] mt-0.5">
                    {item.providerUsed} <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono tabular-nums">
                      {(item.durationMs / 1000).toFixed(1)}s
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.history.openResult}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`${copy.history.deleteItem} ${item.garmentLabel}`}
                    className="inline-flex items-center justify-center px-3 py-2 min-h-[38px] border border-black/15 dark:border-white/15 text-xs text-[#52525B] dark:text-[#A1A1AA] hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

import { useRef, useState } from 'react';
import { Download, RefreshCw, Share2, ZoomIn, ZoomOut } from 'lucide-react';
import type { Locale, TryOnResultPayload } from '../types/vton';
import { t } from '../i18n/translations';

interface ComparisonViewerProps {
  locale: Locale;
  result: TryOnResultPayload;
  onTryAnotherGarment: () => void;
}

export function ComparisonViewer({
  locale,
  result,
  onTryAnotherGarment,
}: ComparisonViewerProps) {
  const copy = t(locale);
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderPos, setSliderPos] = useState(50);
  const [zoom, setZoom] = useState<1 | 1.75 | 2.5>(1);
  const [panOrigin, setPanOrigin] = useState({ x: 50, y: 50 });
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  function updateFromPointer(clientX: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(0, Math.min(100, Math.round(ratio))));
  }

  async function handleDownload(format: 'png' | 'jpeg') {
    setIsExporting(true);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load result image for export.'));
        img.src = result.resultImage;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 896;
      canvas.height = img.naturalHeight || 1152;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);

      const targetMime = format === 'png' ? 'image/png' : 'image/jpeg';
      const rawDataUri = canvas.toDataURL(targetMime, 0.94);

      let finalDataUri = rawDataUri;
      try {
        const res = await fetch('/api/provenance/embed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUri: rawDataUri,
            provider: result.providerUsed,
            category: result.category,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { dataUri?: string };
          if (json.dataUri) finalDataUri = json.dataUri;
        }
      } catch {
        // Fallback to raw canvas data URI if offline
      }

      const link = document.createElement('a');
      link.href = finalDataUri;
      link.download = `virtual-tryon-${result.id.slice(0, 8)}.${format === 'png' ? 'png' : 'jpg'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExporting(false);
    }
  }

  async function handleShare() {
    const summaryText = `${copy.brand} · ${result.garmentAnalysis.garmentLabel} (${result.fit})`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: copy.brand,
          text: summaryText,
          url: window.location.href,
        });
        return;
      } catch {
        // User cancelled or share unsupported for payload
      }
    }
    try {
      await navigator.clipboard.writeText(`${summaryText} — ${window.location.href}`);
      setShareMsg(copy.result.sharedSuccess);
      setTimeout(() => setShareMsg(null), 3000);
    } catch {
      setShareMsg(summaryText);
    }
  }

  return (
    <div
      data-testid="comparison-viewer"
      className="mt-8 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#141416] dark:text-[#F4F1EA]">
            {copy.result.title}
          </h3>
          <p className="text-xs text-[#52525B] dark:text-[#A1A1AA] mt-1">
            {copy.result.engineLabel}:{' '}
            <strong className="font-medium text-[#141416] dark:text-[#F4F1EA]">
              {result.providerUsed}
            </strong>{' '}
            <span aria-hidden="true">·</span> {copy.result.durationLabel}:{' '}
            <span className="font-mono tabular-nums">
              {(result.durationMs / 1000).toFixed(1)}s
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => (z === 1 ? 1.75 : z === 1.75 ? 2.5 : 1))}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] border border-black/15 dark:border-white/15 text-xs font-medium text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            {zoom > 1 ? (
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {copy.result.zoomLabel} <span className="font-mono tabular-nums">{zoom}x</span>
            </span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleDownload('png')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.result.downloadPng}</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleDownload('jpeg')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-black/15 dark:border-white/15 text-xs font-medium text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.result.downloadJpg}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-black/15 dark:border-white/15 text-xs font-medium text-[#141416] dark:text-[#F4F1EA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.result.share}</span>
          </button>

          <button
            type="button"
            onClick={onTryAnotherGarment}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-[#9E7B3E] dark:border-[#C9A96E] text-[#9E7B3E] dark:text-[#C9A96E] text-xs font-semibold hover:bg-[#9E7B3E]/10 dark:hover:bg-[#C9A96E]/10 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.result.tryAnotherGarment}</span>
          </button>
        </div>
      </div>

      {shareMsg && (
        <p role="status" className="mb-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {shareMsg}
        </p>
      )}

      {/* Interactive Before / After Comparison Stage (always LTR geometry for slider math) */}
      <div
        dir="ltr"
        ref={containerRef}
        onPointerMove={(e) => {
          if (e.buttons === 1) {
            updateFromPointer(e.clientX);
          }
          if (zoom > 1) {
            const rect = containerRef.current?.getBoundingClientRect();
            if (rect && rect.width > 0 && rect.height > 0) {
              setPanOrigin({
                x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
                y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
              });
            }
          }
        }}
        onPointerDown={(e) => updateFromPointer(e.clientX)}
        className="relative mx-auto max-w-2xl aspect-[3/4] overflow-hidden border border-black/15 dark:border-white/15 bg-[#0E0E10] select-none touch-none cursor-ew-resize"
      >
        {/* After (Try-On Result) base layer */}
        <img
          src={result.resultImage}
          alt={copy.result.afterLabel}
          referrerPolicy="no-referrer"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: `${panOrigin.x}% ${panOrigin.y}%`,
          }}
          className="absolute inset-0 h-full w-full object-contain transition-transform duration-150"
        />

        {/* Before (Original Person) clipped layer */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
        >
          <img
            src={result.personImage}
            alt={copy.result.beforeLabel}
            referrerPolicy="no-referrer"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: `${panOrigin.x}% ${panOrigin.y}%`,
            }}
            className="h-full w-full object-contain transition-transform duration-150"
          />
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-3 left-3 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
          {copy.result.beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-3 right-3 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-[#C9A96E]">
          {copy.result.afterLabel}
        </span>

        {/* Divider Line & Accessible Slider Thumb */}
        <div
          role="slider"
          tabIndex={0}
          aria-label={copy.result.sliderHint}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={sliderPos}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSliderPos((p) => Math.max(0, p - 5));
            if (e.key === 'ArrowRight') setSliderPos((p) => Math.min(100, p + 5));
          }}
          style={{ left: `${sliderPos}%` }}
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#C9A96E] focus-visible:outline-2 focus-visible:outline-white"
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#C9A96E] bg-[#0C0C0E] text-xs font-mono text-[#C9A96E] shadow-lg">
            ↔
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
        <span>{copy.result.sliderHint}</span>
        <span>{copy.result.provenanceNote}</span>
      </div>
    </div>
  );
}

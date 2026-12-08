import { useState } from 'react';
import { X } from 'lucide-react';
import type { Locale } from '../types/vton';
import { t } from '../i18n/translations';
import { ENGINE_COMPARISON, estimateScaleCost, type EngineSpec } from '../utils/vtonLogic';

interface ArchitectureModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

export function ArchitectureModal({ open, locale, onClose }: ArchitectureModalProps) {
  const copy = t(locale);
  const [monthlyRuns, setMonthlyRuns] = useState(10_000);
  const [selectedEngine, setSelectedEngine] = useState<EngineSpec['id']>('fashn');

  if (!open) return null;

  const estimate = estimateScaleCost(monthlyRuns, selectedEngine);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arch-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-black/15 dark:border-white/15 bg-[#F8F6F2] dark:bg-[#141417] p-6 sm:p-8 text-[#141416] dark:text-[#F4F1EA]">
        <div className="flex items-start justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4 mb-6">
          <h2 id="arch-modal-title" className="font-display text-2xl sm:text-3xl font-semibold">
            {copy.architecture.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.architecture.close}
            className="inline-flex h-10 w-10 items-center justify-center border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Engine Comparison Matrix */}
        <div className="mb-8">
          <h3 className="text-base font-semibold mb-3">{copy.architecture.comparisonTitle}</h3>
          <div className="overflow-x-auto border border-black/10 dark:border-white/10">
            <table className="w-full text-xs text-start">
              <thead className="bg-black/5 dark:bg-white/5 text-[#52525B] dark:text-[#A1A1AA]">
                <tr>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'المحرك' : 'Engine'}</th>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'النموذج' : 'Model'}</th>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'الزمن' : 'Latency'}</th>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'التكلفة/عملية' : 'Cost / Run'}</th>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'ثبات الهوية' : 'Identity'}</th>
                  <th className="p-3 font-medium">{locale === 'ar' ? 'عبر الجنسين' : 'Cross-Gender'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 dark:divide-white/10">
                {ENGINE_COMPARISON.map((eng) => (
                  <tr key={eng.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="p-3 font-semibold">{eng.name}</td>
                    <td className="p-3 text-[#52525B] dark:text-[#A1A1AA]">{eng.model}</td>
                    <td className="p-3 font-mono tabular-nums">
                      {eng.avgLatencySec[0]}–{eng.avgLatencySec[1]}s
                    </td>
                    <td className="p-3 font-mono tabular-nums">${eng.costPerRunUsd.toFixed(3)}</td>
                    <td className="p-3 font-mono tabular-nums">{eng.identityPreservation}/10</td>
                    <td className="p-3 font-mono tabular-nums">{eng.crossGenderQuality}/10</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selection Rationale */}
        <div className="mb-8 border border-black/10 dark:border-white/10 bg-white dark:bg-[#0E0E10] p-5">
          <h3 className="text-sm font-semibold text-[#9E7B3E] dark:text-[#C9A96E] mb-2">
            {copy.architecture.whySelectedTitle}
          </h3>
          <p className="text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            {copy.architecture.whySelectedBody}
          </p>
        </div>

        {/* 5-Stage Pipeline */}
        <div className="mb-8">
          <h3 className="text-base font-semibold mb-3">{copy.architecture.pipelineTitle}</h3>
          <ul className="space-y-2 text-sm text-[#52525B] dark:text-[#A1A1AA]">
            {copy.architecture.pipelineSteps.map((step, i) => (
              <li key={i} className="border border-black/10 dark:border-white/10 px-4 py-2.5">
                {step}
              </li>
            ))}
          </ul>
        </div>

        {/* Cost & Scale Estimator */}
        <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#0E0E10] p-5">
          <h3 className="text-base font-semibold mb-4">{copy.architecture.costCalcTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div>
              <label
                htmlFor="scale-volume-select"
                className="block text-xs text-[#52525B] dark:text-[#A1A1AA] mb-1.5"
              >
                {copy.architecture.monthlyVolumeLabel}
              </label>
              <select
                id="scale-volume-select"
                value={monthlyRuns}
                onChange={(e) => setMonthlyRuns(Number(e.target.value))}
                className="w-full border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm font-mono tabular-nums"
              >
                <option value={1000}>1,000 / mo</option>
                <option value={10000}>10,000 / mo</option>
                <option value={50000}>50,000 / mo</option>
                <option value={150000}>150,000 / mo</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="scale-engine-select"
                className="block text-xs text-[#52525B] dark:text-[#A1A1AA] mb-1.5"
              >
                {copy.architecture.providerSelectLabel}
              </label>
              <select
                id="scale-engine-select"
                value={selectedEngine}
                onChange={(e) => setSelectedEngine(e.target.value as EngineSpec['id'])}
                className="w-full border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
              >
                {ENGINE_COMPARISON.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.model}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-black/10 dark:border-white/10 pt-4 text-xs">
            <div>
              <p className="text-[#52525B] dark:text-[#A1A1AA]">{copy.architecture.perRunCost}</p>
              <p className="font-mono text-lg font-semibold tabular-nums mt-0.5">
                ${estimate.costPerTryOnUsd.toFixed(4)}
              </p>
            </div>
            <div>
              <p className="text-[#52525B] dark:text-[#A1A1AA]">{copy.architecture.monthlyTotal}</p>
              <p className="font-mono text-lg font-semibold tabular-nums mt-0.5 text-[#9E7B3E] dark:text-[#C9A96E]">
                ${estimate.totalMonthlyUsd.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[#52525B] dark:text-[#A1A1AA]">{copy.architecture.infraTier}</p>
              <p className="text-xs font-medium mt-1">
                {locale === 'ar' ? estimate.recommendedTierAr : estimate.recommendedTierEn}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { AlertTriangle, Check, RefreshCw } from 'lucide-react';
import type {
  GarmentAnalysisResult,
  Locale,
  MaskAndFitPlan,
  PersonAnalysisResult,
  PipelineStageId,
} from '../types/vton';
import { t } from '../i18n/translations';
import { PIPELINE_STAGES } from '../utils/vtonLogic';

interface PipelineProgressProps {
  locale: Locale;
  isProcessing: boolean;
  activeStage: PipelineStageId | null;
  progress: number;
  statusMessage: string;
  retried: boolean;
  personAnalysis: PersonAnalysisResult | null;
  garmentAnalysis: GarmentAnalysisResult | null;
  maskPlan: MaskAndFitPlan | null;
  errorState: {
    code: string;
    message: string;
    suggestions: string[];
  } | null;
  onRetry: () => void;
}

export function PipelineProgress({
  locale,
  isProcessing,
  activeStage,
  progress,
  statusMessage,
  retried,
  personAnalysis,
  garmentAnalysis,
  maskPlan,
  errorState,
  onRetry,
}: PipelineProgressProps) {
  const copy = t(locale);

  if (!isProcessing && !errorState && !personAnalysis) {
    return null;
  }

  const activeIdx = activeStage
    ? PIPELINE_STAGES.findIndex((s) => s.id === activeStage)
    : -1;

  return (
    <div
      data-testid="pipeline-progress-panel"
      className="mt-8 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#141416] dark:text-[#F4F1EA]">
            {copy.pipeline.title}
          </h3>
          {statusMessage && (
            <p className="text-xs text-[#52525B] dark:text-[#A1A1AA] mt-0.5">{statusMessage}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {retried && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {copy.pipeline.retryBadge}
            </span>
          )}
          <span className="font-mono text-sm font-semibold tabular-nums text-[#9E7B3E] dark:text-[#C9A96E]">
            {progress}%
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full bg-black/10 dark:bg-white/10 overflow-hidden mb-5"
      >
        <div
          className="h-full bg-[#9E7B3E] dark:bg-[#C9A96E] transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>

      {/* Stage List */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {PIPELINE_STAGES.map((stage, idx) => {
          const isCompleted = !errorState && (progress >= stage.progress || idx < activeIdx);
          const isCurrent = isProcessing && idx === activeIdx;
          return (
            <div
              key={stage.id}
              className={`border p-3 text-xs transition-colors ${
                isCurrent
                  ? 'border-[#9E7B3E] dark:border-[#C9A96E] bg-[#9E7B3E]/10 dark:bg-[#C9A96E]/10'
                  : isCompleted
                    ? 'border-emerald-600/30 dark:border-emerald-400/30 bg-emerald-500/5'
                    : 'border-black/10 dark:border-white/10 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono tabular-nums text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  0{idx + 1}
                </span>
                {isCompleted && (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
              </div>
              <p className="font-medium text-[#141416] dark:text-[#F4F1EA]">
                {locale === 'ar' ? stage.labelAr : stage.labelEn}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Vision Analysis Insights */}
      {(personAnalysis || garmentAnalysis || maskPlan) && (
        <div className="mt-5 pt-5 border-t border-black/10 dark:border-white/10">
          <h4 className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-3">
            {copy.pipeline.analysisHeading}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {personAnalysis && (
              <div className="border border-black/10 dark:border-white/10 p-3.5 space-y-1">
                <p className="font-semibold text-[#141416] dark:text-[#F4F1EA]">
                  {copy.pipeline.poseLabel}: {personAnalysis.poseType}
                </p>
                <p className="text-[#52525B] dark:text-[#A1A1AA]">
                  {copy.pipeline.bodyBuildLabel}: {personAnalysis.bodyBuild} ({personAnalysis.estimatedSize})
                </p>
                <p className="text-[#71717A] dark:text-[#A1A1AA]">{personAnalysis.guidanceNote}</p>
              </div>
            )}
            {garmentAnalysis && (
              <div className="border border-black/10 dark:border-white/10 p-3.5 space-y-1">
                <p className="font-semibold text-[#141416] dark:text-[#F4F1EA]">
                  {copy.pipeline.garmentDetectedLabel}: {garmentAnalysis.garmentLabel}
                </p>
                <p className="text-[#52525B] dark:text-[#A1A1AA]">
                  {copy.pipeline.fabricLabel}: {garmentAnalysis.fabricType}
                </p>
                <p className="text-[#71717A] dark:text-[#A1A1AA]">{garmentAnalysis.guidanceNote}</p>
              </div>
            )}
            {maskPlan && (
              <div className="border border-black/10 dark:border-white/10 p-3.5 space-y-1">
                <p className="font-semibold text-[#141416] dark:text-[#F4F1EA]">
                  {copy.pipeline.maskPlanLabel}: {maskPlan.targetRegion}
                </p>
                <p className="text-[#52525B] dark:text-[#A1A1AA]">{maskPlan.tailoringNotes}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actionable Error Recovery */}
      {errorState && (
        <div
          role="alert"
          className="mt-5 border border-red-600/30 dark:border-red-400/30 bg-red-500/5 p-4 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 space-y-2">
              <p className="font-semibold text-red-700 dark:text-red-300">
                {copy.pipeline.errorHeading}
              </p>
              <p className="text-[#141416] dark:text-[#F4F1EA]">{errorState.message}</p>
              {errorState.suggestions.length > 0 && (
                <div>
                  <p className="font-medium text-[#52525B] dark:text-[#A1A1AA] mb-1">
                    {copy.pipeline.suggestionsHeading}
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-[#52525B] dark:text-[#A1A1AA]">
                    {errorState.suggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.pipeline.retryAction}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

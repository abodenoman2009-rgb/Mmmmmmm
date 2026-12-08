import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type {
  GarmentAnalysisResult,
  GarmentCategory,
  ImageValidationResult,
  Locale,
  MaskAndFitPlan,
  PersonAnalysisResult,
  PipelineStageId,
  ProviderStatus,
  SsePipelineEvent,
  ThemeMode,
  TryOnHistoryItem,
  TryOnResultPayload,
} from './types/vton';
import { t } from './i18n/translations';
import { SAMPLE_GARMENTS, SAMPLE_PERSONS } from './data/studioSamples';
import { validateImageDimensions } from './utils/vtonLogic';
import { HeaderBar } from './components/HeaderBar';
import { HeroAtelier } from './components/HeroAtelier';
import { UploadDropzone } from './components/UploadDropzone';
import { FreeTryOnPanel } from './components/FreeTryOnPanel';
import { PipelineProgress } from './components/PipelineProgress';
import { ComparisonViewer } from './components/ComparisonViewer';
import { HistoryGallery } from './components/HistoryGallery';
import { ArchitectureModal } from './components/ArchitectureModal';
import { PrivacyModal } from './components/PrivacyModal';

const HISTORY_STORAGE_KEY = 'ai_virtual_tryon_history_v1';
const SESSION_STORAGE_KEY = 'ai_virtual_tryon_session_id';

function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'ar';
  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get('lang');
  if (queryLang === 'en' || queryLang === 'ar') return queryLang;
  const saved = window.localStorage.getItem('vton_locale');
  return saved === 'en' ? 'en' : 'ar';
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem('vton_theme');
  return saved === 'light' ? 'light' : 'dark';
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'session_ssr';
  let id = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

export default function App() {
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);

  const [personImage, setPersonImage] = useState<string>('');
  const [personValidation, setPersonValidation] = useState<ImageValidationResult | null>(null);
  const [garmentImage, setGarmentImage] = useState<string>('');
  const [garmentValidation, setGarmentValidation] = useState<ImageValidationResult | null>(null);

  const [studioMode, setStudioMode] = useState<'quick' | 'free'>('quick');
  const [category, setCategory] = useState<GarmentCategory>('auto');
  const [freeMode, setFreeMode] = useState(true);
  const [customPrompt, setCustomPrompt] = useState('');
  const [freeConsent, setFreeConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [activeStage, setActiveStage] = useState<PipelineStageId | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [retried, setRetried] = useState(false);
  const [personAnalysis, setPersonAnalysis] = useState<PersonAnalysisResult | null>(null);
  const [garmentAnalysis, setGarmentAnalysis] = useState<GarmentAnalysisResult | null>(null);
  const [maskPlan, setMaskPlan] = useState<MaskAndFitPlan | null>(null);
  const [pipelineError, setPipelineError] = useState<{
    code: string;
    message: string;
    suggestions: string[];
  } | null>(null);

  const [currentResult, setCurrentResult] = useState<TryOnResultPayload | null>(null);
  const [history, setHistory] = useState<TryOnHistoryItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TryOnHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const [archOpen, setArchOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [purgeNotice, setPurgeNotice] = useState<string | null>(null);
  const studioRef = useRef<HTMLElement>(null);

  const copy = t(locale);

  // Sync HTML dir, lang, and .dark class cleanly
  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = locale === 'ar' ? 'rtl' : 'ltr';
    window.localStorage.setItem('vton_locale', locale);
  }, [locale]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    window.localStorage.setItem('vton_theme', theme);
  }, [theme]);

  useEffect(() => {
    fetch('/api/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { providers?: ProviderStatus[] } | null) => {
        if (data?.providers) setProviders(data.providers);
      })
      .catch(() => {
        // Ignore network errors on initial probe
      });
  }, []);

  function saveHistory(next: TryOnHistoryItem[]) {
    setHistory(next);
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next.slice(0, 12)));
    } catch {
      // Ignore quota exceeded if huge images
    }
  }

  function scrollToStudio() {
    studioRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleRunTryOn() {
    setFormError(null);
    if (!personImage || !garmentImage) {
      setFormError(copy.studio.missingInputsError);
      return;
    }
    if (personValidation && !personValidation.valid) {
      setFormError(personValidation.errors[0]);
      return;
    }
    if (garmentValidation && !garmentValidation.valid) {
      setFormError(garmentValidation.errors[0]);
      return;
    }

    setIsProcessing(true);
    setActiveStage('person_analysis');
    setProgress(8);
    setStatusMessage('');
    setRetried(false);
    setPersonAnalysis(null);
    setGarmentAnalysis(null);
    setMaskPlan(null);
    setPipelineError(null);
    setCurrentResult(null);

    try {
      const response = await fetch('/api/tryon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: getOrCreateSessionId(),
          personImage,
          garmentImage,
          category,
          fit: 'tailored',
          provider: 'auto',
          freeMode: studioMode === 'free' ? freeMode : true,
          customPrompt: studioMode === 'free' ? customPrompt : '',
          consentAccepted: true,
        }),
      });

      if (!response.ok || !response.body) {
        const errJson = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(errJson?.message || `Server returned status ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((l) => l.startsWith('data: '))
            ?.slice(6);
          if (!dataLine) continue;
          const evt = JSON.parse(dataLine) as SsePipelineEvent;

          if (evt.type === 'stage') {
            setActiveStage(evt.stage);
            setProgress(evt.progress);
            setStatusMessage(locale === 'ar' ? evt.messageAr : evt.messageEn);
          } else if (evt.type === 'analysis') {
            if (evt.personAnalysis) setPersonAnalysis(evt.personAnalysis);
            if (evt.garmentAnalysis) setGarmentAnalysis(evt.garmentAnalysis);
            if (evt.maskPlan) setMaskPlan(evt.maskPlan);
          } else if (evt.type === 'retry') {
            setRetried(true);
            setStatusMessage(locale === 'ar' ? evt.reasonAr : evt.reasonEn);
          } else if (evt.type === 'complete') {
            setProgress(100);
            setActiveStage('post_process');
            setCurrentResult(evt.result);
            const entry: TryOnHistoryItem = {
              id: evt.result.id,
              createdAt: evt.result.createdAt,
              personImage: evt.result.personImage,
              garmentImage: evt.result.garmentImage,
              resultImage: evt.result.resultImage,
              garmentLabel: evt.result.garmentAnalysis.garmentLabel,
              category: evt.result.category,
              fit: evt.result.fit,
              providerUsed: evt.result.providerUsed,
              durationMs: evt.result.durationMs,
            };
            saveHistory([entry, ...history]);
          } else if (evt.type === 'error') {
            if (evt.analysis?.personAnalysis) setPersonAnalysis(evt.analysis.personAnalysis);
            if (evt.analysis?.garmentAnalysis) setGarmentAnalysis(evt.analysis.garmentAnalysis);
            if (evt.analysis?.maskPlan) setMaskPlan(evt.analysis.maskPlan);
            setPipelineError({
              code: evt.code,
              message: locale === 'ar' ? evt.messageAr : evt.messageEn,
              suggestions: locale === 'ar' ? evt.suggestionsAr : evt.suggestionsEn,
            });
          }
        }
      }
    } catch (err) {
      setPipelineError({
        code: 'UPSTREAM_SYNTHESIS_FAILED',
        message: err instanceof Error ? err.message : 'Unexpected connection error.',
        suggestions: [
          locale === 'ar'
            ? 'تحقق من اتصال الشبكة وتأكد من إعداد مفتاح Gemini في الأسرار.'
            : 'Check network connectivity and ensure GEMINI_API_KEY is configured in Secrets.',
        ],
      });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handlePurgeAllImages() {
    const sid = getOrCreateSessionId();
    await fetch(`/api/session/purge?sessionId=${encodeURIComponent(sid)}`, {
      method: 'DELETE',
    }).catch(() => null);
    saveHistory([]);
    setCurrentResult(null);
    setPersonAnalysis(null);
    setGarmentAnalysis(null);
    setMaskPlan(null);
    setPipelineError(null);
    setPersonImage('');
    setGarmentImage('');
    setPersonValidation(null);
    setGarmentValidation(null);
    setPurgeNotice(copy.toolbar.purgedToast);
    setTimeout(() => setPurgeNotice(null), 5000);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F2] text-[#141416] dark:bg-[#0C0C0E] dark:text-[#F4F1EA]">
      <HeaderBar
        locale={locale}
        onStartFitting={() => {
          setStudioMode('quick');
          scrollToStudio();
        }}
        onOpenFreeTryOn={() => {
          setStudioMode('free');
          scrollToStudio();
        }}
        onOpenArchitecture={() => setArchOpen(true)}
      />

      <main className="flex-1">
        <HeroAtelier
          locale={locale}
          theme={theme}
          providers={providers}
          onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onStartFitting={scrollToStudio}
          onOpenArchitecture={() => setArchOpen(true)}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onPurgeImages={handlePurgeAllImages}
          purgeNotice={purgeNotice}
        />

        {/* Studio Workspace */}
        <section
          id="studio"
          ref={studioRef}
          className="scroll-mt-20 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
        >
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#141416] dark:text-[#F4F1EA]">
                {studioMode === 'free' ? copy.freeTryOn.sectionTitle : copy.studio.sectionTitle}
              </h2>
              <p className="mt-2 text-sm text-[#52525B] dark:text-[#A1A1AA]">
                {studioMode === 'free' ? copy.freeTryOn.sectionSubtitle : copy.studio.sectionSubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={copy.nav.studio}
              className="inline-flex border border-black/15 dark:border-white/15 bg-white dark:bg-[#141417] p-1 shrink-0 self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === 'quick'}
                onClick={() => {
                  setStudioMode('quick');
                  setFormError(null);
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  studioMode === 'quick'
                    ? 'bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] font-semibold'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F1EA]'
                }`}
              >
                {copy.studio.quickModeTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === 'free'}
                onClick={() => {
                  setStudioMode('free');
                  setFormError(null);
                }}
                className={`px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  studioMode === 'free'
                    ? 'bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] font-semibold'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F1EA]'
                }`}
              >
                {copy.studio.freeModeTab}
              </button>
            </div>
          </div>

          {studioMode === 'quick' ? (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <UploadDropzone
                  role="garment"
                  locale={locale}
                  stepNumber="01"
                  title={copy.studio.garmentZoneTitle}
                  hint={copy.studio.garmentZoneHint}
                  value={garmentImage}
                  validation={garmentValidation}
                  onChange={(img, val) => {
                    setGarmentImage(img);
                    setGarmentValidation(val);
                    setCategory('auto');
                    setFormError(null);
                  }}
                />

                <UploadDropzone
                  role="person"
                  locale={locale}
                  stepNumber="02"
                  title={copy.studio.personZoneTitle}
                  hint={copy.studio.personZoneHint}
                  value={personImage}
                  validation={personValidation}
                  onChange={(img, val) => {
                    setPersonImage(img);
                    setPersonValidation(val);
                    setFormError(null);
                  }}
                />
              </div>

              {/* Primary Merge Action (Element 3) */}
              <div className="mt-6 flex flex-col items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleRunTryOn}
                  className="w-full sm:w-auto min-w-[280px] inline-flex items-center justify-center gap-2.5 px-10 py-4 min-h-[54px] bg-[#9E7B3E] dark:bg-[#C9A96E] text-white dark:text-[#0C0C0E] text-base font-semibold tracking-wide hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isProcessing ? copy.studio.runningButton : copy.studio.runButton}
                  </span>
                </button>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                    {formError}
                  </p>
                )}
              </div>
            </>
          ) : (
            <FreeTryOnPanel
              locale={locale}
              personImage={personImage}
              personValidation={personValidation}
              garmentImage={garmentImage}
              garmentValidation={garmentValidation}
              freeMode={freeMode}
              category={category}
              customPrompt={customPrompt}
              consentAccepted={freeConsent}
              isProcessing={isProcessing}
              formError={formError}
              onChangePerson={(img, val) => {
                setPersonImage(img);
                setPersonValidation(val);
                setFormError(null);
              }}
              onChangeGarment={(img, val) => {
                setGarmentImage(img);
                setGarmentValidation(val);
                setFormError(null);
              }}
              onChangeFreeMode={setFreeMode}
              onChangeCategory={setCategory}
              onChangeCustomPrompt={setCustomPrompt}
              onChangeConsent={setFreeConsent}
              onSubmit={handleRunTryOn}
            />
          )}

          <PipelineProgress
            locale={locale}
            isProcessing={isProcessing}
            activeStage={activeStage}
            progress={progress}
            statusMessage={statusMessage}
            retried={retried}
            personAnalysis={personAnalysis}
            garmentAnalysis={garmentAnalysis}
            maskPlan={maskPlan}
            errorState={pipelineError}
            onRetry={handleRunTryOn}
          />

          {currentResult && (
            <ComparisonViewer
              locale={locale}
              result={currentResult}
              onTryAnotherGarment={() => {
                setCurrentResult(null);
                setGarmentImage('');
                setGarmentValidation(null);
                setCategory('auto');
                setGarmentAnalysis(null);
                setMaskPlan(null);
                setPipelineError(null);
                scrollToStudio();
              }}
            />
          )}
        </section>

        {/* Curated Lookbook */}
        <section
          id="lookbook"
          className="scroll-mt-20 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 border-t border-black/10 dark:border-white/10"
        >
          <div className="mb-6 max-w-2xl">
            <h2 className="font-display text-3xl font-semibold text-[#141416] dark:text-[#F4F1EA]">
              {copy.lookbook.title}
            </h2>
            <p className="mt-1 text-sm text-[#52525B] dark:text-[#A1A1AA]">
              {copy.lookbook.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {SAMPLE_PERSONS.map((p) => (
              <div
                key={p.id}
                className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] flex flex-col"
              >
                <div className="aspect-[3/4] overflow-hidden bg-[#141417]">
                  <img
                    src={p.image}
                    alt={locale === 'ar' ? p.labelAr : p.labelEn}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
                  <p className="text-xs font-semibold text-[#141416] dark:text-[#F4F1EA]">
                    {locale === 'ar' ? p.labelAr : p.labelEn}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonImage(p.image);
                      setPersonValidation(
                        validateImageDimensions(p.width, p.height, 450_000, 'person', locale)
                      );
                      scrollToStudio();
                    }}
                    className="w-full py-2 px-3 min-h-[38px] border border-black/15 dark:border-white/15 text-xs font-medium hover:border-[#9E7B3E] dark:hover:border-[#C9A96E] transition-colors cursor-pointer"
                  >
                    {copy.lookbook.loadPerson}
                  </button>
                </div>
              </div>
            ))}

            {SAMPLE_GARMENTS.map((g) => (
              <div
                key={g.id}
                className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141417] flex flex-col"
              >
                <div className="aspect-[3/4] overflow-hidden bg-[#F4F1EA]">
                  <img
                    src={g.image}
                    alt={locale === 'ar' ? g.labelAr : g.labelEn}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
                  <p className="text-xs font-semibold text-[#141416] dark:text-[#F4F1EA]">
                    {locale === 'ar' ? g.labelAr : g.labelEn}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGarmentImage(g.image);
                      setCategory(g.category);
                      setGarmentValidation(
                        validateImageDimensions(g.width, g.height, 450_000, 'garment', locale)
                      );
                      scrollToStudio();
                    }}
                    className="w-full py-2 px-3 min-h-[38px] border border-black/15 dark:border-white/15 text-xs font-medium hover:border-[#9E7B3E] dark:hover:border-[#C9A96E] transition-colors cursor-pointer"
                  >
                    {copy.lookbook.loadGarment}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <HistoryGallery
          locale={locale}
          items={history}
          onSelect={(item) => {
            setCurrentResult({
              id: item.id,
              createdAt: item.createdAt,
              personImage: item.personImage,
              garmentImage: item.garmentImage,
              resultImage: item.resultImage,
              category: item.category,
              fit: item.fit,
              providerUsed: item.providerUsed,
              durationMs: item.durationMs,
              provenanceEmbedded: true,
              personAnalysis: {
                personDetected: true,
                safetyCleared: true,
                poseType: 'Studio Portrait',
                crossedArmsOrOcclusion: false,
                bodyBuild: 'Balanced',
                estimatedSize: 'M',
                lightingTone: 'Neutral',
                clarityScore: 95,
                guidanceNote: '',
              },
              garmentAnalysis: {
                garmentDetected: true,
                detectedCategory: item.category,
                garmentLabel: item.garmentLabel,
                fabricType: 'Studio Textile',
                hasEmbroideryOrPattern: false,
                isSheerOrTransparent: false,
                isMultiLayer: false,
                backgroundComplexity: 'clean',
                dominantColors: [],
                guidanceNote: '',
              },
              maskPlan: {
                targetRegion: 'upper_body',
                crossGenderAdaptation: false,
                tailoringNotes: '',
                preservationZones: ['face', 'hands', 'background'],
                recommendedSteps: 30,
                segmentationFree: true,
              },
              usedFallbackAttempt: false,
            });
            scrollToStudio();
          }}
          onDeleteItem={(id) => saveHistory(history.filter((h) => h.id !== id))}
          onClearAll={handlePurgeAllImages}
        />
      </main>

      <footer className="border-t border-black/10 dark:border-white/10 bg-[#F2EFE9] dark:bg-[#121215]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:px-8 text-xs text-[#52525B] dark:text-[#A1A1AA]">
          <span>{copy.footer.copyright}</span>
          <span>{copy.footer.note}</span>
        </div>
      </footer>

      <ArchitectureModal open={archOpen} locale={locale} onClose={() => setArchOpen(false)} />
      <PrivacyModal open={privacyOpen} locale={locale} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}

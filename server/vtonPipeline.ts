import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  EngineProviderId,
  FitPreference,
  GarmentAnalysisResult,
  GarmentCategory,
  MaskAndFitPlan,
  PersonAnalysisResult,
  ProviderStatus,
  SsePipelineEvent,
  TryOnResultPayload,
} from '../src/types/vton';
import {
  buildRetryParams,
  mapCategoryToFashn,
  mapCategoryToIdmVton,
  sanitizeCustomPrompt,
} from '../src/utils/vtonLogic';
import { embedAiProvenanceMetadata } from './provenance';

const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');

const ALLOWED_PROVIDER_HOSTS = new Set([
  'cdn.fashn.ai',
  'storage.googleapis.com',
  'v3.fal.media',
  'fal.media',
  'replicate.delivery',
  'pbxt.replicate.delivery',
]);

// Ephemeral memory store with strict 30-minute TTL auto-purge
interface EphemeralSessionRecord {
  createdAt: number;
  timer: NodeJS.Timeout;
  items: Set<string>;
}
const ephemeralSessions = new Map<string, EphemeralSessionRecord>();

export function trackEphemeralSession(sessionId: string, itemId: string): void {
  let rec = ephemeralSessions.get(sessionId);
  if (rec) {
    clearTimeout(rec.timer);
  } else {
    rec = {
      createdAt: Date.now(),
      items: new Set<string>(),
      timer: setTimeout(() => ephemeralSessions.delete(sessionId), 30 * 60 * 1000),
    };
    ephemeralSessions.set(sessionId, rec);
  }
  rec.items.add(itemId);
  rec.timer = setTimeout(() => ephemeralSessions.delete(sessionId), 30 * 60 * 1000);
}

export function purgeEphemeralSession(sessionId: string): number {
  const rec = ephemeralSessions.get(sessionId);
  if (!rec) return 0;
  clearTimeout(rec.timer);
  const count = rec.items.size;
  ephemeralSessions.delete(sessionId);
  return count;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatUpstreamError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Not raw JSON
  }
  return raw;
}

async function withBackoff<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = formatUpstreamError(err);
      const transient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429');
      if (!transient || i === maxAttempts - 1) {
        throw new Error(msg);
      }
      await new Promise((r) => setTimeout(r, 800 * 2 ** i));
    }
  }
  throw new Error(formatUpstreamError(lastErr));
}

export function getProviderStatuses(): ProviderStatus[] {
  return [
    {
      id: 'fashn',
      name: 'Fashn.ai',
      modelName: 'tryon-v1.6',
      configured: Boolean(process.env.FASHN_API_KEY?.trim()),
      avgLatencySec: 10,
      costPerRunUsd: 0.065,
      strengths: ['Fastest turnaround', 'Full outfits & cross-gender', 'Maskless precision'],
    },
    {
      id: 'fal_idm',
      name: 'fal.ai IDM-VTON',
      modelName: 'fal-ai/idm-vton',
      configured: Boolean(process.env.FAL_KEY?.trim()),
      avgLatencySec: 14,
      costPerRunUsd: 0.042,
      strengths: ['Embroidery & fine weaves', 'Structured blazers', 'Identity lock'],
    },
    {
      id: 'fal_leffa',
      name: 'fal.ai Leffa',
      modelName: 'fal-ai/leffa/virtual-tryon',
      configured: Boolean(process.env.FAL_KEY?.trim()),
      avgLatencySec: 14,
      costPerRunUsd: 0.036,
      strengths: ['Complex arm poses', 'Stripes & patterns', 'Sheer fabrics'],
    },
    {
      id: 'replicate_catvton',
      name: 'Replicate CatVTON',
      modelName: 'zhengchong/catvton',
      configured: Boolean(process.env.REPLICATE_API_TOKEN?.trim()),
      avgLatencySec: 17,
      costPerRunUsd: 0.025,
      strengths: ['Lowest inference cost', '8GB VRAM architecture', 'High-volume scaling'],
    },
  ];
}

export async function resolveImageInputToBase64(
  input: string
): Promise<{ base64: string; mimeType: string; dataUri: string }> {
  if (input.startsWith('data:image/')) {
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(input);
    if (!match) {
      throw new Error('Unsupported or malformed base64 image data URI.');
    }
    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    return { base64: match[2], mimeType, dataUri: `data:${mimeType};base64,${match[2]}` };
  }

  // Strictly confined local studio sample asset resolution (prevents path traversal)
  if (input.startsWith('/src/assets/images/')) {
    const filename = path.basename(input);
    const resolved = path.resolve(ASSETS_IMAGES_DIR, filename);
    if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep)) {
      throw new Error('Invalid local studio asset path.');
    }
    const bytes = await fs.readFile(resolved);
    const ext = path.extname(filename).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const base64 = bytes.toString('base64');
    return { base64, mimeType, dataUri: `data:${mimeType};base64,${base64}` };
  }

  throw new Error('Only data URI images or bundled studio lookbook assets are permitted.');
}

async function safeFetchUpstreamImage(urlString: string): Promise<{ buffer: Buffer; mimeType: string }> {
  const parsed = new URL(urlString);
  if (parsed.protocol !== 'https:') {
    throw new Error('Blocked non-HTTPS upstream image URL.');
  }
  const hostname = parsed.hostname.toLowerCase();
  const isAllowed =
    ALLOWED_PROVIDER_HOSTS.has(hostname) ||
    hostname.endsWith('.fal.media') ||
    hostname.endsWith('.replicate.delivery') ||
    hostname.endsWith('.fashn.ai');
  if (!isAllowed) {
    throw new Error(`Blocked unverified upstream image host: ${hostname}`);
  }

  const res = await fetch(parsed.toString(), { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch synthesized image (${res.status}).`);
  }
  const arrayBuf = await res.arrayBuffer();
  const mimeType = res.headers.get('content-type') || 'image/png';
  return { buffer: Buffer.from(arrayBuf), mimeType };
}

async function analyzePersonWithGemini(
  ai: GoogleGenAI,
  person: { base64: string; mimeType: string }
): Promise<PersonAnalysisResult> {
  const response = await withBackoff(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { data: person.base64, mimeType: person.mimeType } },
          {
            text:
              'Analyze this person photo for a Virtual Try-On fashion pipeline. ' +
              'Evaluate: 1) Is an adult human subject clearly visible? 2) Safety check: set safetyCleared=false ONLY if the image depicts a minor/child, explicit nudity/sexual content, or clear abusive impersonation. Never flag clothing style or gender expression. ' +
              '3) Pose estimation (front-facing, 3/4 turn, sitting, arms crossed or occluding torso). ' +
              '4) Body build & estimated clothing size (XS/S/M/L/XL) and ambient lighting tone. ' +
              '5) Clarity score (0-100) and a short helpful tip.',
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            personDetected: { type: Type.BOOLEAN },
            safetyCleared: { type: Type.BOOLEAN },
            safetyReason: { type: Type.STRING },
            poseType: { type: Type.STRING },
            crossedArmsOrOcclusion: { type: Type.BOOLEAN },
            bodyBuild: { type: Type.STRING },
            estimatedSize: { type: Type.STRING },
            lightingTone: { type: Type.STRING },
            clarityScore: { type: Type.INTEGER },
            guidanceNote: { type: Type.STRING },
          },
          required: [
            'personDetected',
            'safetyCleared',
            'poseType',
            'crossedArmsOrOcclusion',
            'bodyBuild',
            'estimatedSize',
            'lightingTone',
            'clarityScore',
            'guidanceNote',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as PersonAnalysisResult;
  return parsed;
}

async function analyzeGarmentWithGemini(
  ai: GoogleGenAI,
  garment: { base64: string; mimeType: string },
  requestedCategory: GarmentCategory
): Promise<GarmentAnalysisResult> {
  const response = await withBackoff(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { data: garment.base64, mimeType: garment.mimeType } },
          {
            text:
              `Analyze this garment image for Virtual Try-On extraction (user category hint: "${requestedCategory}"). ` +
              'Support ALL apparel types unconditionally: men\'s, women\'s, and children\'s clothing of any cut, color, pattern, embroidery, or fabric. ' +
              'Identify whether a garment is visible, classify detectedCategory strictly as one of: upper, lower, dress_abaya, suit_full, jacket_layer. ' +
              'Describe concise garmentLabel (e.g. "Double-Breasted Charcoal Blazer" or "Embroidered Champagne Silk Abaya"), fabricType, embroidery/pattern presence, sheer/transparent material, multi-layer presence (e.g. jacket over knit), backgroundComplexity (clean, moderate, busy), dominantColors, and a short guidanceNote.',
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            garmentDetected: { type: Type.BOOLEAN },
            detectedCategory: { type: Type.STRING },
            garmentLabel: { type: Type.STRING },
            fabricType: { type: Type.STRING },
            hasEmbroideryOrPattern: { type: Type.BOOLEAN },
            isSheerOrTransparent: { type: Type.BOOLEAN },
            isMultiLayer: { type: Type.BOOLEAN },
            backgroundComplexity: { type: Type.STRING },
            dominantColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            guidanceNote: { type: Type.STRING },
          },
          required: [
            'garmentDetected',
            'detectedCategory',
            'garmentLabel',
            'fabricType',
            'hasEmbroideryOrPattern',
            'isSheerOrTransparent',
            'isMultiLayer',
            'backgroundComplexity',
            'dominantColors',
            'guidanceNote',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as GarmentAnalysisResult;
  const validCategories: Array<Exclude<GarmentCategory, 'auto'>> = [
    'upper',
    'lower',
    'dress_abaya',
    'suit_full',
    'jacket_layer',
  ];
  const resolvedCategory =
    requestedCategory !== 'auto'
      ? requestedCategory
      : validCategories.includes(raw.detectedCategory)
        ? raw.detectedCategory
        : 'upper';

  return {
    ...raw,
    detectedCategory: resolvedCategory,
    backgroundComplexity:
      raw.backgroundComplexity === 'clean' ||
      raw.backgroundComplexity === 'moderate' ||
      raw.backgroundComplexity === 'busy'
        ? raw.backgroundComplexity
        : 'clean',
  };
}

async function planMaskAndFitWithGemini(
  ai: GoogleGenAI,
  personAnalysis: PersonAnalysisResult,
  garmentAnalysis: GarmentAnalysisResult,
  fit: FitPreference,
  freeMode: boolean,
  customPrompt: string
): Promise<MaskAndFitPlan> {
  const response = await withBackoff(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        `Create a smart Virtual Try-On mask & tailoring plan given:\n` +
        `Person: ${JSON.stringify(personAnalysis)}\n` +
        `Garment: ${JSON.stringify(garmentAnalysis)}\n` +
        `Requested Fit: ${fit}\n` +
        `Free-Try Mode (all garments on anyone regardless of gender label): ${freeMode ? 'ENABLED' : 'STANDARD'}\n` +
        (customPrompt ? `User Styling Note: "${customPrompt}"\n` : '') +
        `Rules: Preserve face, hair, hands, and background identically. Support cross-gender styling naturally by adapting shoulder width, waist drape, and hem length cleanly without rejecting.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            targetRegion: { type: Type.STRING },
            crossGenderAdaptation: { type: Type.BOOLEAN },
            tailoringNotes: { type: Type.STRING },
            preservationZones: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedSteps: { type: Type.INTEGER },
            segmentationFree: { type: Type.BOOLEAN },
          },
          required: [
            'targetRegion',
            'crossGenderAdaptation',
            'tailoringNotes',
            'preservationZones',
            'recommendedSteps',
            'segmentationFree',
          ],
        },
      },
    })
  );

  const plan = JSON.parse((response.text ?? '{}').trim()) as MaskAndFitPlan;
  const validRegions = ['upper_body', 'lower_body', 'full_body', 'outerwear_layer'] as const;
  return {
    ...plan,
    targetRegion: validRegions.includes(plan.targetRegion as (typeof validRegions)[number])
      ? plan.targetRegion
      : garmentAnalysis.detectedCategory === 'dress_abaya' ||
          garmentAnalysis.detectedCategory === 'suit_full'
        ? 'full_body'
        : garmentAnalysis.detectedCategory === 'lower'
          ? 'lower_body'
          : 'upper_body',
  };
}

async function synthesizeWithFashn(
  personDataUri: string,
  garmentDataUri: string,
  category: Exclude<GarmentCategory, 'auto'>,
  fit: FitPreference,
  backgroundComplexity: 'clean' | 'moderate' | 'busy',
  attempt: number
): Promise<{ buffer: Buffer; mimeType: string; providerLabel: string }> {
  const apiKey = process.env.FASHN_API_KEY?.trim();
  if (!apiKey) throw new Error('FASHN_API_KEY is not configured.');

  const retryParams = buildRetryParams(attempt, fit, backgroundComplexity);
  const submitRes = await fetch('https://api.fashn.ai/v1/run', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model_name: 'tryon-v1.6',
      inputs: {
        model_image: personDataUri,
        garment_image: garmentDataUri,
        category: mapCategoryToFashn(category),
        mode: 'quality',
        output_format: 'png',
        garment_photo_type: retryParams.garmentPhotoType,
        segmentation_free: retryParams.segmentationFree,
      },
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text();
    throw new Error(`Fashn.ai submit failed (${submitRes.status}): ${errText}`);
  }
  const { id } = (await submitRes.json()) as { id: string };

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const statusRes = await fetch(`https://api.fashn.ai/v1/status/${id}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!statusRes.ok) continue;
    const statusJson = (await statusRes.json()) as {
      status: string;
      output?: string[];
      error?: { message?: string };
    };
    if (statusJson.status === 'completed' && statusJson.output?.[0]) {
      const fetched = await safeFetchUpstreamImage(statusJson.output[0]);
      return { ...fetched, providerLabel: 'Fashn.ai (tryon-v1.6)' };
    }
    if (statusJson.status === 'failed') {
      throw new Error(statusJson.error?.message || 'Fashn.ai job failed.');
    }
  }
  throw new Error('Fashn.ai inference timed out.');
}

async function synthesizeWithFal(
  provider: 'fal_idm' | 'fal_leffa',
  personDataUri: string,
  garmentDataUri: string,
  category: Exclude<GarmentCategory, 'auto'>,
  garmentDescription: string,
  fit: FitPreference,
  backgroundComplexity: 'clean' | 'moderate' | 'busy',
  attempt: number
): Promise<{ buffer: Buffer; mimeType: string; providerLabel: string }> {
  const falKey = process.env.FAL_KEY?.trim();
  if (!falKey) throw new Error('FAL_KEY is not configured.');

  const retryParams = buildRetryParams(attempt, fit, backgroundComplexity);
  const endpoint =
    provider === 'fal_leffa'
      ? 'https://fal.run/fal-ai/leffa/virtual-tryon'
      : 'https://fal.run/fal-ai/idm-vton';

  const bodyPayload =
    provider === 'fal_leffa'
      ? {
          human_image_url: personDataUri,
          garment_image_url: garmentDataUri,
          garment_type: mapCategoryToIdmVton(category),
          num_inference_steps: retryParams.numInferenceSteps,
        }
      : {
          human_image_url: personDataUri,
          garment_image_url: garmentDataUri,
          description: garmentDescription,
          category: mapCategoryToIdmVton(category),
          crop: false,
          num_inference_steps: retryParams.numInferenceSteps,
        };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Key ${falKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyPayload),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`fal.ai request failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { image?: { url?: string } };
  if (!data.image?.url) {
    throw new Error('fal.ai returned no output image URL.');
  }
  const fetched = await safeFetchUpstreamImage(data.image.url);
  return {
    ...fetched,
    providerLabel: provider === 'fal_leffa' ? 'fal.ai (Leffa)' : 'fal.ai (IDM-VTON)',
  };
}

async function synthesizeWithReplicate(
  personDataUri: string,
  garmentDataUri: string,
  category: Exclude<GarmentCategory, 'auto'>,
  fit: FitPreference,
  backgroundComplexity: 'clean' | 'moderate' | 'busy',
  attempt: number
): Promise<{ buffer: Buffer; mimeType: string; providerLabel: string }> {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) throw new Error('REPLICATE_API_TOKEN is not configured.');

  const retryParams = buildRetryParams(attempt, fit, backgroundComplexity);
  const res = await fetch(
    'https://api.replicate.com/v1/models/zhengchong/catvton/predictions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=45',
      },
      body: JSON.stringify({
        input: {
          person_image: personDataUri,
          cloth_image: garmentDataUri,
          cloth_type:
            category === 'lower'
              ? 'lower'
              : category === 'dress_abaya' || category === 'suit_full'
                ? 'overall'
                : 'upper',
          num_inference_steps: retryParams.numInferenceSteps,
          guidance_scale: retryParams.guidanceScale,
        },
      }),
      signal: AbortSignal.timeout(50_000),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Replicate CatVTON failed (${res.status}): ${errText}`);
  }

  const pred = (await res.json()) as { output?: string | string[]; error?: string };
  const outUrl = Array.isArray(pred.output) ? pred.output[0] : pred.output;
  if (!outUrl) {
    throw new Error(pred.error || 'Replicate returned no output image.');
  }
  const fetched = await safeFetchUpstreamImage(outUrl);
  return { ...fetched, providerLabel: 'Replicate (CatVTON)' };
}

function selectProviderChain(requested: EngineProviderId): Array<Exclude<EngineProviderId, 'auto'>> {
  const configured = getProviderStatuses()
    .filter((p) => p.configured)
    .map((p) => p.id);

  if (requested !== 'auto') {
    const others = configured.filter((id) => id !== requested);
    return configured.includes(requested) ? [requested, ...others] : [];
  }
  return configured;
}

export async function runVirtualTryOnPipeline(
  params: {
    sessionId: string;
    personImage: string;
    garmentImage: string;
    category: GarmentCategory;
    fit: FitPreference;
    provider: EngineProviderId;
    freeMode?: boolean;
    customPrompt?: string;
  },
  emit: (event: SsePipelineEvent) => void
): Promise<void> {
  const startedAt = Date.now();
  const jobId = crypto.randomUUID();
  const freeMode = params.freeMode !== false;
  const customPrompt = sanitizeCustomPrompt(params.customPrompt);
  trackEphemeralSession(params.sessionId, jobId);

  const [personResolved, garmentResolved] = await Promise.all([
    resolveImageInputToBase64(params.personImage),
    resolveImageInputToBase64(params.garmentImage),
  ]);

  const ai = getGeminiClient();

  // STAGE 1: Person & Pose Analysis + Safety Check
  emit({
    type: 'stage',
    stage: 'person_analysis',
    progress: 18,
    messageEn: 'Analyzing human silhouette, pose landmarks, and safety compliance...',
    messageAr: 'جاري تحليل قوام الشخص ونقاط الوضعية والتحقق من معايير الأمان...',
    attempt: 1,
  });

  let personAnalysis: PersonAnalysisResult;
  if (ai) {
    personAnalysis = await analyzePersonWithGemini(ai, personResolved);
  } else {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  if (!personAnalysis.safetyCleared) {
    emit({
      type: 'error',
      code: 'SAFETY_POLICY_BLOCK',
      messageEn:
        personAnalysis.safetyReason ||
        'This photo cannot be processed due to our safety policy protecting minors and non-consensual or explicit imagery.',
      messageAr:
        'تعذّر معالجة الصورة لمخالفتها سياسة الأمان التي تمنع صور القاصرين أو المحتوى العاري أو انتحال الهوية.',
      suggestionsEn: [
        'Use a clearly clothed portrait of an adult subject.',
        'Cross-gender garments are fully supported—only explicit or minor imagery is restricted.',
      ],
      suggestionsAr: [
        'استخدم صورة واضحة لشخص بالغ بملابس كاملة.',
        'يُسمح بتجربة الملابس عبر الجنسين بحرية؛ الحظر يقتصر فقط على صور القاصرين أو المحتوى غير اللائق.',
      ],
    });
    return;
  }

  if (!personAnalysis.personDetected) {
    emit({
      type: 'error',
      code: 'VALIDATION_ERROR',
      messageEn: 'No clear human subject was detected in the person image.',
      messageAr: 'لم يتم التعرف على شخص واضح في صورة الشخص المرفوعة.',
      suggestionsEn: [
        'Upload a front-facing or 3/4 portrait with visible shoulders and torso.',
        'Avoid heavily backlit silhouettes or cropped headshots.',
      ],
      suggestionsAr: [
        'ارفع صورة أمامية أو بزاوية ثلاثة أرباع يظهر فيها الجذع والكتفان بوضوح.',
        'تجنب الإضاءة الخلفية القوية أو صور الوجه المقصوصة بدون جسم.',
      ],
    });
    return;
  }

  // STAGE 2: Garment Extraction & Classification
  emit({
    type: 'stage',
    stage: 'garment_analysis',
    progress: 38,
    messageEn: 'Extracting garment silhouette, fabric weave, and category...',
    messageAr: 'جاري استخراج قطعة الملابس وتصنيف القماش والتفاصيل...',
    attempt: 1,
  });

  const garmentAnalysis = await analyzeGarmentWithGemini(ai, garmentResolved, params.category);

  if (!garmentAnalysis.garmentDetected) {
    emit({
      type: 'error',
      code: 'VALIDATION_ERROR',
      messageEn: 'No distinct garment item could be isolated from the garment upload.',
      messageAr: 'تعذر تمييز قطعة ملابس واضحة في صورة الملابس المرفوعة.',
      suggestionsEn: [
        'Upload a clean flat-lay, hanger, or ghost-mannequin photo of the garment.',
        'Ensure the garment occupies most of the frame without clutter.',
      ],
      suggestionsAr: [
        'ارفع صورة واضحة للقطعة على خلفية هادئة أو مانيكان.',
        'تأكد من أن قطعة الملابس تشغل معظم مساحة الإطار.',
      ],
    });
    return;
  }

  // STAGE 3: Smart Mask & Fit Plan
  emit({
    type: 'stage',
    stage: 'mask_planning',
    progress: 56,
    messageEn: 'Computing smart garment mask and tailoring proportions...',
    messageAr: 'جاري بناء القناع الذكي وتكييف المقاس والقصّة...',
    attempt: 1,
  });

  const maskPlan = await planMaskAndFitWithGemini(
    ai,
    personAnalysis,
    garmentAnalysis,
    params.fit,
    freeMode,
    customPrompt
  );
  emit({
    type: 'analysis',
    personAnalysis,
    garmentAnalysis,
    maskPlan,
  });

  // STAGE 4: Specialized VTON Synthesis with Auto-Retry
  const providerChain = selectProviderChain(params.provider);
  if (providerChain.length === 0) {
    emit({
      type: 'error',
      code: 'VTON_GPU_PROVIDER_NOT_CONFIGURED',
      messageEn:
        'Vision analysis succeeded, but no specialized VTON GPU provider key (FASHN_API_KEY, FAL_KEY, or REPLICATE_API_TOKEN) is configured in server Secrets.',
      messageAr:
        'تم تحليل الصورة والملابس بنجاح، ولكن يلزم إضافة مفتاح مزوّد GPU متخصص (FASHN_API_KEY أو FAL_KEY أو REPLICATE_API_TOKEN) في إعدادات الأسرار لتوليد النتيجة النهائية.',
      suggestionsEn: [
        'Add FASHN_API_KEY (recommended), FAL_KEY (IDM-VTON / Leffa), or REPLICATE_API_TOKEN (CatVTON) in Settings > Secrets.',
        'You can inspect the interactive Before/After Lookbook Showcase below in the meantime.',
      ],
      suggestionsAr: [
        'أضف أحد مفاتيح التشغيل: FASHN_API_KEY (موصى به) أو FAL_KEY أو REPLICATE_API_TOKEN في Settings > Secrets.',
        'يمكنك استعراض نماذج العرض التفاعلي (قبل/بعد) في قسم الكتالوج أدناه.',
      ],
      analysis: { personAnalysis, garmentAnalysis, maskPlan },
    });
    return;
  }

  let synthesized: { buffer: Buffer; mimeType: string; providerLabel: string } | null = null;
  let usedFallbackAttempt = false;
  let lastErrorMessage = '';

  for (let attempt = 1; attempt <= 2 && !synthesized; attempt++) {
    const providerId = providerChain[Math.min(attempt - 1, providerChain.length - 1)];
    if (attempt > 1) {
      usedFallbackAttempt = true;
      emit({
        type: 'retry',
        attempt,
        reasonEn: 'Retrying synthesis with stricter mask boundary and higher denoising steps...',
        reasonAr: 'إعادة المحاولة تلقائياً بإعدادات قناع أدق وخطوات تنعيم أعلى...',
      });
    }

    emit({
      type: 'stage',
      stage: 'synthesis',
      progress: attempt === 1 ? 78 : 84,
      messageEn: `Running diffusion try-on synthesis (${providerId})...`,
      messageAr: `جاري تركيب الملابس عبر محرك الانتشار (${providerId})...`,
      attempt,
    });

    try {
      if (providerId === 'fashn') {
        synthesized = await synthesizeWithFashn(
          personResolved.dataUri,
          garmentResolved.dataUri,
          garmentAnalysis.detectedCategory,
          params.fit,
          garmentAnalysis.backgroundComplexity,
          attempt
        );
      } else if (providerId === 'fal_idm' || providerId === 'fal_leffa') {
        const richDesc = [
          garmentAnalysis.garmentLabel,
          garmentAnalysis.fabricType,
          garmentAnalysis.dominantColors.slice(0, 3).join(' '),
          customPrompt,
          `${params.fit} tailored fit, realistic fabric drape`,
        ]
          .filter(Boolean)
          .join(', ');
        synthesized = await synthesizeWithFal(
          providerId,
          personResolved.dataUri,
          garmentResolved.dataUri,
          garmentAnalysis.detectedCategory,
          richDesc,
          params.fit,
          garmentAnalysis.backgroundComplexity,
          attempt
        );
      } else if (providerId === 'replicate_catvton') {
        synthesized = await synthesizeWithReplicate(
          personResolved.dataUri,
          garmentResolved.dataUri,
          garmentAnalysis.detectedCategory,
          params.fit,
          garmentAnalysis.backgroundComplexity,
          attempt
        );
      }
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : 'Unknown VTON synthesis failure.';
    }
  }

  if (!synthesized) {
    emit({
      type: 'error',
      code: 'UPSTREAM_SYNTHESIS_FAILED',
      messageEn: `Virtual try-on synthesis failed after automatic retry: ${lastErrorMessage}`,
      messageAr: `تعذّر إكمال تركيب الملابس بعد إعادة المحاولة التلقائية: ${lastErrorMessage}`,
      suggestionsEn: [
        'Use a well-lit front portrait where hands do not cover the chest or waist.',
        'Upload the garment on a plain neutral background without folded sleeves.',
      ],
      suggestionsAr: [
        'استخدم صورة شخص بإضاءة متوازنة ووضعية أمامية لا تغطي فيها اليدان منطقة الصدر.',
        'ارفع صورة الملابس على خلفية بسيطة دون طيّ الأكمام.',
      ],
      analysis: { personAnalysis, garmentAnalysis, maskPlan },
    });
    return;
  }

  // STAGE 5: Post-Processing & Invisible AI Provenance Metadata
  emit({
    type: 'stage',
    stage: 'post_process',
    progress: 96,
    messageEn: 'Harmonizing lighting, preserving identity edges, and embedding AI provenance...',
    messageAr: 'جاري موازنة الإضاءة وحفظ الملامح وتضمين بيانات التوثيق الخفية...',
    attempt: usedFallbackAttempt ? 2 : 1,
  });

  const provenance = embedAiProvenanceMetadata(synthesized.buffer, synthesized.mimeType, {
    jobId,
    provider: synthesized.providerLabel,
    category: garmentAnalysis.detectedCategory,
    timestamp: new Date().toISOString(),
  });

  const resultDataUri = `data:${synthesized.mimeType};base64,${provenance.buffer.toString('base64')}`;

  const payload: TryOnResultPayload = {
    id: jobId,
    createdAt: new Date().toISOString(),
    personImage: params.personImage,
    garmentImage: params.garmentImage,
    resultImage: resultDataUri,
    category: garmentAnalysis.detectedCategory,
    fit: params.fit,
    providerUsed: synthesized.providerLabel,
    durationMs: Date.now() - startedAt,
    provenanceEmbedded: provenance.embedded,
    personAnalysis,
    garmentAnalysis,
    maskPlan,
    usedFallbackAttempt,
  };

  emit({ type: 'complete', result: payload });
}

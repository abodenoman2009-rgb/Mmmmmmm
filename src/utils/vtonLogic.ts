import type {
  EngineProviderId,
  FitPreference,
  GarmentCategory,
  ImageValidationResult,
  Locale,
  PipelineStageId,
} from '../types/vton';

export interface EngineSpec {
  id: Exclude<EngineProviderId, 'auto'> | 'ootd';
  name: string;
  model: string;
  architecture: string;
  avgLatencySec: [number, number];
  costPerRunUsd: number;
  identityPreservation: number; // 1-10
  crossGenderQuality: number; // 1-10
  patternAndSheerFidelity: number; // 1-10
  recommendedUse: { en: string; ar: string };
}

export const ENGINE_COMPARISON: EngineSpec[] = [
  {
    id: 'fashn',
    name: 'Fashn.ai API',
    model: 'tryon-v1.6',
    architecture: 'Maskless / Hybrid Segmentation-Free VTON',
    avgLatencySec: [8, 12],
    costPerRunUsd: 0.065,
    identityPreservation: 9.6,
    crossGenderQuality: 9.5,
    patternAndSheerFidelity: 9.4,
    recommendedUse: {
      en: 'Primary production choice: fastest turnaround, native full-outfit & cross-gender tailoring, zero background drift.',
      ar: 'الخيار الإنتاجي الأول: أسرع زمن استجابة، دعم أصيل للأطقم الكاملة وتكييف القصّة عبر الجنسين، وثبات عالٍ للهوية.',
    },
  },
  {
    id: 'fal_idm',
    name: 'fal.ai GPU',
    model: 'IDM-VTON (SDXL + GarmentNet)',
    architecture: 'Dual UNet + IP-Adapter Cross-Attention',
    avgLatencySec: [11, 17],
    costPerRunUsd: 0.042,
    identityPreservation: 9.2,
    crossGenderQuality: 9.0,
    patternAndSheerFidelity: 9.3,
    recommendedUse: {
      en: 'Best open-weight diffusion quality for intricate embroidery, structured blazers, and crisp fabric weaves.',
      ar: 'أفضل نموذج مفتوح الوزن للتطريز الدقيق والجاكيتات المهيكلة وتفاصيل نسيج القماش.',
    },
  },
  {
    id: 'fal_leffa',
    name: 'fal.ai GPU',
    model: 'Leffa (Learning Flow Fields)',
    architecture: 'Attention-Guided Target Flow Virtual Try-On',
    avgLatencySec: [12, 16],
    costPerRunUsd: 0.036,
    identityPreservation: 9.1,
    crossGenderQuality: 8.9,
    patternAndSheerFidelity: 9.4,
    recommendedUse: {
      en: 'Excels at preserving fine stripes, logos, and sheer/layered textiles under complex arm poses.',
      ar: 'يتفوّق في حفظ النقوش الدقيقة والشعارات والأقمشة الشفافة أو متعددة الطبقات مع وضعيات الأيدي الصعبة.',
    },
  },
  {
    id: 'replicate_catvton',
    name: 'Replicate GPU',
    model: 'CatVTON',
    architecture: 'Lightweight Spatial Concatenation Diffusion (8GB VRAM)',
    avgLatencySec: [13, 21],
    costPerRunUsd: 0.025,
    identityPreservation: 8.8,
    crossGenderQuality: 8.7,
    patternAndSheerFidelity: 8.6,
    recommendedUse: {
      en: 'Most cost-efficient option for high-volume scaling or self-hosted L4/A10G GPU clusters.',
      ar: 'الخيار الأقل تكلفة للتوسّع عالي الحجم أو التشغيل على خوادم GPU خاصة منخفضة الذاكرة.',
    },
  },
  {
    id: 'ootd',
    name: 'Self-Hosted Reference',
    model: 'OOTDiffusion (HD / DC)',
    architecture: 'Outfitting Fusion UNet (Half & Full Body)',
    avgLatencySec: [16, 26],
    costPerRunUsd: 0.032,
    identityPreservation: 8.5,
    crossGenderQuality: 8.4,
    patternAndSheerFidelity: 8.4,
    recommendedUse: {
      en: 'Solid open baseline for dresses/full-body, though IDM-VTON and Leffa outperform it on crossed arms.',
      ar: 'مرجع مفتوح جيد للفساتين والأطقم، لكن IDM-VTON و Leffa يتفوقان عليه في الأيدي المتقاطعة.',
    },
  },
];

export const PIPELINE_STAGES: Array<{
  id: PipelineStageId;
  progress: number;
  labelEn: string;
  labelAr: string;
}> = [
  {
    id: 'person_analysis',
    progress: 18,
    labelEn: 'Person & Pose Parsing',
    labelAr: 'تحليل الشخص والوضعية',
  },
  {
    id: 'garment_analysis',
    progress: 38,
    labelEn: 'Garment Extraction',
    labelAr: 'استخراج وتحليل الملابس',
  },
  {
    id: 'mask_planning',
    progress: 56,
    labelEn: 'Smart Mask & Fit Plan',
    labelAr: 'بناء القناع وتكييف المقاس',
  },
  {
    id: 'synthesis',
    progress: 82,
    labelEn: 'Diffusion VTON Synthesis',
    labelAr: 'التركيب بالذكاء الاصطناعي',
  },
  {
    id: 'post_process',
    progress: 100,
    labelEn: 'Refinement & Provenance',
    labelAr: 'تحسين الجودة والتوثيق',
  },
];

export function validateImageDimensions(
  width: number,
  height: number,
  byteLength: number,
  role: 'person' | 'garment',
  locale: Locale = 'en'
): ImageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const megapixels = Number(((width * height) / 1_000_000).toFixed(2));
  const aspectRatio = height > 0 ? Number((width / height).toFixed(2)) : 0;

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    errors.push(
      locale === 'ar'
        ? 'تعذر قراءة أبعاد الصورة. تأكد من رفع ملف PNG أو JPG أو WebP صالح.'
        : 'Unable to read image dimensions. Please upload a valid PNG, JPG, or WebP file.'
    );
    return { valid: false, warnings, errors, width: 0, height: 0, megapixels: 0, aspectRatio: 0 };
  }

  if (byteLength > 15 * 1024 * 1024) {
    errors.push(
      locale === 'ar'
        ? 'حجم الصورة يتجاوز الحد الأقصى (15 ميجابايت).'
        : 'Image file size exceeds the 15 MB limit.'
    );
  }

  if (width < 320 || height < 320) {
    errors.push(
      locale === 'ar'
        ? `الدقة منخفضة جداً (${width}×${height}). الحد الأدنى الموصى به 320×320 بكسل.`
        : `Resolution is too low (${width}×${height}). Minimum required is 320×320 px.`
    );
  } else if (width < 512 || height < 640) {
    warnings.push(
      locale === 'ar'
        ? 'الدقة مقبولة، لكن دقة 768×1024 أو أعلى تعطي تفاصيل نسيج ووجه أدق.'
        : 'Acceptable resolution, though 768×1024 px or higher yields sharper fabric & face detail.'
    );
  }

  if (role === 'person' && aspectRatio > 1.35) {
    warnings.push(
      locale === 'ar'
        ? 'يُفضّل استخدام صورة عمودية (3:4) يظهر فيها الشخص بوضوح في المنتصف.'
        : 'Portrait framing (3:4) with the subject centered produces the cleanest full-torso drape.'
    );
  }

  if (aspectRatio < 0.35 || aspectRatio > 2.8) {
    warnings.push(
      locale === 'ar'
        ? 'نسبة الأبعاد غير اعتيادية؛ سيتم قص الإطار ذكياً للحفاظ على تناسق المقاس.'
        : 'Unusual aspect ratio detected; smart framing will normalize proportions during fitting.'
    );
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
    width,
    height,
    megapixels,
    aspectRatio,
  };
}

export function mapCategoryToFashn(
  category: Exclude<GarmentCategory, 'auto'>
): 'tops' | 'bottoms' | 'one-pieces' {
  switch (category) {
    case 'lower':
      return 'bottoms';
    case 'dress_abaya':
    case 'suit_full':
      return 'one-pieces';
    case 'upper':
    case 'jacket_layer':
    default:
      return 'tops';
  }
}

export function mapCategoryToIdmVton(
  category: Exclude<GarmentCategory, 'auto'>
): 'upper_body' | 'lower_body' | 'dresses' {
  switch (category) {
    case 'lower':
      return 'lower_body';
    case 'dress_abaya':
    case 'suit_full':
      return 'dresses';
    case 'upper':
    case 'jacket_layer':
    default:
      return 'upper_body';
  }
}

export function mapFreeTryOnCategory(raw: string | undefined): GarmentCategory {
  const normalized = (raw ?? '').trim().toLowerCase();
  switch (normalized) {
    case 'upper':
      return 'upper';
    case 'lower':
      return 'lower';
    case 'dress':
    case 'dress_abaya':
      return 'dress_abaya';
    case 'full':
    case 'suit_full':
      return 'suit_full';
    case 'jacket_layer':
      return 'jacket_layer';
    case 'auto':
    default:
      return 'auto';
  }
}

export function sanitizeCustomPrompt(raw: string | undefined, maxLen = 400): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export interface RetryConfig {
  attempt: number;
  numInferenceSteps: number;
  guidanceScale: number;
  segmentationFree: boolean;
  garmentPhotoType: 'auto' | 'flat-lay' | 'model';
}

export function buildRetryParams(
  attempt: number,
  fit: FitPreference,
  backgroundComplexity: 'clean' | 'moderate' | 'busy'
): RetryConfig {
  if (attempt <= 1) {
    return {
      attempt: 1,
      numInferenceSteps: 40,
      guidanceScale: fit === 'oversized' ? 2.2 : 2.5,
      segmentationFree: true,
      garmentPhotoType: backgroundComplexity === 'clean' ? 'flat-lay' : 'auto',
    };
  }

  // Fallback attempt: increase denoising steps slightly, disable segmentation-free to enforce crisp mask boundary
  return {
    attempt: 2,
    numInferenceSteps: 48,
    guidanceScale: 2.0,
    segmentationFree: false,
    garmentPhotoType: 'auto',
  };
}

export interface CostScaleEstimate {
  monthlyRuns: number;
  providerId: EngineSpec['id'];
  monthlyInferenceCostUsd: number;
  monthlyStorageAndBandwidthUsd: number;
  totalMonthlyUsd: number;
  costPerTryOnUsd: number;
  recommendedTierEn: string;
  recommendedTierAr: string;
}

export function estimateScaleCost(
  monthlyRuns: number,
  providerId: EngineSpec['id'] = 'fashn'
): CostScaleEstimate {
  const safeRuns = Math.max(0, Math.round(monthlyRuns));
  const spec = ENGINE_COMPARISON.find((e) => e.id === providerId) ?? ENGINE_COMPARISON[0];
  const volumeDiscount = safeRuns >= 100_000 ? 0.78 : safeRuns >= 25_000 ? 0.88 : 1.0;

  const monthlyInferenceCostUsd = Number(
    (safeRuns * spec.costPerRunUsd * volumeDiscount).toFixed(2)
  );
  // Cloudflare R2 (zero egress) + compressed 1080p JPEG/PNG ephemeral storage (~2MB avg)
  const monthlyStorageAndBandwidthUsd = Number(((safeRuns / 1000) * 0.45).toFixed(2));
  const totalMonthlyUsd = Number(
    (monthlyInferenceCostUsd + monthlyStorageAndBandwidthUsd).toFixed(2)
  );
  const costPerTryOnUsd =
    safeRuns > 0 ? Number((totalMonthlyUsd / safeRuns).toFixed(4)) : spec.costPerRunUsd;

  let recommendedTierEn = 'Serverless API + Single Redis Queue (0 idle GPU cost)';
  let recommendedTierAr = 'واجهات GPU سحابية عند الطلب + طابور Redis واحد (بدون تكلفة خمول)';
  if (safeRuns >= 25_000 && safeRuns < 100_000) {
    recommendedTierEn = 'Autoscaling Modal/fal.ai L40S Workers (Warm Pool) + Cloudflare R2';
    recommendedTierAr = 'عُقد GPU متوسعة تلقائياً (L40S) مع تخزين Cloudflare R2 بدون رسوم سحب';
  } else if (safeRuns >= 100_000) {
    recommendedTierEn = 'Dedicated A100/H100 Spot + Reserved Cluster with TensorRT-compiled CatVTON/IDM-VTON';
    recommendedTierAr = 'عنقود GPU مخصص (A100/H100) مع تسريع TensorRT لنماذج CatVTON و IDM-VTON';
  }

  return {
    monthlyRuns: safeRuns,
    providerId: spec.id,
    monthlyInferenceCostUsd,
    monthlyStorageAndBandwidthUsd,
    totalMonthlyUsd,
    costPerTryOnUsd,
    recommendedTierEn,
    recommendedTierAr,
  };
}

export type Locale = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';

export type GarmentCategory =
  | 'auto'
  | 'upper'
  | 'lower'
  | 'dress_abaya'
  | 'suit_full'
  | 'jacket_layer';

export type FitPreference = 'slim' | 'regular' | 'oversized' | 'tailored';

export type EngineProviderId =
  | 'auto'
  | 'fashn'
  | 'fal_idm'
  | 'fal_leffa'
  | 'replicate_catvton';

export type PipelineStageId =
  | 'person_analysis'
  | 'garment_analysis'
  | 'mask_planning'
  | 'synthesis'
  | 'post_process';

export interface ImageValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
  width: number;
  height: number;
  megapixels: number;
  aspectRatio: number;
}

export interface PersonAnalysisResult {
  personDetected: boolean;
  safetyCleared: boolean;
  safetyReason?: string;
  poseType: string;
  crossedArmsOrOcclusion: boolean;
  bodyBuild: string;
  estimatedSize: string;
  lightingTone: string;
  clarityScore: number;
  guidanceNote: string;
}

export interface GarmentAnalysisResult {
  garmentDetected: boolean;
  detectedCategory: Exclude<GarmentCategory, 'auto'>;
  garmentLabel: string;
  fabricType: string;
  hasEmbroideryOrPattern: boolean;
  isSheerOrTransparent: boolean;
  isMultiLayer: boolean;
  backgroundComplexity: 'clean' | 'moderate' | 'busy';
  dominantColors: string[];
  guidanceNote: string;
}

export interface MaskAndFitPlan {
  targetRegion: 'upper_body' | 'lower_body' | 'full_body' | 'outerwear_layer';
  crossGenderAdaptation: boolean;
  tailoringNotes: string;
  preservationZones: string[];
  recommendedSteps: number;
  segmentationFree: boolean;
}

export interface ProviderStatus {
  id: Exclude<EngineProviderId, 'auto'>;
  name: string;
  modelName: string;
  configured: boolean;
  avgLatencySec: number;
  costPerRunUsd: number;
  strengths: string[];
}

export interface TryOnResultPayload {
  id: string;
  createdAt: string;
  personImage: string;
  garmentImage: string;
  resultImage: string;
  category: Exclude<GarmentCategory, 'auto'>;
  fit: FitPreference;
  providerUsed: string;
  durationMs: number;
  provenanceEmbedded: boolean;
  personAnalysis: PersonAnalysisResult;
  garmentAnalysis: GarmentAnalysisResult;
  maskPlan: MaskAndFitPlan;
  usedFallbackAttempt: boolean;
}

export interface TryOnHistoryItem {
  id: string;
  createdAt: string;
  personImage: string;
  garmentImage: string;
  resultImage: string;
  garmentLabel: string;
  category: Exclude<GarmentCategory, 'auto'>;
  fit: FitPreference;
  providerUsed: string;
  durationMs: number;
}

export type SsePipelineEvent =
  | {
      type: 'stage';
      stage: PipelineStageId;
      progress: number;
      messageEn: string;
      messageAr: string;
      attempt: number;
    }
  | {
      type: 'analysis';
      personAnalysis?: PersonAnalysisResult;
      garmentAnalysis?: GarmentAnalysisResult;
      maskPlan?: MaskAndFitPlan;
    }
  | {
      type: 'retry';
      attempt: number;
      reasonEn: string;
      reasonAr: string;
    }
  | {
      type: 'complete';
      result: TryOnResultPayload;
    }
  | {
      type: 'error';
      code:
        | 'VALIDATION_ERROR'
        | 'SAFETY_POLICY_BLOCK'
        | 'VTON_GPU_PROVIDER_NOT_CONFIGURED'
        | 'UPSTREAM_SYNTHESIS_FAILED'
        | 'RATE_LIMITED';
      messageEn: string;
      messageAr: string;
      suggestionsEn: string[];
      suggestionsAr: string[];
      analysis?: {
        personAnalysis?: PersonAnalysisResult;
        garmentAnalysis?: GarmentAnalysisResult;
        maskPlan?: MaskAndFitPlan;
      };
    };

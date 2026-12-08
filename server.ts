import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  getProviderStatuses,
  purgeEphemeralSession,
  runVirtualTryOnPipeline,
} from './server/vtonPipeline';
import { embedAiProvenanceMetadata } from './server/provenance';
import { mapFreeTryOnCategory, sanitizeCustomPrompt } from './src/utils/vtonLogic';
import type { SsePipelineEvent, TryOnResultPayload } from './src/types/vton';

const app = express();
const PORT = 3000;

// Enforce strict body limit for base64 studio images
app.use(express.json({ limit: '28mb' }));

// Simple per-IP sliding window rate limiter for free-tier fairness
const rateHits = new Map<string, number[]>();
function checkRateLimit(ip: string, limitPerMin = 15): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= limitPerMin) {
    rateHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateHits.set(ip, recent);
  return true;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    cb(null, allowed.includes(file.mimetype));
  },
});

const tryOnRequestSchema = z.object({
  sessionId: z.string().min(6).max(128),
  personImage: z.string().min(10).max(20_000_000),
  garmentImage: z.string().min(10).max(20_000_000),
  category: z.enum(['auto', 'upper', 'lower', 'dress_abaya', 'suit_full', 'jacket_layer']).default('auto'),
  fit: z.enum(['slim', 'regular', 'oversized', 'tailored']).default('tailored'),
  provider: z.enum(['auto', 'fashn', 'fal_idm', 'fal_leffa', 'replicate_catvton']).default('auto'),
  freeMode: z.boolean().optional().default(true),
  customPrompt: z.string().max(400).optional().default(''),
  consentAccepted: z.literal(true),
});

const provenanceExportSchema = z.object({
  imageDataUri: z.string().min(20).max(22_000_000),
  provider: z.string().max(120).optional(),
  category: z.string().max(64).optional(),
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    ),
    providers: getProviderStatuses(),
  });
});

app.get('/api/providers', (_req, res) => {
  res.json({ providers: getProviderStatuses() });
});

app.post('/api/tryon', async (req, res) => {
  const clientIp = req.ip || 'local';
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'RATE_LIMITED',
      message: 'Too many fitting requests. Please wait a minute before trying again.',
    });
    return;
  }

  const parsed = tryOnRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Invalid try-on request or missing explicit image-processing consent.',
      issues: parsed.error.issues,
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const emit = (event: SsePipelineEvent) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  };

  try {
    await runVirtualTryOnPipeline(parsed.data, emit);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unexpected server error.';
    const isMissingGemini = rawMsg === 'GEMINI_API_KEY_MISSING';
    emit({
      type: 'error',
      code: isMissingGemini ? 'VTON_GPU_PROVIDER_NOT_CONFIGURED' : 'UPSTREAM_SYNTHESIS_FAILED',
      messageEn: isMissingGemini
        ? 'GEMINI_API_KEY is not configured in Settings > Secrets.'
        : rawMsg,
      messageAr: isMissingGemini
        ? 'مفتاح GEMINI_API_KEY غير مُعدّ في Settings > Secrets.'
        : rawMsg,
      suggestionsEn: [
        'Ensure GEMINI_API_KEY is active in Settings > Secrets.',
        'Check that uploaded images are valid PNG, JPG, or WebP files.',
      ],
      suggestionsAr: [
        'تأكد من تفعيل GEMINI_API_KEY في إعدادات الأسرار.',
        'تأكد من أن الصور المرفوعة بصيغة PNG أو JPG أو WebP صالحة.',
      ],
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// Multipart endpoint compatible with Free Try-On form uploads (person, garment, garment_type, prompt, free_mode)
app.post(
  '/api/free-tryon',
  upload.fields([
    { name: 'person', maxCount: 1 },
    { name: 'garment', maxCount: 1 },
  ]),
  async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many fitting requests. Please wait a minute before trying again.',
      });
      return;
    }

    const uploaded = req.files as Record<string, Express.Multer.File[]> | undefined;
    const personFile = uploaded?.person?.[0];
    const garmentFile = uploaded?.garment?.[0];

    if (!personFile || !garmentFile) {
      res.status(400).json({
        error: 'Both person and garment image files (PNG, JPG, WebP) under 10 MB are required.',
      });
      return;
    }

    const personMime = personFile.mimetype === 'image/jpg' ? 'image/jpeg' : personFile.mimetype;
    const garmentMime = garmentFile.mimetype === 'image/jpg' ? 'image/jpeg' : garmentFile.mimetype;
    const personImage = `data:${personMime};base64,${personFile.buffer.toString('base64')}`;
    const garmentImage = `data:${garmentMime};base64,${garmentFile.buffer.toString('base64')}`;

    const rawBody = (req.body ?? {}) as Record<string, unknown>;
    const garmentType = typeof rawBody.garment_type === 'string' ? rawBody.garment_type : 'auto';
    const customPrompt = sanitizeCustomPrompt(
      typeof rawBody.prompt === 'string' ? rawBody.prompt : ''
    );
    const freeMode = rawBody.free_mode !== '0' && rawBody.free_mode !== 'false';

    let finalResult: TryOnResultPayload | null = null;
    let errorMessage = '';
    let errorCode = '';

    try {
      await runVirtualTryOnPipeline(
        {
          sessionId: `free_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          personImage,
          garmentImage,
          category: mapFreeTryOnCategory(garmentType),
          fit: 'tailored',
          provider: 'auto',
          freeMode,
          customPrompt,
        },
        (evt) => {
          if (evt.type === 'complete') {
            finalResult = evt.result;
          } else if (evt.type === 'error') {
            errorMessage = evt.messageAr || evt.messageEn;
            errorCode = evt.code;
          }
        }
      );

      if (finalResult) {
        const payload = finalResult as TryOnResultPayload;
        res.json({
          image: payload.resultImage,
          provider: payload.providerUsed,
          durationMs: payload.durationMs,
        });
        return;
      }

      const status =
        errorCode === 'VALIDATION_ERROR' || errorCode === 'SAFETY_POLICY_BLOCK' ? 400 : 503;
      res.status(status).json({
        error: errorMessage || 'Virtual try-on synthesis could not complete.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(500).json({ error: msg });
    }
  }
);

app.post('/api/provenance/embed', (req, res) => {
  const parsed = provenanceExportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid image data URI.' });
    return;
  }
  const match = /^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/.exec(
    parsed.data.imageDataUri
  );
  if (!match) {
    res.status(400).json({ error: 'Only PNG and JPEG exports support embedded metadata.' });
    return;
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const rawBuffer = Buffer.from(match[2], 'base64');
  const embedded = embedAiProvenanceMetadata(rawBuffer, mimeType, {
    provider: parsed.data.provider || 'AI Virtual Try-On',
    category: parsed.data.category || 'apparel',
    exportedAt: new Date().toISOString(),
  });
  res.json({
    dataUri: `data:${mimeType};base64,${embedded.buffer.toString('base64')}`,
    embedded: embedded.embedded,
  });
});

app.delete('/api/session/purge', (req, res) => {
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
  const purgedCount = sessionId ? purgeEphemeralSession(sessionId) : 0;
  res.json({ ok: true, purgedCount });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Virtual Try-On server listening on http://localhost:${PORT}`);
  });
}

startServer();

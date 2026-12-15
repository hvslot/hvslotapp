import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), '.hvslot-uploads');
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_FOLDERS = new Set(['logos', 'catalog', 'attachments', 'general']);

const DEFAULT_R2_UPLOAD_URL = 'https://media.hvslot.com/upload';
const DEFAULT_R2_PUBLIC_BASE_URL = 'https://media.hvslot.com';

interface FirebaseAppletConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfigFile {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfigFile;
    return {
      ...parsed,
      firestoreDatabaseId:
        parsed.firestoreDatabaseId || 'ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663',
    };
  } catch {
    return {};
  }
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] })?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> })?.fields || {};
    const out: Record<string, unknown> = {};
    Object.entries(fields).forEach(([k, child]) => {
      out[k] = decodeFirestoreValue(child);
    });
    return out;
  }
  return undefined;
}

function maskContactForPublicTracker(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '****';
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    return `${(local || '').slice(0, 2)}***@${domain || '***'}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `***${digits.slice(-4)}`;
  }
  return '****';
}

function isPlaceholderR2(val: string): boolean {
  return (
    !val ||
    val.includes('YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev') ||
    val.includes('YOUR-R2-PUBLIC-OR-CUSTOM-DOMAIN')
  );
}

function getServerR2Config(): {
  uploadUrl: string;
  publicBaseUrl: string;
  configured: boolean;
} {
  const rawUpload = (
    process.env.R2_UPLOAD_URL ||
    process.env.VITE_R2_UPLOAD_URL ||
    process.env.VITE_R2_UPLOAD_WORKER_URL ||
    ''
  ).trim();
  const rawPublic = (
    process.env.R2_PUBLIC_BASE_URL ||
    process.env.VITE_R2_PUBLIC_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const uploadUrl = isPlaceholderR2(rawUpload) ? DEFAULT_R2_UPLOAD_URL : rawUpload;
  const publicBaseUrl = isPlaceholderR2(rawPublic) ? DEFAULT_R2_PUBLIC_BASE_URL : rawPublic;
  return {
    uploadUrl,
    publicBaseUrl,
    configured: Boolean(uploadUrl),
  };
}

function sanitizeSlug(raw: string): string {
  const clean = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'henryvoselects';
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'upload.bin').replace(/[^a-zA-Z0-9._-]+/g, '-');
  return (base || 'upload.bin').slice(0, 120);
}

function resolveRequestOrigin(req: Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https');
  const proto = protoHeader.split(',')[0].trim() || 'https';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`);
  const host = hostHeader.split(',')[0].trim();
  return `${proto}://${host}`;
}

async function startServer() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const app = express();
  app.set('trust proxy', true);
  const httpServer = http.createServer(app);

  // Serve fallback preview uploaded media files with clean caching headers
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: true,
    })
  );
  app.use('/uploads', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Uploaded preview file not found.' });
  });

  // Non-secret R2 endpoint & public base URL discovery (supports server env vars without VITE_ prefix)
  app.get('/api/r2-config', (_req: Request, res: Response) => {
    const cfg = getServerR2Config();
    res.status(200).json({
      configured: cfg.configured,
      r2UploadUrl: cfg.uploadUrl,
      r2PublicBaseUrl: cfg.publicBaseUrl,
    });
  });

  // Grounded Gemini 4 Hydrogen Live Chat Concierge endpoint
  app.post('/api/chat', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on this server.',
        });
        return;
      }

      const body = (req.body || {}) as {
        brandSlug?: string;
        brandName?: string;
        mode?: 'chat' | 'test_agent' | 'suggest_reply';
        skipGuestWrite?: boolean;
        businessInfo?: Record<string, unknown>;
        services?: Record<string, unknown>[];
        products?: Record<string, unknown>[];
        message?: string;
        guestName?: string;
        history?: { sender?: string; text?: string }[];
        lang?: string;
      };

      const chatMode =
        body.mode === 'test_agent' || body.mode === 'suggest_reply' ? body.mode : 'chat';
      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const langCode = ['en', 'vi', 'ko', 'ja'].includes(String(body.lang || ''))
        ? String(body.lang)
        : 'en';
      const langLabel =
        langCode === 'vi'
          ? 'Vietnamese'
          : langCode === 'ko'
            ? 'Korean'
            : langCode === 'ja'
              ? 'Japanese'
              : 'English';

      const brandName = String(body.brandName || body.brandSlug || 'HVSlot Partner').slice(0, 120);
      const info = body.businessInfo || {};
      const servicesList = Array.isArray(body.services)
        ? body.services
            .filter((s) => s && s.isActive !== false && s.stockStatus !== 'hidden')
            .slice(0, 30)
            .map((s) => ({
              refCode: s.refCode || s.id,
              name: s.name,
              category: s.category,
              durationMins: s.durationMins,
              priceVnd: s.priceVnd,
              stockStatus: s.stockStatus || 'available',
              variants: s.variants,
              description: s.description,
            }))
        : [];
      const productsList = Array.isArray(body.products)
        ? body.products
            .filter((p) => p && p.isActive !== false && p.stockStatus !== 'hidden')
            .slice(0, 30)
            .map((p) => ({
              refCode: p.refCode || p.id,
              name: p.name,
              category: p.category,
              partnerOrigin: p.partnerOrigin,
              basePriceVnd: p.basePriceVnd,
              stockStatus: p.stockStatus || 'available',
              spec1Label: p.spec1Label,
              spec1Opts: p.spec1Opts,
              spec2Label: p.spec2Label,
              spec2Opts: p.spec2Opts,
              variants: p.variants,
              description: p.description,
            }))
        : [];

      const historySummary = Array.isArray(body.history)
        ? body.history
            .slice(-8)
            .map((h) => `${h.sender === 'guest' ? 'Guest' : 'Concierge'}: ${String(h.text || '').slice(0, 400)}`)
            .join('\n')
        : '';

      const modeRoleInstruction =
        chatMode === 'suggest_reply'
          ? `Draft a ready-to-send reply from the human "${brandName}" team to the guest's latest message so staff can review and send it directly.`
          : chatMode === 'test_agent'
            ? `You are answering an admin sandbox test query as the live concierge assistant for "${brandName}" on HVSlot.`
            : `You are the polite, concise live concierge assistant for "${brandName}" on HVSlot.`;

      const systemInstruction = [
        modeRoleInstruction,
        `Reply strictly in ${langLabel}. Keep replies practical, warm, and concise (2-4 short sentences max).`,
        `Never invent prices, discounts, services, products, or hours that are not present in the Brand Grounding JSON below.`,
        `Key HVSlot rules: zero online prepayment or deposit required for standard bookings/COD pre-orders; guests pay upon arrival or Cash on Delivery (Vietnam COD); for international shipping or custom corporate sourcing, invite the guest to submit a Global Inquiry or connect with human staff.`,
        `Set shouldEscalate=true ONLY if the guest explicitly requests human staff/manager, reports an issue/complaint, asks for custom bulk/international pricing not listed, or asks a question the grounding data cannot confirm.`,
        `Provide 2 or 3 ultra-short suggested follow-up chips (<= 5 words each) in ${langLabel}.`,
        `Brand Grounding JSON:\n${JSON.stringify({
          brandName,
          hours: info.hours,
          location: info.location,
          districtOrArea: info.districtOrArea,
          whatsapp: info.whatsapp,
          phone: info.phone,
          email: info.email,
          shippingPolicyNote: info.shippingPolicyNote,
          trustPillars: info.trustPillars,
          faqs: info.faqs,
          services: servicesList,
          products: productsList,
        })}`,
      ].join('\n\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptContent = historySummary
        ? `Recent conversation:\n${historySummary}\n\nLatest guest message (${String(body.guestName || 'Guest')}): ${message}`
        : `Guest (${String(body.guestName || 'Guest')}) asks: ${message}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: `Concise grounded answer in ${langLabel}.`,
              },
              suggestedChips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `2-3 short follow-up prompt chips in ${langLabel}.`,
              },
              shouldEscalate: {
                type: Type.BOOLEAN,
                description: 'True when human staff follow-up is requested or needed.',
              },
            },
            required: ['reply', 'suggestedChips', 'shouldEscalate'],
          },
        },
      });

      const rawText = (response.text || '').trim();
      let parsed: { reply?: string; suggestedChips?: unknown[]; shouldEscalate?: boolean } = {};
      try {
        parsed = JSON.parse(rawText) as typeof parsed;
      } catch {
        parsed = { reply: rawText, suggestedChips: [], shouldEscalate: false };
      }

      const replyText = String(parsed.reply || '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const chips = Array.isArray(parsed.suggestedChips)
        ? parsed.suggestedChips
            .map((c) => String(c || '').trim().slice(0, 48))
            .filter(Boolean)
            .slice(0, 3)
        : [];

      res.status(200).json({
        reply: replyText.slice(0, 1200),
        suggestedChips: chips,
        shouldEscalate: Boolean(parsed.shouldEscalate),
        clientPersistBot: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Live concierge request failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Privacy-hardened booking status lookup (requires BOTH HVS-XXXXXX + last 4 phone digits)
  app.post('/api/track', express.json({ limit: '16kb' }), async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as { code?: string; phoneLast4?: string; brandSlug?: string };
      const code = String(body.code || '').trim().toUpperCase();
      const phoneLast4 = String(body.phoneLast4 || '').replace(/\D/g, '');
      const requestedBrand = body.brandSlug ? sanitizeSlug(String(body.brandSlug)) : '';

      if (!/^HVS-\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Enter a valid booking code (HVS-XXXXXX).' });
        return;
      }
      if (!/^\d{4}$/.test(phoneLast4)) {
        res.status(400).json({ error: 'Enter the last 4 digits of the booking phone or WhatsApp.' });
        return;
      }

      const fbCfg = loadFirebaseAppletConfig();
      if (!fbCfg.projectId || !fbCfg.firestoreDatabaseId) {
        res.status(503).json({ error: 'Firebase configuration unavailable on server.' });
        return;
      }

      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fbCfg.projectId
      )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents/bookings/${encodeURIComponent(
        code
      )}`;
      const headers: Record<string, string> = {};
      if (req.headers.authorization) {
        headers.Authorization = String(req.headers.authorization);
      }

      const fbRes = await fetch(restUrl, { headers });
      if (fbRes.status === 404) {
        res.status(404).json({ error: `Booking ${code} was not found.` });
        return;
      }
      if (!fbRes.ok) {
        res.status(fbRes.status).json({ error: 'Could not verify booking right now.' });
        return;
      }

      const docJson = (await fbRes.json()) as { fields?: Record<string, unknown> };
      const data: Record<string, unknown> = {};
      Object.entries(docJson.fields || {}).forEach(([k, val]) => {
        data[k] = decodeFirestoreValue(val);
      });

      if (requestedBrand && String(data.brandSlug || '') !== requestedBrand) {
        res.status(404).json({ error: `Booking ${code} does not belong to this brand.` });
        return;
      }

      const storedDigits = String(data.contact || '').replace(/\D/g, '');
      if (storedDigits.length < 4 || storedDigits.slice(-4) !== phoneLast4) {
        res.status(403).json({ error: 'Verification failed: phone last 4 digits do not match.' });
        return;
      }

      const fullGuestName = String(data.guestName || 'Guest').trim();
      const guestFirstName = fullGuestName.split(/\s+/)[0] || 'Guest';

      res.status(200).json({
        code: String(data.code || code),
        refCode: String(data.refCode || code),
        brandSlug: String(data.brandSlug || ''),
        guestFirstName,
        maskedContact: maskContactForPublicTracker(String(data.contact || '')),
        type: data.type === 'Pre-Order' ? 'Pre-Order' : 'Service',
        mode: data.mode || 'booking',
        item: String(data.item || ''),
        items: Array.isArray(data.items) ? data.items : undefined,
        estimatedTotal: typeof data.estimatedTotal === 'number' ? data.estimatedTotal : undefined,
        total: String(data.total || ''),
        datetime: String(data.datetime || ''),
        arrivalDate: data.arrivalDate ? String(data.arrivalDate) : undefined,
        arrivalTime: data.arrivalTime ? String(data.arrivalTime) : undefined,
        durationMins: typeof data.durationMins === 'number' ? data.durationMins : undefined,
        guestCount: typeof data.guestCount === 'number' ? data.guestCount : undefined,
        options: data.options ? String(data.options) : undefined,
        preferences: data.preferences ? String(data.preferences) : undefined,
        seatingArea: data.seatingArea ? String(data.seatingArea) : undefined,
        therapistOrRoom: data.therapistOrRoom ? String(data.therapistOrRoom) : undefined,
        treatmentPreference: data.treatmentPreference ? String(data.treatmentPreference) : undefined,
        fulfillmentMethod: data.fulfillmentMethod ? String(data.fulfillmentMethod) : undefined,
        unitWeight: data.unitWeight ? String(data.unitWeight) : undefined,
        productRefCode: data.productRefCode ? String(data.productRefCode) : undefined,
        source: data.source ? String(data.source) : undefined,
        sourceCode: data.sourceCode ? String(data.sourceCode) : undefined,
        thankYouNote: data.thankYouNote ? String(data.thankYouNote) : undefined,
        status: String(data.status || 'Pending'),
        visits: Number(data.visits || 1),
        reconfirmChannel: data.reconfirmChannel,
        confirmedTimeWindow: data.confirmedTimeWindow ? String(data.confirmedTimeWindow) : undefined,
        assignedStaff: data.assignedStaff ? String(data.assignedStaff) : undefined,
        assignedStationOrTable: data.assignedStationOrTable
          ? String(data.assignedStationOrTable)
          : undefined,
        messages: Array.isArray(data.messages) ? data.messages : [],
        attachments: Array.isArray(data.attachments) ? data.attachments : [],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Tracker lookup failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Multipart upload route: forwards to Cloudflare R2 Worker (media.hvslot.com/upload)
  // with Firebase Auth ID token, or falls back cleanly for zero-login guest preview attachments.
  app.post(
    '/api/upload',
    express.raw({ type: 'multipart/form-data', limit: '12mb' }),
    async (req: Request, res: Response) => {
      try {
        const contentType = req.headers['content-type'] || '';
        if (!contentType.includes('multipart/form-data') || !Buffer.isBuffer(req.body)) {
          res.status(400).json({ error: 'Expected multipart/form-data upload.' });
          return;
        }

        const formData = await new Response(new Uint8Array(req.body), {
          headers: { 'content-type': contentType },
        }).formData();

        const fileEntry = formData.get('file');
        if (!fileEntry || typeof fileEntry === 'string') {
          res.status(400).json({ error: 'No file found in upload payload.' });
          return;
        }

        if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
          res.status(413).json({ error: 'File exceeds the 10 MB limit.' });
          return;
        }

        const brandSlug = sanitizeSlug(String(formData.get('brandSlug') || 'henryvoselects'));
        const rawFolder = String(formData.get('folder') || 'general').trim();
        const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'general';
        const safeName = sanitizeFileName(fileEntry.name);
        const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
        const key = `${brandSlug}/${folder}/${uniqueName}`;

        const authHeader = String(req.headers.authorization || '').trim();
        const hasAuthHeader = authHeader.toLowerCase().startsWith('bearer ') && authHeader.length > 10;
        const allowGuestFallback = req.headers['x-hvslot-guest-upload'] === 'unauthenticated';

        const r2Cfg = getServerR2Config();
        if (r2Cfg.configured) {
          const buildForwardForm = () => {
            const fd = new FormData();
            fd.append('file', fileEntry, fileEntry.name);
            fd.append('brandSlug', brandSlug);
            fd.append('folder', folder);
            return fd;
          };

          const forwardHeaders: Record<string, string> = {};
          if (hasAuthHeader) {
            forwardHeaders.Authorization = authHeader;
          }

          const r2Res = await fetch(r2Cfg.uploadUrl, {
            method: 'POST',
            headers: forwardHeaders,
            body: buildForwardForm(),
          });

          // Support PUT /<key> workers if configured via env
          if (r2Res.status === 405) {
            const workerOrigin = new URL(r2Cfg.uploadUrl).origin;
            const putTarget = `${workerOrigin}/${key}`;
            const fileBytes = Buffer.from(await fileEntry.arrayBuffer());
            const putHeaders: Record<string, string> = {
              'Content-Type': fileEntry.type || 'application/octet-stream',
            };
            if (hasAuthHeader) {
              putHeaders.Authorization = authHeader;
            }
            const putRes = await fetch(putTarget, {
              method: 'PUT',
              headers: putHeaders,
              body: fileBytes,
            });
            const putText = await putRes.text().catch(() => '');
            if (!putRes.ok) {
              if ((putRes.status === 401 || putRes.status === 403) && !hasAuthHeader && allowGuestFallback) {
                // Fall through to zero-login guest preview storage below
              } else {
                res.status(putRes.status).json({
                  error: putText || `Cloudflare R2 Worker returned HTTP ${putRes.status}.`,
                });
                return;
              }
            } else {
              const resolvedUrl = r2Cfg.publicBaseUrl
                ? `${r2Cfg.publicBaseUrl}/${key}`
                : putTarget;
              res.status(200).json({
                filename: key,
                key,
                url: resolvedUrl,
                fileUrl: resolvedUrl,
                fileName: fileEntry.name,
                brandSlug,
                folder,
                workerMessage: putText || undefined,
              });
              return;
            }
          }

          if (r2Res.status !== 405) {
            const rawText = await r2Res.text().catch(() => '');
            let r2Body: {
              url?: string;
              fileUrl?: string;
              filename?: string;
              key?: string;
              error?: string;
              detail?: string;
              message?: string;
            } = {};
            try {
              r2Body = JSON.parse(rawText) as typeof r2Body;
            } catch {
              r2Body = {};
            }

            if (!r2Res.ok) {
              if ((r2Res.status === 401 || r2Res.status === 403) && !hasAuthHeader && allowGuestFallback) {
                // Fall through to zero-login guest preview storage below
              } else {
                res.status(r2Res.status).json({
                  error:
                    r2Body.error ||
                    r2Body.detail ||
                    r2Body.message ||
                    rawText ||
                    `Cloudflare R2 Worker returned HTTP ${r2Res.status}.`,
                });
                return;
              }
            } else {
              const returnedPath = String(r2Body.filename || r2Body.key || '')
                .trim()
                .replace(/^\/+/, '');
              const directUrl = (r2Body.url || r2Body.fileUrl || '').trim();
              const plainHttpText = /^https?:\/\/\S+$/i.test(rawText.trim()) ? rawText.trim() : '';
              const resolvedUrl =
                directUrl ||
                plainHttpText ||
                (returnedPath && r2Cfg.publicBaseUrl ? `${r2Cfg.publicBaseUrl}/${returnedPath}` : '');

              if (!resolvedUrl || !/^https?:\/\//i.test(resolvedUrl)) {
                res.status(502).json({
                  error: 'Upload endpoint did not return a valid public file URL.',
                });
                return;
              }

              res.status(200).json({
                ...r2Body,
                filename: returnedPath || r2Body.filename,
                key: returnedPath || key,
                url: resolvedUrl,
                fileUrl: resolvedUrl,
                fileName: fileEntry.name,
                brandSlug,
                folder,
              });
              return;
            }
          }
        }

        const destDir = path.join(UPLOADS_DIR, brandSlug, folder);
        fs.mkdirSync(destDir, { recursive: true });

        const buffer = Buffer.from(await fileEntry.arrayBuffer());
        fs.writeFileSync(path.join(destDir, uniqueName), buffer);

        const origin = resolveRequestOrigin(req);
        const url = `${origin}/uploads/${key}`;

        res.status(200).json({
          url,
          fileUrl: url,
          filename: key,
          key,
          fileName: fileEntry.name,
          brandSlug,
          folder,
          fallback: true,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload processing failed.';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Vite dev middleware vs production static build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HVSlot server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

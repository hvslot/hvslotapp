import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), '.hvslot-uploads');
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_FOLDERS = new Set(['logos', 'catalog', 'attachments', 'general']);

const DEFAULT_R2_UPLOAD_URL = 'https://media.hvslot.com/upload';
const DEFAULT_R2_PUBLIC_BASE_URL = 'https://media.hvslot.com';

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

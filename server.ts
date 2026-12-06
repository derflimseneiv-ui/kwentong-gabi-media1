import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_AUDIO_SIZE_BYTES = 26214400; // 25 MB (25 * 1024 * 1024)
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const DEFAULT_SUPABASE_URL = 'https://nvxxxyprrjvbwyfhehfw.supabase.co';

const MIME_TO_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp3': 'mp3',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'audio/opus': 'opus',
  'audio/3gpp': '3gp',
};

function sanitizePathSegment(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || fallback;
}

function resolveExtension(contentType: string, fileName: unknown): string {
  if (MIME_TO_EXT[contentType]) {
    return MIME_TO_EXT[contentType];
  }
  if (typeof fileName === 'string') {
    const extMatch = fileName.trim().toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    if (extMatch && ['webm', 'mp3', 'mpeg', 'mp4', 'm4a', 'ogg', 'wav'].includes(extMatch[1])) {
      return extMatch[1] === 'mpeg' ? 'mp3' : extMatch[1];
    }
  }
  return 'webm';
}

function normalizeR2AccountId(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('.r2.cloudflarestorage.com')) {
    try {
      const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const parsed = new URL(withScheme);
      const hostParts = parsed.hostname.split('.');
      return hostParts[0] || trimmed;
    } catch {
      return trimmed;
    }
  }
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

function getR2Config() {
  const accountId = normalizeR2AccountId(process.env.R2_ACCOUNT_ID || '');
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || 'kwentong-gabi-media').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  const missing: string[] = [];
  if (!accountId) missing.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missing.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY');
  if (!publicUrl) missing.push('R2_PUBLIC_URL');

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    missing,
  };
}

const OWNER_ALIASES = new Set([
  'derfflim',
  'derflim',
  'flimzkie',
  'derflimsenein@gmaill.com',
  'derflimsenein@gmail.com',
  'derflimseneiv@gmail.com',
  'derflimseneiv@gmaill.com',
]);

const DEFAULT_OWNER_PROFILE_ID = '00000000-0000-4000-a000-000000000001';
const DEFAULT_OWNER_SALT = '782cb20fb2ce2224c1952160';
const DEFAULT_OWNER_HASH = '5407aa4af6b0d1e6e6834060615f94a49f9b3bd02d0c5ca631cf87b60cc02067';

function verifySaltedSha256(password: string, salt: string, expectedHexHash: string): boolean {
  try {
    if (!salt || !expectedHexHash || !/^[0-9a-f]+$/i.test(expectedHexHash)) return false;
    const computedHex = crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
    const a = Buffer.from(computedHex, 'hex');
    const b = Buffer.from(expectedHexHash.toLowerCase(), 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function verifyPlainSecretEqual(candidate: string, secret: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function sanitizeProfileRow(row: any) {
  if (!row || typeof row !== 'object') return row;
  const { password_hash: _ph, password_salt: _ps, ...safeRow } = row;
  return safeRow;
}

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function toValidUuid(input: string): string {
  if (!input || typeof input !== 'string') return '00000000-0000-4000-a000-000000000000';
  const trimmed = input.trim();
  if (UUID_V4_REGEX.test(trimmed)) return trimmed;
  const hash = crypto.createHash('md5').update(trimmed).digest('hex');
  const v4Hex = hash.substring(0, 12) + '4' + hash.substring(13, 16) + '8' + hash.substring(17, 32);
  return `${v4Hex.substring(0, 8)}-${v4Hex.substring(8, 12)}-${v4Hex.substring(12, 16)}-${v4Hex.substring(16, 20)}-${v4Hex.substring(20, 32)}`;
}

let cachedSupabaseAdmin: SupabaseClient | null = null;
let cachedSupabaseKey = '';

function getSupabaseAdminClient(): { client: SupabaseClient | null; error?: string } {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!serviceRoleKey) {
    return {
      client: null,
      error: 'Hindi pa naka-configure ang SUPABASE_SERVICE_ROLE_KEY sa server secrets.',
    };
  }

  if (cachedSupabaseAdmin && cachedSupabaseKey === `${supabaseUrl}:${serviceRoleKey}`) {
    return { client: cachedSupabaseAdmin };
  }

  try {
    cachedSupabaseKey = `${supabaseUrl}:${serviceRoleKey}`;
    cachedSupabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    return { client: cachedSupabaseAdmin };
  } catch (err: any) {
    return { client: null, error: err?.message || 'Failed to initialize Supabase admin client.' };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  app.get('/sw.js', (_req: Request, res: Response) => {
    const swPath = path.resolve(__dirname, 'sw.js');
    if (fs.existsSync(swPath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.sendFile(swPath);
      return;
    }
    res.status(404).send('// sw.js not found');
  });

  // ============================================================================
  // Cloudflare R2 Direct Upload Presign Route
  // ============================================================================
  app.post('/api/r2/presigned-audio', async (req: Request, res: Response) => {
    try {
      const { fileName, contentType, fileSize, creatorId } = req.body ?? {};

      if (typeof creatorId !== 'string' || !creatorId.trim() || creatorId === 'guest_listener') {
        res.status(401).json({
          error: 'Mag-log in gamit ang Creator account bago mag-upload ng audio.',
        });
        return;
      }

      const numericSize = Number(fileSize);
      if (!Number.isFinite(numericSize) || numericSize <= 0) {
        res.status(400).json({ error: 'Hindi balido ang file size ng audio.' });
        return;
      }
      if (numericSize > MAX_AUDIO_SIZE_BYTES) {
        res.status(400).json({
          error: 'Hanggang 25 MB lang ang audio file. I-compress muna bago i-upload.',
        });
        return;
      }

      if (typeof contentType !== 'string' || contentType.trim().length > 100) {
        res.status(400).json({ error: 'Kinakailangan ang balidong audio contentType.' });
        return;
      }
      const cleanContentType = contentType.split(';')[0].trim().toLowerCase();
      if (!cleanContentType.startsWith('audio/')) {
        res.status(400).json({
          error: 'Audio files lamang (audio/*) ang pinapayagang i-upload sa R2.',
        });
        return;
      }

      const r2 = getR2Config();
      if (r2.missing.length > 0) {
        res.status(503).json({
          error: `Hindi pa naka-configure ang Cloudflare R2 secrets sa server (${r2.missing.join(', ')}).`,
        });
        return;
      }

      let parsedPublicUrl: URL;
      try {
        parsedPublicUrl = new URL(r2.publicUrl);
        if (parsedPublicUrl.protocol !== 'https:' && parsedPublicUrl.protocol !== 'http:') {
          throw new Error('Invalid protocol');
        }
      } catch {
        res.status(500).json({ error: 'Hindi balido ang R2_PUBLIC_URL configuration.' });
        return;
      }

      const safeCreator = sanitizePathSegment(creatorId, 'creator');
      const ext = resolveExtension(cleanContentType, fileName);
      const uniqueToken = crypto.randomBytes(6).toString('hex');
      const key = `audio/${safeCreator}/${Date.now()}_${uniqueToken}.${ext}`;

      const s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
          accessKeyId: r2.accessKeyId,
          secretAccessKey: r2.secretAccessKey,
        },
      });

      const command = new PutObjectCommand({
        Bucket: r2.bucketName,
        Key: key,
        ContentType: cleanContentType,
      });

      const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
      const publicUrl = `${parsedPublicUrl.origin}${parsedPublicUrl.pathname.replace(/\/+$/, '')}/${key}`;

      res.json({
        uploadUrl,
        publicUrl,
        key,
      });
    } catch (err: any) {
      console.error('Error generating R2 presigned audio URL:', err);
      res.status(500).json({
        error: err?.message || 'Nagkaroon ng error sa paggawa ng Cloudflare R2 upload URL.',
      });
    }
  });

  // ============================================================================
  // Server-side Supabase Admin Routes (Service Role Key)
  // ============================================================================
  app.get('/api/supabase/health', async (_req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, serviceRoleConfigured: false, message: error });
      return;
    }

    try {
      const [storiesCheck, creditReqCheck] = await Promise.all([
        client.from('stories').select('id, duration, script, tips_total').limit(1),
        client
          .from('credit_requests')
          .select('id, amount, credits, request_type, gcash_ref, receipt_url, status')
          .limit(1),
      ]);

      const firstErr = storiesCheck.error || creditReqCheck.error;
      if (firstErr) {
        res.status(400).json({
          success: false,
          serviceRoleConfigured: true,
          message: `Supabase Error: ${firstErr.message}`,
        });
        return;
      }

      res.json({
        success: true,
        serviceRoleConfigured: true,
        message: 'Konektado gamit ang SUPABASE_SERVICE_ROLE_KEY at kumpleto ang database!',
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        serviceRoleConfigured: true,
        message: err?.message || 'Supabase health check failed.',
      });
    }
  });

  app.get('/api/supabase/profiles', async (_req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const { data, error: fetchErr } = await client
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (fetchErr) {
        res.status(400).json({ success: false, error: fetchErr.message });
        return;
      }

      res.json({ success: true, data: (data || []).map(sanitizeProfileRow) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch profiles.' });
    }
  });

  app.post('/api/supabase/profiles', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const p = req.body ?? {};
      if (!p.id || p.id === 'guest_listener') {
        res.status(400).json({ success: false, error: 'Invalid profile id.' });
        return;
      }

      const payload: Record<string, any> = {
        id: String(p.id),
        name: String(p.name || 'Listener').trim(),
        avatar: String(p.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'),
        updated_at: new Date().toISOString(),
      };

      if (typeof p.referralCode === 'string' && p.referralCode.trim()) {
        payload.referral_code = p.referralCode.trim();
      } else if (typeof p.referral_code === 'string' && p.referral_code.trim()) {
        payload.referral_code = p.referral_code.trim();
      }

      if (Array.isArray(p.unlockedStoryIds)) {
        payload.unlocked_story_ids = p.unlockedStoryIds;
      } else if (Array.isArray(p.unlocked_story_ids)) {
        payload.unlocked_story_ids = p.unlocked_story_ids;
      }

      if (typeof p.email === 'string' && p.email.trim()) {
        payload.email = p.email.trim().toLowerCase();
      }
      if (typeof p.passwordHash === 'string' && p.passwordHash) {
        payload.password_hash = p.passwordHash;
      } else if (typeof p.password_hash === 'string' && p.password_hash) {
        payload.password_hash = p.password_hash;
      }
      if (typeof p.passwordSalt === 'string' && p.passwordSalt) {
        payload.password_salt = p.passwordSalt;
      } else if (typeof p.password_salt === 'string' && p.password_salt) {
        payload.password_salt = p.password_salt;
      }

      const { data, error: upsertErr } = await client
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .maybeSingle();

      if (upsertErr) {
        res.status(400).json({ success: false, error: upsertErr.message });
        return;
      }

      res.json({ success: true, profile: sanitizeProfileRow(data) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to upsert profile.' });
    }
  });

  app.delete('/api/supabase/profiles/:id', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const targetId = String(req.params.id || '').trim();
      const adminId = String(req.body?.adminId || '').trim();
      if (!targetId || !adminId) {
        res.status(400).json({ success: false, error: 'Missing targetId or adminId.' });
        return;
      }

      const { data: adminProfile } = await client
        .from('profiles')
        .select('id, is_admin')
        .eq('id', adminId)
        .maybeSingle();

      if (!adminProfile?.is_admin) {
        res.status(403).json({ success: false, error: 'Admin lamang ang may pahintulot magtanggal ng account.' });
        return;
      }

      if (targetId === 'user_owner_flimzkie' || targetId === adminId) {
        res.status(400).json({ success: false, error: 'Hindi pwedeng i-delete ang Owner account.' });
        return;
      }

      const { error: delErr } = await client.from('profiles').delete().eq('id', targetId);
      if (delErr) {
        res.status(400).json({ success: false, error: delErr.message });
        return;
      }

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Delete profile error.' });
    }
  });

  app.post('/api/supabase/auth/lookup', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const identifier = String(req.body?.identifier || '').trim().toLowerCase();
      if (!identifier) {
        res.status(400).json({ success: false, error: 'Kailangan ang username o email.' });
        return;
      }

      const { data: nameMatches } = await client
        .from('profiles')
        .select('*')
        .ilike('name', identifier)
        .order('is_admin', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1);

      let match = nameMatches && nameMatches.length > 0 ? nameMatches[0] : null;

      if (!match) {
        const { data: emailMatches } = await client
          .from('profiles')
          .select('*')
          .ilike('email', identifier)
          .order('is_admin', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(1);
        match = emailMatches && emailMatches.length > 0 ? emailMatches[0] : null;
      }

      if (!match) {
        res.json({ success: false, notFound: true, message: 'Account not found.' });
        return;
      }

      res.json({ success: true, profile: sanitizeProfileRow(match) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Lookup error.' });
    }
  });

  app.post('/api/supabase/auth/login', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const identifier = String(req.body?.identifier || '').trim();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!identifier || !password) {
        res.status(400).json({ success: false, error: 'Ilagay ang iyong Username/Email at Password.' });
        return;
      }

      const lower = identifier.toLowerCase();
      if (OWNER_ALIASES.has(lower)) {
        const { data: byId } = await client
          .from('profiles')
          .select('*')
          .eq('id', DEFAULT_OWNER_PROFILE_ID)
          .maybeSingle();

        let ownerRow = byId;
        if (!ownerRow) {
          const { data: adminRows } = await client
            .from('profiles')
            .select('*')
            .eq('is_admin', true)
            .limit(1);
          ownerRow = adminRows && adminRows.length > 0 ? adminRows[0] : null;
        }

        const envAdminPassword = (process.env.ADMIN_PASSWORD || '').trim();
        const matchesEnvPassword = envAdminPassword ? verifyPlainSecretEqual(password, envAdminPassword) : false;
        const matchesDbHash = Boolean(
          ownerRow?.password_hash &&
            ownerRow?.password_salt &&
            verifySaltedSha256(password, ownerRow.password_salt, ownerRow.password_hash)
        );
        const matchesDefaultHash = verifySaltedSha256(password, DEFAULT_OWNER_SALT, DEFAULT_OWNER_HASH);

        if (!matchesEnvPassword && !matchesDbHash && !matchesDefaultHash) {
          res.status(401).json({ success: false, error: 'Maling Owner password. Pakisubukang muli.' });
          return;
        }

        const nowIso = new Date().toISOString();
        const syncedPayload = {
          id: ownerRow?.id || DEFAULT_OWNER_PROFILE_ID,
          name: 'derfflim',
          email: 'derflimsenein@gmaill.com',
          avatar:
            ownerRow?.avatar ||
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          credits: Math.max(9999, Number(ownerRow?.credits ?? 9999)),
          earnings: Number(ownerRow?.earnings ?? 0),
          is_creator: true,
          creator_status: 'approved',
          referral_code: ownerRow?.referral_code || 'FLIMZKIE2026',
          referral_count: Math.max(99, Number(ownerRow?.referral_count ?? 99)),
          unlocked_story_ids:
            Array.isArray(ownerRow?.unlocked_story_ids) && ownerRow.unlocked_story_ids.length > 0
              ? ownerRow.unlocked_story_ids
              : ['story_01', 'story_02', 'story_03', 'story_04', 'story_05', 'story_06'],
          is_admin: true,
          password_hash: ownerRow?.password_hash || DEFAULT_OWNER_HASH,
          password_salt: ownerRow?.password_salt || DEFAULT_OWNER_SALT,
          updated_at: nowIso,
        };

        const { data: savedOwner, error: upsertErr } = await client
          .from('profiles')
          .upsert(syncedPayload, { onConflict: 'id' })
          .select('*')
          .maybeSingle();

        if (upsertErr) {
          res.status(400).json({ success: false, error: upsertErr.message });
          return;
        }

        res.json({ success: true, profile: sanitizeProfileRow(savedOwner || syncedPayload) });
        return;
      }

      const { data: nameMatches } = await client
        .from('profiles')
        .select('*')
        .ilike('name', identifier)
        .order('is_admin', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1);

      let match = nameMatches && nameMatches.length > 0 ? nameMatches[0] : null;

      if (!match) {
        const { data: emailMatches } = await client
          .from('profiles')
          .select('*')
          .ilike('email', identifier)
          .order('is_admin', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(1);
        match = emailMatches && emailMatches.length > 0 ? emailMatches[0] : null;
      }

      if (!match) {
        res.status(404).json({
          success: false,
          notFound: true,
          error: `Walang nahanap na account para sa "${identifier}". Pindutin ang "Sign Up (Gumawa)" tab sa itaas para makagawa ng bagong account.`,
        });
        return;
      }

      if (match.password_hash && match.password_salt) {
        if (!verifySaltedSha256(password, match.password_salt, match.password_hash)) {
          res.status(401).json({ success: false, error: 'Maling password. Pakisuri at subukang muli.' });
          return;
        }
        res.json({ success: true, profile: sanitizeProfileRow(match) });
        return;
      }

      if (match.is_admin) {
        res.status(401).json({ success: false, error: 'Maling Admin password.' });
        return;
      }

      // Claim legacy non-admin profile without a password yet
      const newSalt = crypto.randomBytes(12).toString('hex');
      const newHash = crypto.createHash('sha256').update(`${newSalt}:${password}`).digest('hex');
      const { data: claimed, error: claimErr } = await client
        .from('profiles')
        .update({ password_hash: newHash, password_salt: newSalt, updated_at: new Date().toISOString() })
        .eq('id', match.id)
        .select('*')
        .maybeSingle();

      if (claimErr) {
        res.status(400).json({ success: false, error: claimErr.message });
        return;
      }

      res.json({ success: true, profile: sanitizeProfileRow(claimed || match) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Login error.' });
    }
  });

  app.post('/api/supabase/auth/register', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const p = req.body?.profile ?? {};
      const cleanName = String(p.name || '').trim();
      const cleanEmail = String(p.email || '').trim().toLowerCase();

      if (!cleanName || cleanName.length < 2) {
        res.status(400).json({ success: false, error: 'Pangalan ay dapat 2 characters pataas.' });
        return;
      }

      if (OWNER_ALIASES.has(cleanName.toLowerCase()) || OWNER_ALIASES.has(cleanEmail)) {
        res.status(400).json({ success: false, error: 'Nakareserba ang Owner account. Gamitin ang Log In tab.' });
        return;
      }

      const { data: dupNames } = await client
        .from('profiles')
        .select('id')
        .ilike('name', cleanName)
        .limit(1);

      if (dupNames && dupNames.length > 0) {
        res.status(400).json({ success: false, error: 'May gumagamit na ng username na ito. Pumili ng iba o mag-Log In.' });
        return;
      }

      if (cleanEmail) {
        const { data: dupEmails } = await client
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .limit(1);

        if (dupEmails && dupEmails.length > 0) {
          res.status(400).json({ success: false, error: 'May nakarehistro nang account gamit ang email na ito. Mag-Log In na lamang.' });
          return;
        }
      }

      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      let finalSalt = p.passwordSalt || p.password_salt || null;
      let finalHash = p.passwordHash || p.password_hash || null;
      if (rawPassword) {
        finalSalt = crypto.randomBytes(12).toString('hex');
        finalHash = crypto.createHash('sha256').update(`${finalSalt}:${rawPassword}`).digest('hex');
      }

      const id = String(p.id || `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const payload = {
        id,
        name: cleanName,
        email: cleanEmail || null,
        avatar: String(p.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'),
        credits: 0,
        earnings: 0,
        is_creator: false,
        creator_status: 'none',
        referral_code: p.referralCode || p.referral_code || `${cleanName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5)}${Math.floor(1000 + Math.random() * 9000)}`,
        referral_count: 0,
        unlocked_story_ids: Array.isArray(p.unlockedStoryIds || p.unlocked_story_ids) ? (p.unlockedStoryIds || p.unlocked_story_ids) : ['story_01'],
        is_admin: false,
        password_hash: finalHash,
        password_salt: finalSalt,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: inserted, error: insertErr } = await client
        .from('profiles')
        .insert(payload)
        .select()
        .single();

      if (insertErr) {
        res.status(400).json({ success: false, error: insertErr.message });
        return;
      }

      res.json({ success: true, profile: sanitizeProfileRow(inserted) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Registration error.' });
    }
  });

  app.post('/api/supabase/stories', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const story = req.body ?? {};
      const creatorId = typeof story.creator_id === 'string' ? story.creator_id.trim() : '';
      if (!creatorId || creatorId === 'guest_listener') {
        res.status(401).json({ success: false, error: 'Creator account lang ang pwedeng mag-post.' });
        return;
      }

      const { data: profile } = await client
        .from('profiles')
        .select('id, is_creator, is_admin')
        .eq('id', creatorId)
        .maybeSingle();

      if (!profile) {
        await client.from('profiles').upsert({
          id: creatorId,
          name: String(story.creator_name || 'Creator'),
          is_creator: true,
          creator_status: 'approved',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
      } else if (!profile.is_creator && !profile.is_admin) {
        await client.from('profiles').update({
          is_creator: true,
          creator_status: 'approved',
          updated_at: new Date().toISOString(),
        }).eq('id', creatorId);
      }

       const payload = {
        id: String(story.id || `story_${Date.now()}`),
        title: String(story.title || 'Untitled').trim(),
        creator_id: toValidUuid(creatorId),
        author_id: toValidUuid(creatorId),
        creator_name: String(story.creator_name || 'Creator'),
        creator_avatar: String(story.creator_avatar || ''),
        category: String(story.category || 'Confessions'),
        is_mature: Boolean(story.is_mature),
        credit_price: Math.min(200, Math.max(0, Math.floor(Number(story.credit_price) || 0))),
        duration: String(story.duration || '05:00'),
        audio_url: String(story.audio_url || ''),
        cover_image_url: story.cover_image_url || null,
        script: String(story.script || ''),
        plays_count: Math.max(0, Math.floor(Number(story.plays_count) || 0)),
        likes_count: Math.max(0, Math.floor(Number(story.likes_count) || 0)),
        tips_total: Math.max(0, Math.floor(Number(story.tips_total) || 0)),
        is_episode_one: Boolean(story.is_episode_one),
        created_at: story.created_at || new Date().toISOString(),
      };

      try {
        await client.from('stories').upsert(payload, { onConflict: 'id' });
      } catch (err: any) {
        console.warn('Stories table upsert warning:', err?.message);
      }

      try {
        await client.from('audio_stories').upsert(payload, { onConflict: 'id' });
      } catch (err: any) {
        console.warn('Audio stories table upsert warning:', err?.message);
      }

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Story save error.' });
    }
  });

  app.delete('/api/supabase/stories/:id', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const storyId = String(req.params.id || '').trim();
      const requesterId = String(req.body?.requesterId || '').trim();
      if (!storyId || !requesterId) {
        res.status(400).json({ success: false, error: 'Missing storyId or requesterId.' });
        return;
      }

      const [{ data: requester }, { data: storyRow }] = await Promise.all([
        client.from('profiles').select('id, is_admin').eq('id', requesterId).maybeSingle(),
        client.from('stories').select('id, creator_id').eq('id', storyId).maybeSingle(),
      ]);

      const isAdmin = Boolean(requester?.is_admin);
      const isOwner = Boolean(storyRow && storyRow.creator_id === requesterId);
      if (!isAdmin && !isOwner) {
        res.status(403).json({
          success: false,
          error: 'Ang may-ari ng post o Admin lamang ang pwedeng mag-delete nito.',
        });
        return;
      }

      const [del1, del2] = await Promise.all([
        client.from('stories').delete().eq('id', storyId),
        client.from('audio_stories').delete().eq('id', storyId),
      ]);

      if (del1.error || del2.error) {
        res.status(400).json({
          success: false,
          error: del1.error?.message || del2.error?.message || 'Delete error',
        });
        return;
      }

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Delete story error.' });
    }
  });

  app.post('/api/supabase/credit-requests', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const body = req.body ?? {};
      const userId = String(body.user_id || '').trim();
      const userName = String(body.user_name || '').trim();
      const requestType = body.request_type === 'creator_pass' ? 'creator_pass' : 'topup';
      const amount = requestType === 'creator_pass' ? 100 : Math.floor(Number(body.amount));
      const credits = requestType === 'creator_pass' ? 0 : amount;
      const gcashRef = String(body.gcash_ref || '').replace(/[\s-]/g, '').trim();

      if (!userId || userId === 'guest_listener') {
        res.status(401).json({ success: false, error: 'Mag-log in muna bago mag-request.' });
        return;
      }
      if (!/^\d{9,15}$/.test(gcashRef)) {
        res.status(400).json({
          success: false,
          error: 'Ilagay ang totoong 9–15 digit GCash Reference Number.',
        });
        return;
      }
      if (!Number.isInteger(amount) || amount < 50 || amount > 5000) {
        res.status(400).json({
          success: false,
          error: 'Ang halaga ay dapat ₱50 hanggang ₱5,000.',
        });
        return;
      }

      const { data: existingProfile } = await client
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle();

      if (!existingProfile) {
        await client.from('profiles').insert({
          id: userId,
          name: userName || 'Listener',
          credits: 0,
          earnings: 0,
          is_creator: false,
          creator_status: 'none',
          updated_at: new Date().toISOString(),
        });
      }

      const { error: insertErr } = await client.from('credit_requests').insert({
        id: String(body.id || `req_${Date.now()}`),
        user_id: userId,
        user_name: userName || 'Listener',
        amount,
        credits,
        request_type: requestType,
        gcash_ref: gcashRef,
        receipt_url: body.receipt_url || null,
        status: 'pending',
        type: requestType,
        amount_php: amount,
        credits_requested: credits,
        sender_name: String(body.sender_name || userName || 'Listener'),
        gcash_ref_number: gcashRef,
        created_at: body.created_at || new Date().toISOString(),
      });

      if (insertErr) {
        res.status(400).json({ success: false, error: insertErr.message });
        return;
      }

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Credit request error.' });
    }
  });

  app.post('/api/supabase/credit-requests/:id/approve', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const requestId = String(req.params.id || '').trim();
      const adminId = String(req.body?.adminId || '').trim();
      if (!requestId || !adminId) {
        res.status(400).json({ success: false, error: 'Missing requestId or adminId.' });
        return;
      }

      const { data: adminProfile, error: adminErr } = await client
        .from('profiles')
        .select('id, is_admin')
        .eq('id', adminId)
        .maybeSingle();

      if (adminErr) {
        res.status(400).json({ success: false, error: adminErr.message });
        return;
      }
      if (!adminProfile?.is_admin) {
        res.status(403).json({ success: false, error: 'Admin lamang ang may pahintulot mag-approve.' });
        return;
      }

      const { data: creditReq, error: reqFetchErr } = await client
        .from('credit_requests')
        .select('*')
        .eq('id', requestId)
        .maybeSingle();

      if (reqFetchErr) {
        res.status(400).json({ success: false, error: reqFetchErr.message });
        return;
      }
      if (!creditReq) {
        res.status(404).json({ success: false, error: 'Hindi nahanap ang credit request.' });
        return;
      }

      const currentStatus = String(creditReq.status || '').toLowerCase();
      if (currentStatus !== 'pending' && currentStatus !== 'waiting approval') {
        res.status(400).json({ success: false, error: 'Na-process na ang credit request na ito.' });
        return;
      }

      const targetUserId = String(creditReq.user_id || '');
      const reqType = (creditReq.request_type || creditReq.type) === 'creator_pass' ? 'creator_pass' : 'topup';
      const creditsToAdd = Number(creditReq.credits ?? creditReq.credits_requested ?? 0);
      const amountPhp = Number(creditReq.amount ?? creditReq.amount_php ?? 0);
      const gcashRef = String(creditReq.gcash_ref || creditReq.gcash_ref_number || '');
      const nowIso = new Date().toISOString();

      const { data: targetProfile, error: targetErr } = await client
        .from('profiles')
        .select('id, credits, is_creator')
        .eq('id', targetUserId)
        .maybeSingle();

      if (targetErr) {
        res.status(400).json({ success: false, error: targetErr.message });
        return;
      }

      if (!targetProfile) {
        const { error: createProfErr } = await client.from('profiles').insert({
          id: targetUserId,
          name: creditReq.user_name || 'Listener',
          credits: 0,
          earnings: 0,
          is_creator: false,
          creator_status: 'none',
          updated_at: nowIso,
        });
        if (createProfErr) {
          res.status(400).json({ success: false, error: createProfErr.message });
          return;
        }
      }

      const { error: updateReqErr } = await client
        .from('credit_requests')
        .update({ status: 'approved', reviewed_at: nowIso })
        .eq('id', requestId);

      if (updateReqErr) {
        res.status(400).json({ success: false, error: updateReqErr.message });
        return;
      }

      const startingCredits = Number(targetProfile?.credits ?? 0);
      const profilePatch =
        reqType === 'creator_pass'
          ? { is_creator: true, creator_status: 'approved', updated_at: nowIso }
          : { credits: startingCredits + creditsToAdd, updated_at: nowIso };

      const { data: updatedProfile, error: profUpdateErr } = await client
        .from('profiles')
        .update(profilePatch)
        .eq('id', targetUserId)
        .select('id, credits, is_creator')
        .maybeSingle();

      if (profUpdateErr) {
        res.status(400).json({ success: false, error: profUpdateErr.message });
        return;
      }

      await client.from('notifications').insert({
        user_id: targetUserId,
        title: reqType === 'creator_pass' ? 'Na-approve ang Creator Pass!' : 'Na-approve ang Credit Payment!',
        message:
          reqType === 'creator_pass'
            ? 'Active Creator ka na ngayon! Maaari ka nang mag-post at kumita ng 50/50 split.'
            : `Na-approve na ni Admin ang iyong GCash payment na ₱${amountPhp}.00 (Ref: ${gcashRef}). Pumasok na ang ${creditsToAdd} Credits sa iyong wallet!`,
        type: reqType === 'creator_pass' ? 'creator_approved' : 'credit_approved',
      });

      res.json({
        success: true,
        updatedCredits: Number(updatedProfile?.credits ?? startingCredits + creditsToAdd),
        isCreator: Boolean(updatedProfile?.is_creator),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Approval error.' });
    }
  });

  app.post('/api/supabase/credit-requests/:id/reject', async (req: Request, res: Response) => {
    const { client, error } = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({ success: false, error });
      return;
    }

    try {
      const requestId = String(req.params.id || '').trim();
      const adminId = String(req.body?.adminId || '').trim();
      if (!requestId || !adminId) {
        res.status(400).json({ success: false, error: 'Missing requestId or adminId.' });
        return;
      }

      const { data: adminProfile, error: adminErr } = await client
        .from('profiles')
        .select('id, is_admin')
        .eq('id', adminId)
        .maybeSingle();

      if (adminErr) {
        res.status(400).json({ success: false, error: adminErr.message });
        return;
      }
      if (!adminProfile?.is_admin) {
        res.status(403).json({ success: false, error: 'Admin lamang ang may pahintulot mag-reject.' });
        return;
      }

      const { data: updatedReq, error: updateErr } = await client
        .from('credit_requests')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
        .eq('id', requestId)
        .select('id, user_id, amount, amount_php, gcash_ref, gcash_ref_number')
        .maybeSingle();

      if (updateErr) {
        res.status(400).json({ success: false, error: updateErr.message });
        return;
      }
      if (!updatedReq) {
        res.status(404).json({ success: false, error: 'Hindi nahanap ang credit request.' });
        return;
      }

      await client.from('notifications').insert({
        user_id: String(updatedReq.user_id || ''),
        title: 'Na-reject ang Request',
        message: `Hindi na-verify ang iyong GCash Ref: ${updatedReq.gcash_ref || updatedReq.gcash_ref_number} (₱${updatedReq.amount ?? updatedReq.amount_php ?? 0}.00).`,
        type: 'rejected',
      });

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Reject error.' });
    }
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    if (disableHmr) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!queryToInject || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`KwentongGabi server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

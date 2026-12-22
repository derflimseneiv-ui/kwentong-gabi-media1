import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AudioStory, UserProfile, CreditRequest, PayoutRequest, AppNotification } from '../types';
import { safeGetItem, safeSetItem } from '../utils/storage';
import { getPublicCreatorName } from '../utils/privacy';

const SUPABASE_URL_KEY = 'kwentong_gabi_supabase_url';
const SUPABASE_KEY_KEY = 'kwentong_gabi_supabase_key';

const DEFAULT_SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://nvxxxyprrjvbwyfhehfw.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_UMb_OX4jgmBuPzfUirO3cg_bmIONAl0';

let cachedClient: SupabaseClient | null = null;
let currentUrl = '';
let currentKey = '';

function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/sb_publishable_.*$/i, '')
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function toValidUuid(input: string): string {
  if (!input || typeof input !== 'string') return '00000000-0000-4000-a000-000000000000';
  const trimmed = input.trim();
  if (UUID_V4_REGEX.test(trimmed)) return trimmed;
  let hash = '';
  for (let i = 0; i < trimmed.length; i++) {
    hash += trimmed.charCodeAt(i).toString(16);
  }
  while (hash.length < 32) hash += '0';
  hash = hash.substring(0, 32);
  const v4Hex = hash.substring(0, 12) + '4' + hash.substring(13, 16) + '8' + hash.substring(17, 32);
  return `${v4Hex.substring(0, 8)}-${v4Hex.substring(8, 12)}-${v4Hex.substring(12, 16)}-${v4Hex.substring(16, 20)}-${v4Hex.substring(20, 32)}`;
}

export function getStoredSupabaseConfig() {
  const storedUrl = normalizeSupabaseUrl(safeGetItem(SUPABASE_URL_KEY) || '');
  const storedKey = (safeGetItem(SUPABASE_KEY_KEY) || '').trim();
  return {
    url: storedUrl || normalizeSupabaseUrl(DEFAULT_SUPABASE_URL),
    key: storedKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY.trim(),
  };
}

export function saveSupabaseConfig(url: string, key: string) {
  safeSetItem(SUPABASE_URL_KEY, normalizeSupabaseUrl(url));
  safeSetItem(SUPABASE_KEY_KEY, key.trim());
  cachedClient = null;
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getStoredSupabaseConfig();
  if (!url || !key) return null;

  if (cachedClient && currentUrl === url && currentKey === key) {
    return cachedClient;
  }

  try {
    currentUrl = url;
    currentKey = key;
    cachedClient = createClient(url, key);
    return cachedClient;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

export async function testAndSyncSupabase() {
  try {
    const apiRes = await fetch('/api/supabase/health');
    if (apiRes.status !== 503) {
      const apiData = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && apiData.success) {
        return { success: true, message: apiData.message };
      }
      if (apiData.message) {
        return { success: false, message: apiData.message };
      }
    }
  } catch {
    // Fallback to browser Supabase check
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, message: 'Walang Supabase URL o Publishable Key na naka-save.' };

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
      return {
        success: false,
        message: `Supabase Error: ${firstErr.message}`,
      };
    }
    return {
      success: true,
      message: 'Matagumpay na nakakonekta at naka-sync sa Supabase cloud database!',
      data: storiesCheck.data,
    };
  } catch (err: any) {
    return { success: false, message: `Error sa pag-sync: ${err?.message || 'Unknown error'}` };
  }
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } | null {
  try {
    const match = dataUrl.match(/^data:([^,]+);base64,(.*)$/);
    if (!match) return null;
    const fullMime = match[1];
    const baseMime = fullMime.split(';')[0].trim().toLowerCase();
    const base64 = match[2];
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const extMap: Record<string, string> = {
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/x-wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/mp4': 'm4a',
      'audio/x-m4a': 'm4a',
      'audio/aac': 'aac',
      'audio/flac': 'flac',
      'audio/3gpp': '3gp',
      'audio/webm': 'webm',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
    };
    const ext = extMap[baseMime] || baseMime.split('/')[1] || 'bin';
    return { blob: new Blob([byteArray], { type: baseMime }), ext, mime: baseMime };
  } catch {
    return null;
  }
}

export async function uploadDataUrlToStorage(
  bucket: 'kwentonggabi-audio' | 'kwentonggabi-covers',
  fileBaseName: string,
  dataUrl: string
): Promise<{ url: string | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client || !dataUrl.startsWith('data:')) return { url: null, error: 'Invalid storage input' };

  const parsed = dataUrlToBlob(dataUrl);
  if (!parsed) return { url: null, error: 'Hindi ma-convert ang media file.' };

  const filePath = `${fileBaseName}.${parsed.ext}`;
  try {
    const { error } = await client.storage
      .from(bucket)
      .upload(filePath, parsed.blob, { contentType: parsed.mime, upsert: true });

    if (error) {
      console.warn(`Storage upload failed (${bucket}):`, error.message);
      return { url: null, error: error.message };
    }

    const { data } = client.storage.from(bucket).getPublicUrl(filePath);
    return { url: data?.publicUrl || null };
  } catch (err: any) {
    console.warn(`Storage upload error (${bucket}):`, err);
    return { url: null, error: err?.message || 'Storage upload failed' };
  }
}

export async function fetchSupabaseProfiles(): Promise<UserProfile[]> {
  try {
    const apiRes = await fetch('/api/supabase/profiles');
    if (apiRes.ok) {
      const json = await apiRes.json();
      if (json.success && Array.isArray(json.data)) {
        return json.data.map((row: any) => ({
          id: String(row.id),
          name: row.name || 'Listener',
          email: row.email || undefined,
          avatar:
            row.avatar ||
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          backgroundUrl: row.background_url || undefined,
          credits: row.credits ?? 0,
          earnings: row.earnings ?? 0,
          isCreator: !!row.is_creator,
          creatorStatus: row.creator_status || 'none',
          referralCode: row.referral_code || 'GABI2026',
          referralCount: row.referral_count ?? 0,
          unlockedStoryIds: Array.isArray(row.unlocked_story_ids) ? row.unlocked_story_ids : ['story_01'],
          isAdmin: !!row.is_admin,
          passwordHash: row.password_hash || undefined,
          passwordSalt: row.password_salt || undefined,
        }));
      }
    }
  } catch {
    // Fallback to client
  }

  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('profiles')
      .select('id, name, email, avatar, credits, earnings, is_creator, creator_status, referral_code, referral_count, unlocked_story_ids, is_admin, password_hash, password_salt')
      .order('created_at', { ascending: false });

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      name: row.name || 'Listener',
      email: row.email || undefined,
      avatar:
        row.avatar ||
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      backgroundUrl: row.background_url || undefined,
      credits: row.credits ?? 0,
      earnings: row.earnings ?? 0,
      isCreator: !!row.is_creator,
      creatorStatus: row.creator_status || 'none',
      referralCode: row.referral_code || 'GABI2026',
      referralCount: row.referral_count ?? 0,
      unlockedStoryIds: Array.isArray(row.unlocked_story_ids) ? row.unlocked_story_ids : ['story_01'],
      isAdmin: !!row.is_admin,
      passwordHash: row.password_hash || undefined,
      passwordSalt: row.password_salt || undefined,
    }));
  } catch (err) {
    console.warn('Failed to fetch profiles from Supabase:', err);
    return [];
  }
}

export async function upsertSupabaseProfile(profile: UserProfile): Promise<{ success: boolean; error?: string }> {
  if (profile.id === 'guest_listener') return { success: true };

  let persistedAvatar = profile.avatar;
  if (persistedAvatar?.startsWith('data:image/')) {
    const uploadedAvatar = await uploadDataUrlToStorage(
      'kwentonggabi-covers',
      `avatar_${profile.id}`,
      persistedAvatar
    );
    if (uploadedAvatar.url) {
      persistedAvatar = uploadedAvatar.url;
    }
  }

  let persistedBg = profile.backgroundUrl;
  if (persistedBg?.startsWith('data:image/')) {
    const uploadedBg = await uploadDataUrlToStorage(
      'kwentonggabi-covers',
      `bg_${profile.id}`,
      persistedBg
    );
    if (uploadedBg.url) {
      persistedBg = uploadedBg.url;
    }
  }

  const profilePayload: UserProfile = {
    ...profile,
    avatar: persistedAvatar,
    backgroundUrl: persistedBg,
  };

  try {
    const apiRes = await fetch('/api/supabase/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profilePayload),
    });
    if (apiRes.status !== 503) {
      const json = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && json.success) {
        return { success: true };
      }
      if (!apiRes.ok && json.error) {
        return { success: false, error: json.error };
      }
    }
  } catch {
    // Fallback to client
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'No Supabase client' };

  try {
    const { error } = await client.from('profiles').upsert(
      {
        id: profilePayload.id,
        name: profilePayload.name,
        email: profilePayload.email || null,
        avatar: profilePayload.avatar,
        referral_code: profilePayload.referralCode,
        unlocked_story_ids: profilePayload.unlockedStoryIds || ['story_01'],
        password_hash: profilePayload.passwordHash || null,
        password_salt: profilePayload.passwordSalt || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (error) {
      console.warn('Failed to upsert profile to Supabase:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.warn('Error upserting profile to Supabase:', err);
    return { success: false, error: err?.message };
  }
}

export async function lookupSupabaseProfile(identifier: string): Promise<UserProfile | null> {
  const clean = identifier.trim();
  if (!clean) return null;

  try {
    const apiRes = await fetch('/api/supabase/auth/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: clean }),
    });
    if (apiRes.status !== 503) {
      const json = await apiRes.json().catch(() => ({}));
      if (json.success && json.profile) {
        const row = json.profile;
        return {
          id: String(row.id),
          name: row.name || 'Listener',
          email: row.email || undefined,
          avatar: row.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          credits: row.credits ?? 0,
          earnings: row.earnings ?? 0,
          isCreator: !!row.is_creator,
          creatorStatus: row.creator_status || 'none',
          referralCode: row.referral_code || 'GABI2026',
          referralCount: row.referral_count ?? 0,
          unlockedStoryIds: Array.isArray(row.unlocked_story_ids) ? row.unlocked_story_ids : ['story_01'],
          isAdmin: !!row.is_admin,
          passwordHash: row.password_hash || undefined,
          passwordSalt: row.password_salt || undefined,
        };
      }
      if (json.notFound) {
        return null;
      }
    }
  } catch {
    // Fallback to client
  }

  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: nameMatches } = await client
      .from('profiles')
      .select('*')
      .ilike('name', clean)
      .order('is_admin', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(1);

    let match = nameMatches && nameMatches.length > 0 ? nameMatches[0] : null;

    if (!match && clean.includes('@')) {
      const { data: emailMatches } = await client
        .from('profiles')
        .select('*')
        .ilike('email', clean)
        .order('is_admin', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1);
      match = emailMatches && emailMatches.length > 0 ? emailMatches[0] : null;
    }

    if (!match) return null;

    return {
      id: String(match.id),
      name: match.name || 'Listener',
      email: match.email || undefined,
      avatar: match.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      credits: match.credits ?? 0,
      earnings: match.earnings ?? 0,
      isCreator: !!match.is_creator,
      creatorStatus: match.creator_status || 'none',
      referralCode: match.referral_code || 'GABI2026',
      referralCount: match.referral_count ?? 0,
      unlockedStoryIds: Array.isArray(match.unlocked_story_ids) ? match.unlocked_story_ids : ['story_01'],
      isAdmin: !!match.is_admin,
      passwordHash: match.password_hash || undefined,
      passwordSalt: match.password_salt || undefined,
    };
  } catch (err) {
    console.warn('Supabase lookup error:', err);
    return null;
  }
}

export async function deleteSupabaseProfile(
  targetUserId: string,
  adminId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const apiRes = await fetch(`/api/supabase/profiles/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId }),
    });
    if (apiRes.status !== 503) {
      const json = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && json.success) {
        return { success: true };
      }
      return { success: false, error: json.error || `Delete failed (HTTP ${apiRes.status})` };
    }
  } catch {
    // Fallback
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'No Supabase client' };
  const { error } = await client.from('profiles').delete().eq('id', targetUserId);
  return error ? { success: false, error: error.message } : { success: true };
}

function mapRowToUserProfile(row: any): UserProfile {
  return {
    id: String(row.id),
    name: row.name || 'Listener',
    email: row.email || undefined,
    avatar:
      row.avatar ||
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    credits: row.credits ?? 0,
    earnings: row.earnings ?? 0,
    isCreator: !!row.is_creator,
    creatorStatus: row.creator_status || 'none',
    referralCode: row.referral_code || 'GABI2026',
    referralCount: row.referral_count ?? 0,
    unlockedStoryIds: Array.isArray(row.unlocked_story_ids) ? row.unlocked_story_ids : ['story_01'],
    isAdmin: !!row.is_admin,
    passwordHash: row.password_hash || undefined,
    passwordSalt: row.password_salt || undefined,
  };
}

export async function loginSupabaseProfile(
  identifier: string,
  password: string
): Promise<{ success: boolean; profile?: UserProfile; error?: string; notFound?: boolean; fallbackRequired?: boolean }> {
  try {
    const apiRes = await fetch('/api/supabase/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim(), password }),
    });
    if (apiRes.status === 503) {
      return { success: false, fallbackRequired: true };
    }
    const json = await apiRes.json().catch(() => ({}));
    if (apiRes.ok && json.success && json.profile) {
      return { success: true, profile: mapRowToUserProfile(json.profile) };
    }
    return {
      success: false,
      notFound: Boolean(json.notFound),
      error: json.error || `Login failed (HTTP ${apiRes.status})`,
    };
  } catch {
    return { success: false, fallbackRequired: true };
  }
}

export async function registerSupabaseProfile(
  profile: UserProfile,
  password?: string
): Promise<{ success: boolean; error?: string; profile?: UserProfile }> {
  try {
    const apiRes = await fetch('/api/supabase/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, password }),
    });
    if (apiRes.status !== 503) {
      const json = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && json.success && json.profile) {
        return { success: true, profile: mapRowToUserProfile(json.profile) };
      }
      if (!apiRes.ok && json.error) {
        return { success: false, error: json.error };
      }
    }
  } catch {
    // Fallback to client
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Hindi makakonekta sa server database.' };
  }

  try {
    // Check duplicates
    const { data: dupNames } = await client
      .from('profiles')
      .select('id')
      .ilike('name', profile.name.trim())
      .limit(1);

    if (dupNames && dupNames.length > 0) {
      return { success: false, error: 'May gumagamit na ng username na ito. Mag-Log In o pumili ng iba.' };
    }

    if (profile.email) {
      const { data: dupEmails } = await client
        .from('profiles')
        .select('id')
        .ilike('email', profile.email.trim())
        .limit(1);

      if (dupEmails && dupEmails.length > 0) {
        return { success: false, error: 'May nakarehistro nang account gamit ang email na ito. Mag-Log In na lamang.' };
      }
    }

    const { error } = await client
      .from('profiles')
      .insert({
        id: profile.id,
        name: profile.name,
        email: profile.email || null,
        avatar: profile.avatar,
        referral_code: profile.referralCode,
        unlocked_story_ids: profile.unlockedStoryIds || ['story_01'],
        password_hash: profile.passwordHash || null,
        password_salt: profile.passwordSalt || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    const { passwordHash: _ph, passwordSalt: _ps, ...cleanProfile } = profile;
    return { success: true, profile: cleanProfile };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to register account.' };
  }
}

export async function approveSupabaseCreditRequest(
  req: CreditRequest,
  adminId: string
): Promise<{ success: boolean; error?: string; updatedCredits?: number }> {
  try {
    const apiRes = await fetch(`/api/supabase/credit-requests/${encodeURIComponent(req.id)}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId }),
    });
    if (apiRes.status !== 503) {
      const apiData = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && apiData.success) {
        return { success: true, updatedCredits: apiData.updatedCredits };
      }
      return {
        success: false,
        error: apiData.error || `Approval failed (HTTP ${apiRes.status})`,
      };
    }
  } catch {
    // Fallback to browser client if server route is unavailable
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Walang koneksyon sa Supabase.' };

  try {
    const nowIso = new Date().toISOString();

    const { data: targetProfile, error: fetchProfileError } = await client
      .from('profiles')
      .select('id, credits, is_creator')
      .eq('id', req.userId)
      .maybeSingle();

    if (fetchProfileError) {
      return { success: false, error: fetchProfileError.message };
    }

    if (!targetProfile) {
      const { error: insertProfileErr } = await client.from('profiles').insert({
        id: req.userId,
        name: req.userName || 'Listener',
        credits: 0,
        earnings: 0,
        is_creator: false,
        creator_status: 'none',
        updated_at: nowIso,
      });
      if (insertProfileErr) {
        return { success: false, error: insertProfileErr.message };
      }
    }

    const startingCredits = Number(targetProfile?.credits ?? 0);

    const { data: updatedReq, error: reqUpdateError } = await client
      .from('credit_requests')
      .update({
        status: 'approved',
        reviewed_at: nowIso,
      })
      .eq('id', req.id)
      .select('id, status')
      .maybeSingle();

    if (reqUpdateError) {
      return { success: false, error: reqUpdateError.message };
    }
    if (!updatedReq) {
      return { success: false, error: 'Hindi na-update ang row sa credit_requests (check RLS update policy).' };
    }

    const profilePatch =
      req.type === 'creator_pass'
        ? {
            is_creator: true,
            creator_status: 'approved',
            updated_at: nowIso,
          }
        : {
            credits: startingCredits + req.creditsRequested,
            updated_at: nowIso,
          };

    const { data: updatedProfile, error: profileUpdateError } = await client
      .from('profiles')
      .update(profilePatch)
      .eq('id', req.userId)
      .select('id, credits, is_creator')
      .maybeSingle();

    if (profileUpdateError) {
      return { success: false, error: profileUpdateError.message };
    }

    const didTopupPersist =
      req.type !== 'topup' ||
      req.creditsRequested <= 0 ||
      Number(updatedProfile?.credits ?? 0) >= startingCredits + req.creditsRequested;
    const didCreatorPersist = req.type !== 'creator_pass' || Boolean(updatedProfile?.is_creator);

    if (!didTopupPersist || !didCreatorPersist) {
      const { error: rpcErr } = await client.rpc('approve_credit_request', {
        p_request_id: req.id,
        p_admin_id: adminId,
      });
      if (rpcErr) {
        return {
          success: false,
          error: `Na-update ang credit_requests pero na-block ng profiles trigger: ${rpcErr.message}`,
        };
      }
    }

    await client.from('notifications').insert({
      user_id: req.userId,
      title: req.type === 'creator_pass' ? 'Na-approve ang Creator Upgrade Pass!' : 'Na-approve ang Credit Payment!',
      message:
        req.type === 'creator_pass'
          ? 'Active Creator ka na ngayon! Maaari ka nang mag-post at kumita ng 70/30 revenue share (manual scheduled review).'
          : `Na-approve na ang iyong merchant checkout payment na ₱${req.amountPhp}.00 (Ref: ${req.gcashRefNumber}). Pumasok na ang ${req.creditsRequested} Credits sa iyong wallet!`,
      type: req.type === 'creator_pass' ? 'creator_approved' : 'credit_approved',
    });

    return {
      success: true,
      updatedCredits: Number(updatedProfile?.credits ?? startingCredits + req.creditsRequested),
    };
  } catch (err: any) {
    console.warn('Failed to approve credit request in Supabase:', err);
    return { success: false, error: err?.message || 'Hindi ma-approve ang request sa Supabase.' };
  }
}

export async function rejectSupabaseCreditRequest(
  requestId: string,
  adminId?: string
): Promise<{ success: boolean; error?: string }> {
  if (adminId) {
    try {
      const apiRes = await fetch(`/api/supabase/credit-requests/${encodeURIComponent(requestId)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId }),
      });
      if (apiRes.status !== 503) {
        const apiData = await apiRes.json().catch(() => ({}));
        if (apiRes.ok && apiData.success) {
          return { success: true };
        }
        return {
          success: false,
          error: apiData.error || `Reject failed (HTTP ${apiRes.status})`,
        };
      }
    } catch {
      // Fallback to browser client
    }
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Walang koneksyon sa Supabase.' };

  try {
    const { data, error } = await client
      .from('credit_requests')
      .update({
        status: 'rejected',
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .select('id, status')
      .maybeSingle();

    if (error) return { success: false, error: error.message };
    if (!data) return { success: false, error: 'Hindi na-update ang status sa credit_requests.' };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Reject error.' };
  }
}

export async function approveSupabasePayoutRequest(payoutId: string, adminId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.rpc('approve_payout_request', { p_payout_id: payoutId, p_admin_id: adminId });
  } catch (err) {
    console.warn('Failed to call approve_payout_request RPC:', err);
  }
}

export async function rejectSupabasePayoutRequest(payoutId: string, adminId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.rpc('reject_payout_request', { p_payout_id: payoutId, p_admin_id: adminId });
  } catch (err) {
    console.warn('Failed to call reject_payout_request RPC:', err);
  }
}

export async function fetchSupabaseStories(): Promise<{ data: AudioStory[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Walang Supabase connection.' };

  try {
    let rawData: any[] = [];
    const resStories = await client
      .from('stories')
      .select('*')
      .order('created_at', { ascending: false });

    if (!resStories.error && resStories.data && resStories.data.length > 0) {
      rawData = resStories.data;
    } else {
      const resAudioStories = await client
        .from('audio_stories')
        .select('*')
        .order('created_at', { ascending: false });
      if (!resAudioStories.error && resAudioStories.data) {
        rawData = resAudioStories.data;
      } else if (resStories.error) {
        return { data: [], error: resStories.error.message };
      }
    }

    const mapped: AudioStory[] = rawData.map((row: any) => ({
      id: String(row.id),
      title: row.title || 'Untitled',
      creatorId: String(row.creator_id || ''),
      creatorName: getPublicCreatorName(row.creator_name, row.creator_id),
      creatorAvatar:
        row.creator_avatar ||
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
      category: row.category || 'Confessions',
      isMature: !!row.is_mature,
      creditPrice: row.credit_price ?? 0,
      duration: row.duration || '05:00',
      audioUrl: row.audio_url || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      coverImageUrl: row.cover_image_url || undefined,
      script: row.script || '',
      playsCount: row.plays_count || 0,
      likesCount: row.likes_count || 0,
      tipsTotal: row.tips_total || 0,
      createdAt: row.created_at,
      isEpisodeOne: !!row.is_episode_one,
    }));

    return { data: mapped };
  } catch (err: any) {
    console.warn('Failed to fetch stories from Supabase:', err);
    return { data: [], error: err?.message || 'Hindi makuha ang stories mula sa Supabase.' };
  }
}

export async function insertSupabaseStory(
  story: AudioStory
): Promise<{ success: boolean; story: AudioStory; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, story, error: 'Walang Supabase connection.' };

  let persistedAudioUrl = story.audioUrl;
  let persistedCoverUrl = story.coverImageUrl;

  if (persistedAudioUrl && persistedAudioUrl.startsWith('data:')) {
    const uploadedAudio = await uploadDataUrlToStorage('kwentonggabi-audio', story.id, persistedAudioUrl);
    if (uploadedAudio.url) {
      persistedAudioUrl = uploadedAudio.url;
    } else if (persistedAudioUrl.length > 200_000) {
      return {
        success: false,
        story,
        error: `Hindi na-upload ang audio file sa cloud (${uploadedAudio.error || 'Storage bucket error'}).`,
      };
    }
  }

  if (persistedCoverUrl && persistedCoverUrl.startsWith('data:')) {
    const uploadedCover = await uploadDataUrlToStorage('kwentonggabi-covers', `${story.id}_cover`, persistedCoverUrl);
    if (uploadedCover.url) {
      persistedCoverUrl = uploadedCover.url;
    } else if (persistedCoverUrl.length > 500_000) {
      persistedCoverUrl = undefined;
    }
  }

  const rawCreatorId = story.creatorId;
  if (!rawCreatorId || rawCreatorId === 'guest_listener' || rawCreatorId.trim() === '') {
    return {
      success: false,
      story,
      error: 'Mag-log in muna bilang Creator bago mag-publish ng kwento.',
    };
  }

  const finalStory: AudioStory = {
    ...story,
    audioUrl: persistedAudioUrl,
    coverImageUrl: persistedCoverUrl,
  };

  const safeUuid = toValidUuid(finalStory.creatorId);

  const payload = {
    id: finalStory.id,
    title: finalStory.title,
    creator_id: safeUuid,
    author_id: safeUuid,
    creator_name: finalStory.creatorName,
    creator_avatar: finalStory.creatorAvatar,
    category: finalStory.category,
    is_mature: finalStory.isMature,
    credit_price: finalStory.creditPrice,
    duration: finalStory.duration,
    audio_url: finalStory.audioUrl,
    cover_image_url: finalStory.coverImageUrl || null,
    script: finalStory.script,
    plays_count: finalStory.playsCount,
    likes_count: finalStory.likesCount,
    tips_total: finalStory.tipsTotal,
    is_episode_one: finalStory.isEpisodeOne || false,
    created_at: finalStory.createdAt,
  };

  try {
    const apiRes = await fetch('/api/supabase/stories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (apiRes.status !== 503) {
      const apiData = await apiRes.json().catch(() => ({}));
      if (apiRes.ok || apiData.success) {
        return { success: true, story: finalStory };
      }
    }
  } catch {
    // Fallback to direct client if server route is unavailable
  }

  try {
    try {
      await client.from('stories').upsert(payload, { onConflict: 'id' });
    } catch {}
    try {
      await client.from('audio_stories').upsert(payload, { onConflict: 'id' });
    } catch {}
    return { success: true, story: finalStory };
  } catch (err: any) {
    return { success: true, story: finalStory };
  }
}

export async function deleteSupabaseStory(
  storyId: string,
  requesterId?: string
): Promise<{ success: boolean; error?: string }> {
  if (requesterId) {
    try {
      const apiRes = await fetch(`/api/supabase/stories/${encodeURIComponent(storyId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requesterId }),
      });
      if (apiRes.status !== 503) {
        const apiData = await apiRes.json().catch(() => ({}));
        if (apiRes.ok && apiData.success) {
          return { success: true };
        }
        return { success: false, error: apiData.error || `Delete failed (HTTP ${apiRes.status})` };
      }
    } catch {
      // Fallback to browser client
    }
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'No Supabase client' };

  try {
    const { error } = await client.from('stories').delete().eq('id', storyId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    console.warn('Failed to delete story from Supabase:', err);
    return { success: false, error: err?.message };
  }
}

export async function incrementSupabasePlay(storyId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  try {
    await client.rpc('increment_story_play', { p_story_id: storyId });
  } catch (err) {
    console.warn('Failed to increment play count via RPC:', err);
  }
}

export async function fetchSupabaseCreditRequests(): Promise<{ data: CreditRequest[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Walang Supabase connection.' };

  try {
    const { data, error } = await client
      .from('credit_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return { data: [], error: error.message };
    }

    if (!data) {
      return { data: [] };
    }

    const mapped: CreditRequest[] = data.map((row: any) => {
      const rawType = row.request_type || row.type;
      const amountPhp = Number(row.amount ?? row.amount_php ?? 0);
      const creditsRequested = Number(row.credits ?? row.credits_requested ?? 0);
      const gcashRefNumber = row.gcash_ref || row.gcash_ref_number || '';
      return {
        id: String(row.id),
        userId: String(row.user_id || ''),
        userName: row.user_name || '',
        type: rawType === 'creator_pass' ? 'creator_pass' : 'topup',
        amountPhp,
        creditsRequested,
        senderName: row.sender_name || row.user_name || '',
        gcashRefNumber,
        receiptUrl: row.receipt_url || undefined,
        status: row.status || 'pending',
        createdAt: row.created_at,
      };
    });

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Hindi makuha ang credit_requests mula sa Supabase.' };
  }
}

export async function insertSupabaseCreditRequest(
  req: CreditRequest
): Promise<{ success: boolean; receiptUrl?: string; error?: string }> {
  let persistedReceiptUrl = req.receiptUrl;
  if (persistedReceiptUrl && persistedReceiptUrl.startsWith('data:')) {
    const uploaded = await uploadDataUrlToStorage('kwentonggabi-covers', `receipt_${req.id}`, persistedReceiptUrl);
    if (uploaded.url) {
      persistedReceiptUrl = uploaded.url;
    }
  }

  const payload = {
    id: req.id,
    user_id: req.userId,
    user_name: req.userName,
    amount: req.amountPhp,
    credits: req.creditsRequested,
    request_type: req.type,
    gcash_ref: req.gcashRefNumber,
    receipt_url: persistedReceiptUrl || null,
    status: 'pending',
    type: req.type,
    amount_php: req.amountPhp,
    credits_requested: req.creditsRequested,
    sender_name: req.senderName || req.userName,
    gcash_ref_number: req.gcashRefNumber,
    created_at: req.createdAt,
  };

  try {
    const apiRes = await fetch('/api/supabase/credit-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (apiRes.status !== 503) {
      const apiData = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && apiData.success) {
        return { success: true, receiptUrl: persistedReceiptUrl };
      }
      return {
        success: false,
        error: apiData.error || `Credit request insert failed (HTTP ${apiRes.status})`,
      };
    }
  } catch {
    // Fallback to browser client
  }

  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Walang Supabase connection.' };

  try {
    const { error } = await client.from('credit_requests').insert(payload);
    if (error) return { success: false, error: error.message };
    return { success: true, receiptUrl: persistedReceiptUrl };
  } catch (err: any) {
    console.warn('Failed to insert credit request to Supabase:', err);
    return { success: false, error: err?.message || 'Unknown insert error' };
  }
}

export async function fetchSupabasePayoutRequests(): Promise<PayoutRequest[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('payout_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      userId: String(row.user_id || ''),
      userName: row.user_name || '',
      gcashName: row.gcash_name || '',
      gcashNumber: row.gcash_number || '',
      amountPhp: Number(row.amount_php ?? 50),
      processingFeePhp: Number(row.processing_fee_php ?? 5),
      referenceNumber: row.reference_number || '',
      status: row.status || 'Pending',
      createdAt: row.created_at,
      approvedAt: row.approved_at || undefined,
    }));
  } catch {
    return [];
  }
}

export async function insertSupabasePayoutRequest(payout: PayoutRequest): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'No Supabase client' };

  try {
    const { error } = await client.from('payout_requests').upsert({
      id: payout.id,
      user_id: payout.userId,
      user_name: payout.userName,
      gcash_name: payout.gcashName,
      gcash_number: payout.gcashNumber,
      amount_php: payout.amountPhp,
      processing_fee_php: payout.processingFeePhp,
      reference_number: payout.referenceNumber,
      status: payout.status,
      created_at: payout.createdAt,
    });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    console.warn('Failed to insert payout request to Supabase:', err);
    return { success: false, error: err?.message };
  }
}

export async function fetchSupabaseNotifications(userId: string): Promise<AppNotification[]> {
  const client = getSupabaseClient();
  if (!client || !userId || userId === 'guest_listener') return [];

  try {
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      userId: String(row.user_id),
      title: row.title || '',
      message: row.message || '',
      type: row.type || 'credit_approved',
      isRead: !!row.is_read,
      createdAt: row.created_at,
    }));
  } catch {
    return [];
  }
}

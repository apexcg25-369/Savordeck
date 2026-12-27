import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { ColorPalette, Recipe, RecipeBook } from '../types/recipe';
import type { GroceryItem } from '../store/useRecipeStore';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const MASTER_ADMIN_EMAILS = ['apexcg25@gmail.com', 'pinnacleconsulting432@gmail.com'];

export function isMasterAdminEmail(email?: string | null): boolean {
  return Boolean(email && MASTER_ADMIN_EMAILS.includes(email.trim().toLowerCase()));
}

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}

export async function getCurrentUser(): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function getAccessToken(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signInWithPassword(email: string, password: string): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data.user ?? null;
}

export async function signUpWithPassword(email: string, password: string): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
  return data.user ?? null;
}

export interface ServerEntitlement {
  ok: boolean;
  enforced: boolean;
  isPro: boolean;
  accessTier: 'free' | 'pro' | 'vip' | 'admin';
  pullsUsed: number;
  freeLimit: number;
}

export async function fetchServerEntitlement(endpointUrl: string): Promise<ServerEntitlement | null> {
  try {
    const token = await getAccessToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(endpointUrl, { headers });
    if (!res.ok) return null;
    return (await res.json()) as ServerEntitlement;
  } catch {
    return null;
  }
}

export async function sendMagicLink(email: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const { error } = await sb.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const cleanEmail = email.trim();
  const cleanToken = token.trim().replace(/\s+/g, '');
  let res = await sb.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: 'email' });
  if (res.error) {
    res = await sb.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: 'signup' });
  }
  if (res.error) throw res.error;
  return res.data.user ?? null;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: window.location.origin,
  });
  if (error) throw error;
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export async function signOutCloud(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function pushVaultToCloud(payload: {
  books: RecipeBook[];
  recipes: Recipe[];
  groceries: GroceryItem[];
  palette: ColorPalette;
  isPro: boolean;
}): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Cloud sync is not configured yet.');
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in first to sync your recipes.');

  const now = new Date().toISOString();
  const { error: vaultErr } = await sb.from('savordeck_vaults').upsert({
    user_id: user.id,
    books: payload.books,
    recipes: payload.recipes,
    groceries: payload.groceries,
    updated_at: now,
  });
  if (vaultErr) throw vaultErr;

  await sb.from('savordeck_profiles').upsert({
    user_id: user.id,
    email: user.email || '',
    palette: payload.palette,
    is_pro: payload.isPro,
    updated_at: now,
  });
}

export async function pullVaultFromCloud(): Promise<{
  books: RecipeBook[];
  recipes: Recipe[];
  groceries: GroceryItem[];
  isPro?: boolean;
  palette?: ColorPalette;
} | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const user = await getCurrentUser();
  if (!user) return null;

  const { data: vault } = await sb
    .from('savordeck_vaults')
    .select('books, recipes, groceries')
    .eq('user_id', user.id)
    .maybeSingle();

  const { data: profile } = await sb
    .from('savordeck_profiles')
    .select('is_pro, palette')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!vault) return null;
  return {
    books: Array.isArray(vault.books) ? (vault.books as RecipeBook[]) : [],
    recipes: Array.isArray(vault.recipes) ? (vault.recipes as Recipe[]) : [],
    groceries: Array.isArray(vault.groceries) ? (vault.groceries as GroceryItem[]) : [],
    isPro: typeof profile?.is_pro === 'boolean' ? profile.is_pro : undefined,
    palette: profile?.palette as ColorPalette | undefined,
  };
}

export async function deleteCloudAccountData(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.rpc('delete_my_savordeck_data');
  await sb.auth.signOut();
}

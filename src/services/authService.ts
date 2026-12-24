import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { apiFetch } from '@/lib/apiClient';
import type { AppSession } from '@/types/domain';

export interface LoginResult {
  token: string | null;
  session: AppSession;
}

/**
 * Auth adapter behind a single interface:
 * Uses Supabase Edge Functions when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set,
 * otherwise calls our Express scrypt-hashed auth API.
 */
export const authService = {
  async login(phone: string, pin: string): Promise<LoginResult> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('login', {
        body: { phone, pin },
      });
      if (error || !data?.session) {
        throw new Error(error?.message || 'Invalid phone number or PIN.');
      }
      if (data.session.access_token && data.session.refresh_token) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      }
      const p = data.profile as {
        id: string;
        school_id: string;
        full_name: string;
        display_id: string;
      };
      return {
        token: data.session.access_token ?? null,
        session: {
          userId: p.id,
          schoolId: p.school_id,
          fullName: p.full_name,
          phone,
          code: p.display_id,
          roles: ['teacher'],
          activeRole: 'teacher',
          activeSection: 'secondary',
          initials: p.full_name
            .split(' ')
            .map((part) => part[0] || '')
            .join('')
            .slice(0, 2)
            .toUpperCase(),
        },
      };
    }

    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, pin }),
    });
    const json = (await res.json().catch(() => null)) as {
      token?: string;
      session?: AppSession;
      error?: string;
    } | null;
    if (!res.ok || !json?.session || !json?.token) {
      throw new Error(json?.error || 'Invalid phone number or PIN.');
    }
    return { token: json.token, session: json.session };
  },

  async startActivation(phone: string): Promise<{ sent: boolean; configured: boolean; demoCode?: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('activate-start', { body: { phone } });
      if (error) throw new Error(error.message || 'Could not send verification code.');
      return data as { sent: boolean; configured: boolean };
    }
    const res = await fetch('/api/whatsapp/send-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    const json = (await res.json().catch(() => null)) as {
      sent?: boolean;
      configured?: boolean;
      demoCode?: string;
      error?: string;
    } | null;
    if (!res.ok) throw new Error(json?.error || 'Could not send verification code.');
    return {
      sent: Boolean(json?.sent),
      configured: Boolean(json?.configured),
      demoCode: json?.demoCode,
    };
  },

  async verifyCode(phone: string, code: string): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('activate-verify', {
        body: { phone, code },
      });
      if (error || !data?.verified) throw new Error(error?.message || 'Invalid verification code.');
      return true;
    }
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code }),
    });
    const json = (await res.json().catch(() => null)) as { verified?: boolean; error?: string } | null;
    if (!res.ok || !json?.verified) throw new Error(json?.error || 'Invalid verification code.');
    return true;
  },

  async setPin(phone: string, pin: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.functions.invoke('set-pin', { body: { phone, pin } });
      if (error) throw new Error(error.message || 'Could not update your PIN.');
      return;
    }
    const res = await fetch('/api/auth/set-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, pin }),
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok || !json?.ok) throw new Error(json?.error || 'Could not update your PIN.');
  },
};

import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase';

export interface AdminSession {
  userId: string;
  email: string;
  isLocalCofounder?: boolean;
}

const COFOUNDER_SESSION_STORAGE_KEY = 'homeboys_cofounder_admin_session_v1';
const COFOUNDER_ADMIN_SESSION: AdminSession = {
  userId: 'cofounder-admin',
  email: 'admin',
  isLocalCofounder: true,
};

const authListeners = new Set<(session: AdminSession | null) => void>();

function readCofounderSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(COFOUNDER_SESSION_STORAGE_KEY) === '1'
      ? COFOUNDER_ADMIN_SESSION
      : null;
  } catch {
    return null;
  }
}

function writeCofounderSession(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.localStorage.setItem(COFOUNDER_SESSION_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(COFOUNDER_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

function notifyAuthListeners(session: AdminSession | null): void {
  authListeners.forEach((listener) => listener(session));
}

function mapSession(session: Session | null): AdminSession | null {
  if (!session?.user) return null;
  return {
    userId: session.user.id,
    email: session.user.email ?? 'Studio Admin',
  };
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (!error) {
      const supabaseSession = mapSession(data.session);
      if (supabaseSession) return supabaseSession;
    } else if (!readCofounderSession()) {
      throw new Error(error.message);
    }
  }

  return readCofounderSession();
}

export function subscribeAdminAuth(
  onChange: (session: AdminSession | null) => void,
): () => void {
  authListeners.add(onChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== COFOUNDER_SESSION_STORAGE_KEY) return;
    void getAdminSession()
      .then((nextSession) => onChange(nextSession))
      .catch(() => onChange(readCofounderSession()));
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  let unsubscribeSupabase: (() => void) | null = null;
  if (isSupabaseConfigured && supabase) {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const mapped = mapSession(nextSession);
      if (mapped) {
        writeCofounderSession(false);
        onChange(mapped);
        return;
      }

      if (event === 'SIGNED_OUT') {
        writeCofounderSession(false);
        onChange(null);
        return;
      }

      onChange(readCofounderSession());
    });
    unsubscribeSupabase = () => subscription.unsubscribe();
  }

  return () => {
    authListeners.delete(onChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
    unsubscribeSupabase?.();
  };
}

export async function signInAdmin(
  identifier: string,
  password: string,
): Promise<AdminSession> {
  const cleanIdentifier = identifier.trim();
  const cleanPassword = password;

  if (!cleanIdentifier) {
    throw new Error('Enter your studio email or username.');
  }

  if (cleanIdentifier.toLowerCase() === 'admin') {
    if (cleanPassword !== 'admin') {
      throw new Error('Invalid password for admin.');
    }
    writeCofounderSession(true);
    notifyAuthListeners(COFOUNDER_ADMIN_SESSION);
    return COFOUNDER_ADMIN_SESSION;
  }

  if (!cleanIdentifier.includes('@')) {
    throw new Error('Enter a valid studio email address or "admin".');
  }
  if (!cleanPassword) {
    throw new Error('Enter your password.');
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanIdentifier,
    password: cleanPassword,
  });

  if (error) {
    throw new Error(error.message);
  }

  const mapped = mapSession(data.session);
  if (!mapped) {
    throw new Error('Sign-in succeeded, but no active session was returned.');
  }

  writeCofounderSession(false);
  notifyAuthListeners(mapped);
  return mapped;
}

export async function signOutAdmin(): Promise<void> {
  const hadCofounderSession = Boolean(readCofounderSession());
  writeCofounderSession(false);

  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        if (hadCofounderSession) {
          notifyAuthListeners(null);
        }
        throw new Error(error.message);
      }
    }
  }

  notifyAuthListeners(null);
}

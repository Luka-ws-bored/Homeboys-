import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase';

export interface AdminSession {
  userId: string;
  email: string;
}

function mapSession(session: Session | null): AdminSession | null {
  if (!session?.user) return null;
  return {
    userId: session.user.id,
    email: session.user.email ?? 'Studio Admin',
  };
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error(error.message);
  }
  return mapSession(data.session);
}

export function subscribeAdminAuth(
  onChange: (session: AdminSession | null) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, nextSession) => {
    onChange(mapSession(nextSession));
  });

  return () => {
    subscription.unsubscribe();
  };
}

export async function signInAdmin(
  email: string,
  password: string,
): Promise<AdminSession> {
  const client = requireSupabase();
  const cleanEmail = email.trim();
  const cleanPassword = password;

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid email address.');
  }
  if (!cleanPassword) {
    throw new Error('Enter your password.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  });

  if (error) {
    throw new Error(error.message);
  }

  const mapped = mapSession(data.session);
  if (!mapped) {
    throw new Error('Sign-in succeeded, but no active session was returned.');
  }
  return mapped;
}

export async function signOutAdmin(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

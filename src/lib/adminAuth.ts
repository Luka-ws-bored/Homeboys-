const ADMIN_SESSION_KEY = 'homeboys_admin_session_v1';

/**
 * Local prototype passcode for testing /admin before Supabase Auth is wired.
 * Replace signInAdmin / signOutAdmin / getAdminSession with supabase.auth calls later.
 */
export const PROTOTYPE_ADMIN_PASSCODE = 'homeboys-studio';

export interface AdminSession {
  email: string;
  signedInAt: string;
}

export function getAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (typeof parsed.email === 'string' && parsed.email.length > 0) {
      return {
        email: parsed.email,
        signedInAt:
          typeof parsed.signedInAt === 'string'
            ? parsed.signedInAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function signInAdmin(
  email: string,
  passcode: string,
): Promise<AdminSession> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPasscode = passcode.trim();

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid studio email address.');
  }

  if (cleanPasscode !== PROTOTYPE_ADMIN_PASSCODE) {
    throw new Error('Incorrect studio passcode.');
  }

  const session: AdminSession = {
    email: cleanEmail,
    signedInAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Allow in-memory session even if sessionStorage is restricted
    }
  }

  return session;
}

export async function signOutAdmin(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

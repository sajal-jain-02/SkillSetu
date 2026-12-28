import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { apiFetch } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export interface AuthUser {
  id: string;
  authId: string;
  name: string;
  email: string;
  role: "LEARNER" | "ADMIN";
  createdAt: string;
}

interface AuthContextValue {
  session: Session | null;
  user: AuthUser | null;
  loading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    name?: string
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AWAY_SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const VISIBLE_HEARTBEAT_MS = 30_000;
const AWAY_SINCE_STORAGE_KEY = "skillsetu.session.awaySince";
const LAST_VISIBLE_STORAGE_KEY = "skillsetu.session.lastVisibleAt";

function readStoredTimestamp(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredTimestamp(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function removeStoredKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function dispatchSignOutEvent(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("skillsetu:signout"));
  }
}

function clearResumeAuditStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const key = window.sessionStorage.key(i);
      if (
        key &&
        (key === "skillsetu_resume_audit" ||
          key === "skillsetu_resume_audits" ||
          key.startsWith("skillsetu_resume_audit:") ||
          key.startsWith("skillsetu_resume_audits:"))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

function clearSessionActivity(): void {
  removeStoredKey(AWAY_SINCE_STORAGE_KEY);
  removeStoredKey(LAST_VISIBLE_STORAGE_KEY);
}

function recordPageVisible(now = Date.now()): void {
  removeStoredKey(AWAY_SINCE_STORAGE_KEY);
  writeStoredTimestamp(LAST_VISIBLE_STORAGE_KEY, now);
}

function recordPageAway(now = Date.now()): void {
  if (readStoredTimestamp(AWAY_SINCE_STORAGE_KEY) === null) {
    writeStoredTimestamp(AWAY_SINCE_STORAGE_KEY, now);
    writeStoredTimestamp(LAST_VISIBLE_STORAGE_KEY, now);
  }
}

function getAwayElapsedMs(now = Date.now()): number | null {
  const awaySince = readStoredTimestamp(AWAY_SINCE_STORAGE_KEY);
  const lastVisibleAt = readStoredTimestamp(LAST_VISIBLE_STORAGE_KEY);

  if (awaySince !== null && lastVisibleAt !== null) {
    // Use the latest timestamp so another active SkillSetu tab refreshes the window
    return Math.max(0, now - Math.max(awaySince, lastVisibleAt));
  }
  if (awaySince !== null) {
    return Math.max(0, now - awaySince);
  }
  if (lastVisibleAt !== null) {
    return Math.max(0, now - lastVisibleAt);
  }
  return null;
}

function hasAwaySessionExpired(now = Date.now()): boolean {
  const elapsed = getAwayElapsedMs(now);
  return elapsed !== null && elapsed >= AWAY_SESSION_TIMEOUT_MS;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const lastTokenRef = useRef<string | null>(null);
  const inFlightProfileRef = useRef<{
    token: string;
    promise: Promise<void>;
  } | null>(null);
  const expiringRef = useRef(false);
  const isAuthenticated = Boolean(session);

  const hydrateProfile = useCallback(
    async (nextSession: Session | null, force = false) => {
      if (!nextSession) {
        lastTokenRef.current = null;
        inFlightProfileRef.current = null;
        setUser(null);
        setProfileError(null);
        return;
      }

      const accessToken = nextSession.access_token;

      if (!force) {
        if (inFlightProfileRef.current?.token === accessToken) {
          return inFlightProfileRef.current.promise;
        }
        if (lastTokenRef.current === accessToken) {
          return;
        }
      }

      let requestPromise!: Promise<void>;
      requestPromise = (async () => {
        try {
          setProfileError(null);
          const data = await apiFetch<{ user: AuthUser }>("/api/me", {
            token: accessToken,
          });
          if (inFlightProfileRef.current?.promise === requestPromise) {
            lastTokenRef.current = accessToken;
            setUser(data.user);
          }
        } catch (err) {
          if (inFlightProfileRef.current?.promise === requestPromise) {
            lastTokenRef.current = null;
            setUser(null);
            const message =
              err instanceof Error
                ? err.message
                : "Unable to load your profile from the server.";
            setProfileError(message);
          }
        } finally {
          if (inFlightProfileRef.current?.promise === requestPromise) {
            inFlightProfileRef.current = null;
          }
        }
      })();

      inFlightProfileRef.current = {
        token: accessToken,
        promise: requestPromise,
      };

      return requestPromise;
    },
    []
  );

  const expireSession = useCallback(async () => {
    if (expiringRef.current) return;
    expiringRef.current = true;
    clearSessionActivity();
    clearResumeAuditStorage();
    dispatchSignOutEvent();
    lastTokenRef.current = null;
    inFlightProfileRef.current = null;
    setSession(null);
    setUser(null);
    setProfileError(null);
    try {
      await supabase.auth.signOut();
    } catch {
      // Local state is already cleared even if network revoke fails
    } finally {
      expiringRef.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initSession() {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled || expiringRef.current) return;
        if (data.session && hasAwaySessionExpired()) {
          await expireSession();
          return;
        }
        if (data.session) {
          if (document.visibilityState === "hidden") {
            recordPageAway();
          } else {
            recordPageVisible();
          }
        }
        await hydrateProfile(data.session);
        if (cancelled || expiringRef.current) return;
        setSession(data.session);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return;
      if (expiringRef.current && nextSession) {
        return;
      }
      if (nextSession && event !== "SIGNED_IN" && hasAwaySessionExpired()) {
        void expireSession().finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
        return;
      }
      if (event === "SIGNED_IN" && nextSession) {
        expiringRef.current = false;
        recordPageVisible();
      } else if (!nextSession) {
        clearSessionActivity();
        dispatchSignOutEvent();
      }
      void hydrateProfile(nextSession).finally(() => {
        if (!cancelled) {
          if (!(nextSession && expiringRef.current)) {
            setSession(nextSession);
          }
          setLoading(false);
        }
      });
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [expireSession, hydrateProfile]);

  useEffect(() => {
    if (!isAuthenticated) return;

    let awayTimer: number | null = null;

    const clearAwayTimer = () => {
      if (awayTimer !== null) {
        window.clearTimeout(awayTimer);
        awayTimer = null;
      }
    };

    const scheduleAwayCheck = () => {
      clearAwayTimer();
      if (document.visibilityState !== "hidden") return;

      const elapsed = getAwayElapsedMs() ?? 0;
      const remaining = AWAY_SESSION_TIMEOUT_MS - elapsed;
      if (remaining <= 0) {
        void expireSession();
        return;
      }

      awayTimer = window.setTimeout(() => {
        if (document.visibilityState !== "hidden") return;
        if (hasAwaySessionExpired()) {
          void expireSession();
        } else {
          scheduleAwayCheck();
        }
      }, remaining);
    };

    const handleReturnToPage = () => {
      clearAwayTimer();
      if (hasAwaySessionExpired()) {
        void expireSession();
        return;
      }
      if (document.visibilityState === "visible") {
        recordPageVisible();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        recordPageAway();
        scheduleAwayCheck();
      } else {
        handleReturnToPage();
      }
    };

    const handlePageHide = () => {
      clearAwayTimer();
      recordPageAway();
    };

    if (document.visibilityState === "hidden") {
      recordPageAway();
      scheduleAwayCheck();
    } else {
      recordPageVisible();
    }

    const heartbeatId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        recordPageVisible();
      }
    }, VISIBLE_HEARTBEAT_MS);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleReturnToPage);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      clearAwayTimer();
      window.clearInterval(heartbeatId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleReturnToPage);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [expireSession, isAuthenticated]);

  const signIn = useCallback(async (email: string, password: string) => {
    expiringRef.current = false;
    recordPageVisible();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      clearSessionActivity();
      throw new Error(error.message);
    }
    recordPageVisible();
    await hydrateProfile(data.session);
    if (!expiringRef.current) {
      setSession(data.session);
    }
  }, [hydrateProfile]);

  const signUp = useCallback(
    async (email: string, password: string, name?: string) => {
      expiringRef.current = false;
      recordPageVisible();
      const trimmedName = name?.trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: trimmedName ? { data: { name: trimmedName } } : undefined,
      });
      if (error) {
        clearSessionActivity();
        throw new Error(error.message);
      }
      if (data.session) {
        recordPageVisible();
        await hydrateProfile(data.session);
        if (!expiringRef.current) {
          setSession(data.session);
        }
        return { needsEmailConfirmation: false };
      }
      clearSessionActivity();
      return { needsEmailConfirmation: Boolean(data.user) };
    },
    [hydrateProfile]
  );

  const signOut = useCallback(async () => {
    clearSessionActivity();
    clearResumeAuditStorage();
    dispatchSignOutEvent();
    inFlightProfileRef.current = null;
    await supabase.auth.signOut();
    lastTokenRef.current = null;
    setSession(null);
    setUser(null);
    setProfileError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await hydrateProfile(session, true);
  }, [hydrateProfile, session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        profileError,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

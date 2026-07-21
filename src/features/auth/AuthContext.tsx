import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { clearMockAuthPrincipal, setMockAuthPrincipal } from '../../mocks/authBridge';
import { setBackendClientEvents } from '../../services/api/backendClient';
import { authApi } from './api';
import { UnsupportedBackendRoleError } from './roles';
import type { AuthStatus, AuthUser, UserProfileDto } from './types';

type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credential: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
  syncProfileIdentity: (profile: UserProfileDto) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const legacyAuthStorageKeys = ['commune-policy-beneficiary.session-token', 'commune-demo-token'];

function purgeLegacyAuthStorage(): void {
  try {
    for (const storage of [globalThis.localStorage, globalThis.sessionStorage]) {
      for (const key of legacyAuthStorageKeys) storage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts; Auth does not depend on it.
  }
}

export function AuthProvider({
  children,
  onSessionCleared,
}: {
  children: ReactNode;
  onSessionCleared?: () => void;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const userRef = useRef<AuthUser | null>(null);
  const navigate = useNavigate();

  const clearSession = useCallback(() => {
    onSessionCleared?.();
    clearMockAuthPrincipal();
    userRef.current = null;
    setUser(null);
    setStatus('unauthenticated');
  }, [onSessionCleared]);

  const applyAuthenticatedUser = useCallback((nextUser: AuthUser) => {
    setMockAuthPrincipal(nextUser.userId, nextUser.role);
    userRef.current = nextUser;
    setUser(nextUser);
    setStatus('authenticated');
  }, []);

  const clearUnsupportedBackendSession = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The local state must still be cleared when the Backend cannot revoke the cookie.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const restoreSession = useCallback(async () => {
    purgeLegacyAuthStorage();
    setStatus('initializing');
    try {
      const currentUser = await authApi.getCurrentUser();
      applyAuthenticatedUser(currentUser);
    } catch (error) {
      if (error instanceof UnsupportedBackendRoleError) {
        await clearUnsupportedBackendSession();
        return;
      }
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        setStatus(userRef.current ? 'authenticated' : 'unauthenticated');
        return;
      }
      clearSession();
    }
  }, [applyAuthenticatedUser, clearSession, clearUnsupportedBackendSession]);

  useEffect(() => {
    const removeEvents = setBackendClientEvents({
      onSessionExpired: clearSession,
      onForbidden: () => {
        navigate('/403', { replace: true });
      },
    });
    return removeEvents;
  }, [clearSession, navigate]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const login = useCallback(
    async (credential: string, password: string) => {
      try {
        const loggedInUser = await authApi.login(credential, password);
        applyAuthenticatedUser(loggedInUser);
        return loggedInUser;
      } catch (error) {
        clearSession();
        if (error instanceof UnsupportedBackendRoleError) {
          await clearUnsupportedBackendSession();
        }
        throw error;
      }
    },
    [applyAuthenticatedUser, clearSession, clearUnsupportedBackendSession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const syncProfileIdentity = useCallback((profile: UserProfileDto) => {
    const currentUser = userRef.current;
    if (!currentUser || currentUser.userId !== profile.userId) return;
    const nextUser: AuthUser = {
      ...currentUser,
      name: profile.name?.trim() || null,
      email: profile.email?.trim() || currentUser.email,
    };
    userRef.current = nextUser;
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && Boolean(user),
      isLoading: status === 'initializing',
      login,
      logout,
      restoreSession,
      syncProfileIdentity,
    }),
    [login, logout, restoreSession, status, syncProfileIdentity, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Extend context type with demo support
import { User, LoginCredentials, RegisterCredentials } from '../types/auth';
import { authService } from '../services/authService';
import { getAuthToken } from '../lib/api-client';
import { setExplicitDemoMode } from '../lib/demo-mode';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isDemo: boolean;
  login: (credentials: LoginCredentials) => Promise<User>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(getAuthToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDemo, setIsDemo] = useState<boolean>(false);

  // Initialize session
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = getAuthToken();
      if (!storedToken) {
        setExplicitDemoMode(false);
        setIsLoading(false);
        return;
      }

      try {
        const res = await authService.getMe();
        setExplicitDemoMode(false);
        setUser(res.user);
        setToken(storedToken);
        setIsDemo(false);
      } catch {
        authService.logout();
        setExplicitDemoMode(false);
        setUser(null);
        setToken(null);
        setIsDemo(false);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
      const res = await authService.login(credentials);
      setExplicitDemoMode(false);
      setUser(res.user);
      setToken(res.accessToken);
      setIsDemo(false);
      return res.user;
    } catch (err: any) {
      // Real login failures should surface error without demo fallback
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (credentials: RegisterCredentials) => {
    setIsLoading(true);
    try {
      const res = await authService.register(credentials);
      setExplicitDemoMode(false);
      setUser(res.user);
      setToken(res.accessToken);
      setIsDemo(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    let revokeFailed = false;
    try {
      if (!isDemo && getAuthToken()) await authService.revokeCurrentSession();
    } catch {
      revokeFailed = true;
    } finally {
      authService.logout();
      setExplicitDemoMode(false);
      if (revokeFailed) sessionStorage.setItem('engrain_logout_warning', 'Se cerró la sesión en este navegador, pero no se pudo confirmar su revocación en el servidor. Contactá al administrador para revocar la sesión.');
      else sessionStorage.removeItem('engrain_logout_warning');
      setUser(null);
      setToken(null);
      setIsDemo(false);
    }
  }, [isDemo]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        isDemo,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

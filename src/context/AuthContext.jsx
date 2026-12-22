import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { AuthContext } from './auth';

const TOKEN_KEY = 'klinik-sehat-token';

function getErrorMessage(error) {
  return error.response?.data?.message ?? error.message ?? 'Permintaan tidak dapat diproses.';
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [authError, setAuthError] = useState('');

  const checkSession = useCallback(async (signal) => {
    if (!token) return;

    try {
      const { data } = await api.get('/auth/me', { signal });
      setUser(data.data.user);
      setAuthError('');
    } catch (error) {
      if (signal?.aborted) return;
      if (error.response?.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      } else {
        setAuthError(getErrorMessage(error));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setUser(data.data.user);
          setAuthError('');
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.response?.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
        } else {
          setAuthError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  const saveSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    setAuthError('');
  }, []);

  const signIn = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    saveSession(data.data);
  }, [saveSession]);

  const register = useCallback(async (details) => {
    const { data } = await api.post('/auth/register', details);
    saveSession(data.data);
  }, [saveSession]);

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
    setAuthError('');
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => signOut();
    window.addEventListener('klinik:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('klinik:unauthorized', handleUnauthorized);
  }, [signOut]);

  const retryAuth = useCallback(async () => {
    setLoading(true);
    setAuthError('');
    await checkSession();
  }, [checkSession]);

  const value = useMemo(() => ({
    token,
    user,
    loading,
    authError,
    signIn,
    signOut,
    register,
    retryAuth,
  }), [token, user, loading, authError, signIn, signOut, register, retryAuth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

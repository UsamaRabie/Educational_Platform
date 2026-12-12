import React, { createContext, useContext, useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient.js';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // The session is a pair of httpOnly cookies. On load we ask the API who we are;
  // if the short-lived access token has expired, the interceptor renews it from
  // the refresh cookie and retries.
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const res = await axiosClient.get('/auth/me');
        if (!cancelled) {
          setUser(res.user);
          setProfile(res.profile);
        }
      } catch (err) {
        if (!cancelled) {
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    restoreSession();

    const handleExpired = () => {
      setUser(null);
      setProfile(null);
    };
    window.addEventListener('alm:session-expired', handleExpired);

    return () => {
      cancelled = true;
      window.removeEventListener('alm:session-expired', handleExpired);
    };
  }, []);

  const login = async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    setUser(res.user);
    setProfile(res.profile || null);
    return res;
  };

  const loginWithGoogle = async (googleData) => {
    const res = await axiosClient.post('/auth/google', googleData);
    setUser(res.user);
    setProfile(res.profile || null);
    return res;
  };

  const adminLogin = async (email, password) => {
    const res = await axiosClient.post('/auth/admin-login', { email, password });
    setUser(res.user);
    setProfile(res.profile || null);
    return res;
  };

  const register = async (formData) => {
    const res = await axiosClient.post('/auth/register', formData);
    setUser(res.user);
    return res;
  };

  const logout = async () => {
    try {
      await axiosClient.post('/auth/logout');
    } catch (err) {
      // Even if the call fails the local session is dropped.
    }
    setUser(null);
    setProfile(null);
  };

  const refreshUser = async () => {
    const res = await axiosClient.get('/auth/me');
    setUser(res.user);
    setProfile(res.profile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated: !!user,
        role: user?.role,
        login,
        loginWithGoogle,
        adminLogin,
        register,
        logout,
        refreshUser,
        setUser,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

import React, { createContext, useContext, useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient.js';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('alm_token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const res = await axiosClient.get('/auth/me');
          setUser(res.user);
          setProfile(res.profile);
        } catch (err) {
          console.error('Failed to restore session:', err.message);
          logout();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [token]);

  const login = async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    if (res.token) {
      localStorage.setItem('alm_token', res.token);
      setToken(res.token);
      setUser(res.user);
      setProfile(res.profile);
    }
    return res;
  };

  const loginWithGoogle = async (googleData) => {
    const res = await axiosClient.post('/auth/google', googleData);
    if (res.token) {
      localStorage.setItem('alm_token', res.token);
      setToken(res.token);
      setUser(res.user);
      setProfile(res.profile);
    }
    return res;
  };

  const adminLogin = async (email, password) => {
    const res = await axiosClient.post('/auth/admin-login', { email, password });
    if (res.token) {
      localStorage.setItem('alm_token', res.token);
      setToken(res.token);
      setUser(res.user);
      setProfile(res.profile || null);
    }
    return res;
  };

  const register = async (formData) => {
    const res = await axiosClient.post('/auth/register', formData);
    if (res.token) {
      localStorage.setItem('alm_token', res.token);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  };

  const logout = () => {
    localStorage.removeItem('alm_token');
    setToken(null);
    setUser(null);
    setProfile(null);
  };

  const refreshUser = async () => {
    if (token) {
      const res = await axiosClient.get('/auth/me');
      setUser(res.user);
      setProfile(res.profile);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        token,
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

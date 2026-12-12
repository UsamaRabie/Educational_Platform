import axios from 'axios';

// The session lives in httpOnly cookies set by the API, so no access or refresh
// token is ever stored in the browser's JavaScript-visible storage.
const axiosClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

const readCookie = (name) => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

// Double-submit CSRF: the readable cookie value is echoed in a header. The cookie
// itself carries no authority; the httpOnly session cookie is what authenticates.
axiosClient.interceptors.request.use(
  (config) => {
    const csrfToken = readCookie('alm_csrf');
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshRequest = null;

// One shared refresh at a time, so a burst of 401s renews the session once.
const refreshSession = () => {
  if (!refreshRequest) {
    refreshRequest = axiosClient
      .post('/auth/refresh', {}, { skipAuthRefresh: true })
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
};

axiosClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;

    // Access token expired: renew it from the refresh cookie and replay the call.
    if (status === 401 && !originalRequest._retried && !originalRequest.skipAuthRefresh) {
      originalRequest._retried = true;
      try {
        await refreshSession();
        // Tell the app the session was renewed, so a live socket can re-handshake
        // with the new cookies.
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('alm:session-refreshed'));
        }
        return axiosClient(originalRequest);
      } catch (refreshError) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('alm:session-expired'));
        }
        return Promise.reject(new Error('انتهت الجلسة، يرجى تسجيل الدخول من جديد / Session expired, please sign in again'));
      }
    }

    const message = error.response?.data?.message || error.message || 'حدث خطأ في الاتصال';
    return Promise.reject(new Error(message));
  }
);

export default axiosClient;

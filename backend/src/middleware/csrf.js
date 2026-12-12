import { COOKIE_NAMES } from '../services/tokenService.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Cookie-authenticated state changes must echo the double-submit CSRF cookie in
// the X-CSRF-Token header. Requests authenticated with a Bearer token are immune
// to CSRF and are left alone (the project's test scripts and API clients use it).
export const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const authorization = req.headers.authorization || '';
  if (authorization.startsWith('Bearer ')) return next();

  if (!req.cookies || !req.cookies[COOKIE_NAMES.ACCESS_COOKIE]) return next();

  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies[COOKIE_NAMES.CSRF_COOKIE];

  if (!headerToken || !cookieToken || headerToken !== cookieToken) {
    return res.status(403).json({
      success: false,
      message: 'فشل التحقق من الطلب / CSRF validation failed',
    });
  }

  return next();
};

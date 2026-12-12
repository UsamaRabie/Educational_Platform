import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { getJwtSecret } from '../config/env.js';

const extractToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }
  return null;
};

// Resolves the user behind a bearer token, or null when the token is missing/invalid.
export const resolveUserFromToken = async (token) => {
  const decoded = jwt.verify(token, getJwtSecret());
  const user = await User.findById(decoded.id).select('-password');
  return user || null;
};

export const protect = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'غير مصرح بالدخول، يرجى تسجيل الدخول أولاً / Not authorized, token missing',
    });
  }

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'المستخدم غير موجود / User not found',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'هذا الحساب معلق، يرجى مراجعة إدارة المنصة / Account suspended, please contact administration',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'رمز الدخول غير صالح أو منتهي الصلاحية / Invalid or expired token',
    });
  }
};

// Same as protect, but anonymous requests continue without req.user.
// Used by public endpoints that expose more detail to the owner (or an admin).
export const optionalProtect = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const user = await resolveUserFromToken(token);
    if (user && user.status !== 'suspended') req.user = user;
  } catch (error) {
    // ignore invalid tokens on optional auth
  }
  return next();
};

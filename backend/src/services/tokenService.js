import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { RefreshSession } from '../models/RefreshSession.js';
import { getJwtSecret } from '../config/env.js';

const ACCESS_COOKIE = 'alm_access';
const REFRESH_COOKIE = 'alm_refresh';
const CSRF_COOKIE = 'alm_csrf';
const REFRESH_COOKIE_PATH = '/api/auth';

const isProduction = () => process.env.NODE_ENV === 'production';

export const accessTokenTtl = () => process.env.ACCESS_TOKEN_TTL || '15m';

const refreshTtlDays = () => Number.parseInt(process.env.REFRESH_TOKEN_TTL_DAYS, 10) || 7;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const randomToken = () => crypto.randomBytes(48).toString('base64url');

// The access token carries the id of the refresh session it belongs to, so
// signing out (or detecting a replayed refresh token) invalidates it immediately
// instead of leaving it usable until it expires.
export const signAccessToken = (userId, sessionId) =>
  jwt.sign({ id: userId, sid: String(sessionId), typ: 'access' }, getJwtSecret(), {
    expiresIn: accessTokenTtl(),
  });

export const isSessionActive = async (sessionId, userId) => {
  if (!sessionId) return false;
  const session = await RefreshSession.findOne({
    _id: sessionId,
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).select('_id');
  return Boolean(session);
};

const baseCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction(),
});

// Issues a refresh session for the user and returns the raw token (only the hash
// is stored). Callers put the raw token in the httpOnly cookie and never in a body.
export const createRefreshSession = async (userId, { userAgent = '', ipAddress = '' } = {}) => {
  const rawToken = randomToken();
  const expiresAt = new Date(Date.now() + refreshTtlDays() * 24 * 60 * 60 * 1000);

  const session = await RefreshSession.create({
    userId,
    tokenHash: hashToken(rawToken),
    expiresAt,
    userAgent,
    ipAddress,
  });

  return { rawToken, expiresAt, sessionId: session._id };
};

// Validates a refresh token and rotates it. Returns { status, user, session }.
// status: 'ok' | 'invalid' | 'expired' | 'reuse'
export const rotateRefreshSession = async (rawToken, { userAgent = '', ipAddress = '' } = {}) => {
  if (!rawToken) return { status: 'invalid' };

  const tokenHash = hashToken(rawToken);
  const session = await RefreshSession.findOne({ tokenHash });
  if (!session) return { status: 'invalid' };

  if (session.revokedAt) {
    // A revoked token was replayed: assume theft and drop every session of the user.
    await RefreshSession.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return { status: 'reuse', userId: session.userId };
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    return { status: 'expired', userId: session.userId };
  }

  const next = await createRefreshSession(session.userId, { userAgent, ipAddress });
  session.revokedAt = new Date();
  session.replacedByHash = hashToken(next.rawToken);
  await session.save();

  return {
    status: 'ok',
    userId: session.userId,
    rawToken: next.rawToken,
    expiresAt: next.expiresAt,
    sessionId: next.sessionId,
  };
};

export const revokeRefreshSession = async (rawToken) => {
  if (!rawToken) return false;
  const result = await RefreshSession.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  return result.modifiedCount > 0;
};

export const revokeAllUserSessions = async (userId) => {
  await RefreshSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
};

// Sets the browser session: httpOnly access + refresh cookies, plus a readable
// CSRF cookie that carries no authority on its own (double submit).
export const setSessionCookies = (res, { accessToken, refreshToken, refreshExpiresAt }) => {
  const opts = baseCookieOptions();

  res.cookie(ACCESS_COOKIE, accessToken, {
    ...opts,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 30, // the cookie may outlive the token; the token itself expires
  });

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...opts,
    path: REFRESH_COOKIE_PATH,
    expires: refreshExpiresAt,
  });

  res.cookie(CSRF_COOKIE, randomToken(), {
    httpOnly: false, // the SPA has to read this one to echo it in the header
    sameSite: 'lax',
    secure: isProduction(),
    path: '/',
    expires: refreshExpiresAt,
  });
};

export const clearSessionCookies = (res) => {
  const opts = baseCookieOptions();
  res.clearCookie(ACCESS_COOKIE, { ...opts, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...opts, path: REFRESH_COOKIE_PATH });
  res.clearCookie(CSRF_COOKIE, { httpOnly: false, sameSite: 'lax', secure: isProduction(), path: '/' });
};

export const COOKIE_NAMES = { ACCESS_COOKIE, REFRESH_COOKIE, CSRF_COOKIE };

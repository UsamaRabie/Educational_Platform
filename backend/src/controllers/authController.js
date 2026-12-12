import { OAuth2Client } from 'google-auth-library';
import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { logAudit } from '../services/auditService.js';
import { isNonEmptyString } from '../middleware/validate.js';
import {
  signAccessToken,
  accessTokenTtl,
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
  setSessionCookies,
  clearSessionCookies,
  COOKIE_NAMES,
} from '../services/tokenService.js';

// Google sign-in only works when the client id is configured; there is no
// hardcoded fallback, and no token is ever issued without a verified credential.
const getGoogleClient = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return null;
  return { client: new OAuth2Client(clientId), clientId };
};

const requestMeta = (req) => ({
  userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
  ipAddress: req.ip || req.socket?.remoteAddress || '',
});

// Starts a browser session: a short-lived access token in an httpOnly cookie and
// a rotating refresh token in a second httpOnly cookie. The access token is also
// returned in the body for non-browser API clients (scripts, the project's own
// test scripts); the SPA ignores it and relies on the cookies.
const startSession = async (req, res, user) => {
  const { rawToken, expiresAt, sessionId } = await createRefreshSession(user._id, requestMeta(req));
  const accessToken = signAccessToken(user._id, sessionId);

  setSessionCookies(res, { accessToken, refreshToken: rawToken, refreshExpiresAt: expiresAt });

  return accessToken;
};

const loadProfile = async (user) => {
  if (user.role === 'teacher') {
    return TeacherProfile.findOne({ userId: user._id }).populate('stages').populate('courses');
  }
  if (user.role === 'student') {
    return StudentProfile.findOne({ userId: user._id }).populate('stageId').populate('gradeId');
  }
  return null;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @desc Register user (Student or Teacher)
// @route POST /api/auth/register
export const register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      role = 'student',
      bio,
      headline,
      quadrupleName,
      dateOfBirth,
      graduationYear,
      skills,
      stages,
      courses,
    } = req.body;

    if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({
        success: false,
        message: 'الاسم والبريد الإلكتروني وكلمة المرور مطلوبة / Name, email and password are required',
      });
    }

    if (!EMAIL_PATTERN.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: 'البريد الإلكتروني غير صالح / Invalid email address' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'كلمة المرور قصيرة جداً / Password is too short' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'البريد الإلكتروني مسجل بالفعل / Email is already registered',
      });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      phone,
      role: role === 'teacher' ? 'teacher' : 'student',
      status: 'active',
      bio,
    });

    if (role === 'teacher') {
      const skillsArray = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const isComplete = Boolean(quadrupleName && dateOfBirth && graduationYear && stages?.length);

      const profile = await TeacherProfile.create({
        userId: user._id,
        quadrupleName: quadrupleName || '',
        dateOfBirth: dateOfBirth || null,
        graduationYear: graduationYear || null,
        skills: skillsArray,
        headline: headline || '',
        bio: bio || '',
        stages: stages || [],
        courses: courses || [],
        isApproved: false,
        isProfileComplete: isComplete,
      });

      await TeacherApplication.create({
        userId: user._id,
        status: 'pending',
        quadrupleName: quadrupleName || '',
        dateOfBirth: dateOfBirth || null,
        graduationYear: graduationYear || null,
        skills: skillsArray,
        stages: stages || [],
        courses: courses || [],
        bio: bio || '',
        isProfileComplete: isComplete,
      });

      await TeacherWallet.create({
        teacherId: user._id,
      });

      const token = await startSession(req, res, user);

      return res.status(201).json({
        success: true,
        token,
        expiresIn: accessTokenTtl(),
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          status: user.status,
          avatar: user.avatar,
        },
        profile,
        message: 'تم إنشاء حساب المعلم بنجاح',
      });
    } else {
      await StudentProfile.create({
        userId: user._id,
      });

      const token = await startSession(req, res, user);

      return res.status(201).json({
        success: true,
        token,
        expiresIn: accessTokenTtl(),
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          status: user.status,
          avatar: user.avatar,
        },
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc Login user (Students & Teachers)
// @route POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({
        success: false,
        message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور / Please provide email and password',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'بيانات الاعتماد غير صحيحة / Invalid credentials',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'بيانات الاعتماد غير صحيحة / Invalid credentials',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'تم تعليق هذا الحساب، يرجى التواصل مع الدعم الفني / Account is suspended',
      });
    }

    const token = await startSession(req, res, user);
    const profile = await loadProfile(user);

    res.status(200).json({
      success: true,
      token,
      expiresIn: accessTokenTtl(),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatar: user.avatar,
        bio: user.bio,
      },
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Dedicated Admin Login Portal
// @route POST /api/auth/admin-login
export const adminLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({
        success: false,
        message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور للإدارة',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase(), role: 'admin' }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'بيانات غير صحيحة أو ليس لديك صلاحية الدخول لبوابة الإدارة',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'كلمة المرور غير صحيحة',
      });
    }

    const token = await startSession(req, res, user);

    res.status(200).json({
      success: true,
      token,
      expiresIn: accessTokenTtl(),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Google OAuth Login / Register (Student or Teacher)
// @route POST /api/auth/google
export const googleLogin = async (req, res, next) => {
  try {
    const { credential, role: requestedRole } = req.body || {};

    if (!isNonEmptyString(credential)) {
      return res.status(401).json({
        success: false,
        message: 'فشل التحقق من هوية Google / A verified Google credential is required',
      });
    }

    const google = getGoogleClient();
    if (!google) {
      return res.status(503).json({
        success: false,
        message: 'تسجيل الدخول عبر Google غير مفعّل / Google sign-in is not configured',
      });
    }

    let payload;
    try {
      const ticket = await google.client.verifyIdToken({
        idToken: credential,
        audience: google.clientId,
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      console.warn('Google token verification failed:', verifyErr.message);
      return res.status(401).json({
        success: false,
        message: 'فشل التحقق من هوية Google / Invalid Google credential',
      });
    }

    // Identity comes only from the verified token payload.
    if (!payload || !payload.email) {
      return res.status(401).json({
        success: false,
        message: 'فشل التحقق من هوية Google / Invalid Google credential',
      });
    }

    if (payload.email_verified === false) {
      return res.status(401).json({
        success: false,
        message: 'بريد Google غير مؤكد / Google email is not verified',
      });
    }

    const email = payload.email;
    const name = payload.name || email.split('@')[0];
    const avatar = payload.picture || '';
    const googleId = payload.sub;
    const role = requestedRole === 'teacher' ? 'teacher' : 'student';

    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // Create new user via Google
      user = await User.create({
        name,
        email: email.toLowerCase(),
        googleId,
        authProvider: 'google',
        role,
        status: 'active',
        avatar,
      });

      if (user.role === 'teacher') {
        await TeacherProfile.create({
          userId: user._id,
          isApproved: false,
          isProfileComplete: false,
        });

        await TeacherApplication.create({
          userId: user._id,
          status: 'pending',
          isProfileComplete: false,
        });

        await TeacherWallet.create({
          teacherId: user._id,
        });
      } else {
        await StudentProfile.create({
          userId: user._id,
        });
      }
    } else if (!user.googleId && googleId) {
      // Link googleId if not yet linked
      user.googleId = googleId;
      user.authProvider = 'google';
      if (avatar && !user.avatar) user.avatar = avatar;
      await user.save();
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'تم تعليق هذا الحساب، يرجى التواصل مع إدارة المنصة',
      });
    }

    const token = await startSession(req, res, user);
    const profile = await loadProfile(user);

    res.status(200).json({
      success: true,
      token,
      expiresIn: accessTokenTtl(),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatar: user.avatar,
        bio: user.bio,
      },
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Renew the browser session from the refresh cookie
// @route POST /api/auth/refresh
export const refreshSession = async (req, res, next) => {
  try {
    const rawToken = req.cookies ? req.cookies[COOKIE_NAMES.REFRESH_COOKIE] : null;
    const result = await rotateRefreshSession(rawToken, requestMeta(req));

    if (result.status !== 'ok') {
      clearSessionCookies(res);
      return res.status(401).json({
        success: false,
        message: 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى / Session expired, please sign in again',
      });
    }

    const user = await User.findById(result.userId).select('-password');
    if (!user || user.status === 'suspended') {
      clearSessionCookies(res);
      return res.status(401).json({
        success: false,
        message: 'الجلسة غير صالحة / Session is not valid',
      });
    }

    // The new access token goes into the httpOnly cookie only: the refresh
    // response never hands a token to JavaScript.
    setSessionCookies(res, {
      accessToken: signAccessToken(user._id, result.sessionId),
      refreshToken: result.rawToken,
      refreshExpiresAt: result.expiresAt,
    });

    const profile = await loadProfile(user);

    return res.status(200).json({
      success: true,
      user,
      profile,
      expiresIn: accessTokenTtl(),
    });
  } catch (error) {
    next(error);
  }
};

// @desc Sign out: revoke the refresh session and clear the cookies
// @route POST /api/auth/logout
export const logout = async (req, res, next) => {
  try {
    const rawToken = req.cookies ? req.cookies[COOKIE_NAMES.REFRESH_COOKIE] : null;
    await revokeRefreshSession(rawToken);
    clearSessionCookies(res);

    return res.status(200).json({ success: true, message: 'تم تسجيل الخروج بنجاح / Signed out' });
  } catch (error) {
    next(error);
  }
};

// @desc Get logged-in user profile
// @route GET /api/auth/me
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    let profile = null;
    if (user.role === 'teacher') {
      profile = await TeacherProfile.findOne({ userId: user._id })
        .populate('stages')
        .populate('courses');
    } else if (user.role === 'student') {
      profile = await StudentProfile.findOne({ userId: user._id })
        .populate('stageId')
        .populate('gradeId');
    }

    res.status(200).json({
      success: true,
      user,
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Update user profile
// @route PUT /api/auth/profile
export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, bio, avatar, languagePreference } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (bio !== undefined) user.bio = bio;
    if (avatar) user.avatar = avatar;
    if (languagePreference) user.languagePreference = languagePreference;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'تم تحديث الملف الشخصي بنجاح / Profile updated successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
};

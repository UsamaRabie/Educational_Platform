import express from 'express';
import mongoose from 'mongoose';
import { upload } from '../middleware/upload.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { uploadToCloudinary, signedDeliveryUrl } from '../config/cloudinary.js';
import { UploadedDocument } from '../models/UploadedDocument.js';

const router = express.Router();

const SIGNED_URL_TTL_SECONDS = 300;

// Multer and the file filter report rejected files as errors; answer them as a
// clear 400 instead of a server error.
const singleFile = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message || 'ملف غير صالح / Invalid file' });
    }
    return next();
  });
};

// @desc Upload a file to Cloudinary (teacher documents, certificates, profile images)
// @route POST /api/upload
// Only the roles that actually upload documents (teacher certificates, avatars).
//
// Documents are private by default: they are stored as authenticated Cloudinary
// assets, and the response carries an API URL that only the owner or an admin can
// exchange for a short-lived signed URL. Pass `purpose=avatar` for a genuinely
// public image (profile photos) to get the old public Cloudinary URL.
router.post('/', protect, authorize('teacher', 'admin'), singleFile, async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'لم يتم إرفاق أي ملف / No file uploaded' });
    }

    const isPublicImage = String(req.body?.purpose || '').toLowerCase() === 'avatar';

    const cloudRes = await uploadToCloudinary(req.file.path, 'alm_platform', { private: !isPublicImage });

    if (isPublicImage) {
      return res.status(200).json({
        success: true,
        url: cloudRes.url,
        publicId: cloudRes.publicId,
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
      });
    }

    const document = await UploadedDocument.create({
      publicId: cloudRes.publicId,
      resourceType: cloudRes.resourceType || 'image',
      owner: req.user._id,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      bytes: cloudRes.bytes || req.file.size,
    });

    return res.status(200).json({
      success: true,
      // Stored in the teacher profile. It is not the file itself: it is the API
      // route that checks who is asking before handing out a signed URL.
      url: `/api/upload/documents/${document._id}`,
      documentId: document._id,
      publicId: cloudRes.publicId,
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      private: true,
    });
  } catch (error) {
    console.error('Error uploading file to Cloudinary:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'فشل رفع الملف على Cloudinary',
    });
  }
});

// @desc Fetch an uploaded document: owner or admin only
// @route GET /api/upload/documents/:id
// Answers with a 302 to a signed Cloudinary URL valid for a few minutes, or the
// same URL as JSON with ?json=1. Anyone else gets 403, and the raw Cloudinary
// asset cannot be opened without a signature at all.
router.get('/documents/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'الملف غير موجود / Document not found' });
    }

    const document = await UploadedDocument.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ success: false, message: 'الملف غير موجود / Document not found' });
    }

    const isOwner = String(document.owner) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بالوصول إلى هذا الملف / You are not allowed to access this document',
      });
    }

    const signedUrl = signedDeliveryUrl(document.publicId, document.resourceType, {
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    });

    if (req.query.json === '1') {
      return res.status(200).json({ success: true, url: signedUrl, expiresInSeconds: SIGNED_URL_TTL_SECONDS });
    }

    return res.redirect(302, signedUrl);
  } catch (error) {
    return next(error);
  }
});

export default router;

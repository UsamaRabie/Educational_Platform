import express from 'express';
import { upload } from '../middleware/upload.js';
import { protect } from '../middleware/auth.js';
import { uploadToCloudinary } from '../config/cloudinary.js';

const router = express.Router();

// @desc Upload file to Cloudinary (Teacher documents, certificates, profile images)
// @route POST /api/upload
router.post('/', protect, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'لم يتم إرفاق أي ملف / No file uploaded' });
    }

    // Upload directly to user's Cloudinary account
    const cloudRes = await uploadToCloudinary(req.file.path, 'alm_platform');

    res.status(200).json({
      success: true,
      url: cloudRes.url,
      publicId: cloudRes.publicId,
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });
  } catch (error) {
    console.error('Error uploading file to Cloudinary:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'فشل رفع الملف على Cloudinary',
    });
  }
});

export default router;

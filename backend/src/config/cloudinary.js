import 'dotenv/config';
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';

const ensureCloudinaryConfig = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
};

ensureCloudinaryConfig();

/**
 * Upload local file to Cloudinary and clean up temp file
 * @param {string} filePath - Absolute or relative path to file on disk
 * @param {string} folder - Destination folder on Cloudinary
 * @returns {Promise<{url: string, publicId: string, format: string, bytes: number}>}
 */
export const uploadToCloudinary = async (filePath, folder = 'alm_platform') => {
  ensureCloudinaryConfig();
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: 'auto', // Automatically handles images, PDFs, videos, and raw documents
    });

    // Remove local temp file
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (cleanupErr) {
      console.warn('Notice: temp file cleanup skipped:', cleanupErr.message);
    }

    return {
      url: result.secure_url || result.url,
      publicId: result.public_id,
      format: result.format,
      bytes: result.bytes,
    };
  } catch (error) {
    // Attempt local cleanup on error
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (_) {}
    throw error;
  }
};

export default cloudinary;

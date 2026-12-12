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
export const uploadToCloudinary = async (filePath, folder = 'alm_platform', options = {}) => {
  const { private: isPrivate = false } = options;
  ensureCloudinaryConfig();
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: 'auto', // Automatically handles images, PDFs, videos, and raw documents
      // Authenticated assets get no public URL: delivery needs a signed URL.
      ...(isPrivate ? { type: 'authenticated' } : {}),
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
      // An authenticated asset has no usable unsigned URL.
      url: isPrivate ? null : result.secure_url || result.url,
      publicId: result.public_id,
      resourceType: result.resource_type,
      assetType: result.type,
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

/**
 * Signed delivery URL for an authenticated asset.
 *
 * Without the signature the asset cannot be fetched at all. Note that a signed
 * *delivery* URL carries no expiry: Cloudinary only supports expiring URLs
 * through `private_download_url` (uncached, double bandwidth, download
 * semantics) or token-based authentication on the account. So this URL is
 * handed only to a caller the API has already authorized, and it must not be
 * stored or shared. The API route is the access control: it re-checks who is
 * asking on every request.
 *
 * @param {string} publicId
 * @param {string} resourceType - image | raw | video
 * @returns {string}
 */
export const signedDeliveryUrl = (publicId, resourceType = 'image') => {
  ensureCloudinaryConfig();
  return cloudinary.url(publicId, {
    type: 'authenticated',
    resource_type: resourceType || 'image',
    sign_url: true,
    secure: true,
  });
};

export default cloudinary;

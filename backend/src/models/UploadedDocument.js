import mongoose from 'mongoose';

// A document uploaded by a teacher (degree, certificates) and stored in Cloudinary
// as an *authenticated* asset: it has no public delivery URL. Only the uploader or
// an admin can ask the API for a short-lived signed URL.
const uploadedDocumentSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      index: true,
    },
    resourceType: {
      type: String,
      enum: ['image', 'raw', 'video'],
      default: 'image',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalName: {
      type: String,
      default: '',
    },
    mimetype: {
      type: String,
      default: '',
    },
    bytes: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const UploadedDocument = mongoose.model('UploadedDocument', uploadedDocumentSchema);

import multer from 'multer';

// Use memory storage so complaint images are persisted in MongoDB GridFS
// instead of an ephemeral container filesystem that resets on cloud restarts.
const storage = multer.memoryStorage();

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const uploadComplaintPhoto = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and WebP images up to 3 MB are allowed.'));
    }
    cb(null, true);
  },
});

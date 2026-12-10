const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Ensure server/uploads exists before saving any files
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${safeBase || 'doc'}-${uniqueSuffix}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
  const extOk = ALLOWED_EXTENSIONS.has(ext);

  if (!mimeOk || !extOk) {
    const err = new Error('Only PDF, JPG, and PNG files are allowed.');
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
}

const uploadDocumentMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB max
  },
});

const PROFILE_PHOTO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const PROFILE_PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const uploadProfilePhotoMiddleware = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      !PROFILE_PHOTO_EXTENSIONS.has(ext) ||
      !PROFILE_PHOTO_MIME_TYPES.has(file.mimetype)
    ) {
      const err = new Error('Profile photos must be JPG, PNG, or WebP images.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

/**
 * Wraps multer single-file upload so size/type errors return clean 400 JSON responses.
 */
function handleDocumentUpload(req, res, next) {
  uploadDocumentMiddleware.single('document')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File is too large. Maximum allowed size is 2 MB.',
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }

    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'File upload failed.',
    });
  });
}

function handleProfilePhotoUpload(req, res, next) {
  uploadProfilePhotoMiddleware.single('photo')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Profile photo is too large. Maximum allowed size is 5 MB.',
      });
    }

    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Profile photo upload failed.',
    });
  });
}

module.exports = {
  handleDocumentUpload,
  handleProfilePhotoUpload,
};

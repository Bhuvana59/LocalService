const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { handleProfilePhotoUpload } = require('../middleware/uploadMiddleware');
const {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  uploadMyPhoto,
} = require('../controllers/userController');

const router = express.Router();

router.use(authenticate, authorizeRoles('provider'));

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.put('/me/password', changeMyPassword);
router.post('/me/photo', handleProfilePhotoUpload, uploadMyPhoto);

module.exports = router;

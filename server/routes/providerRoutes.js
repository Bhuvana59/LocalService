const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { handleDocumentUpload } = require('../middleware/uploadMiddleware');
const {
  getMyProfile,
  updateMyProfile,
  uploadDocument,
  getMyStats,
  getMyRequests,
  updateMyRequest,
} = require('../controllers/providerController');

const router = express.Router();

// Every route here requires a logged-in user with role = 'provider'
router.use(authenticate, authorizeRoles('provider'));

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.post('/me/documents', handleDocumentUpload, uploadDocument);
router.get('/me/stats', getMyStats);
router.get('/me/requests', getMyRequests);
router.patch('/me/requests/:id', updateMyRequest);

module.exports = router;

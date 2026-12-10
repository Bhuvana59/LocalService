const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getDashboard,
  getComplaints,
  updateComplaint,
  getUsers,
  updateUser,
  getProviderDocuments,
  getProviderDocumentFile,
} = require('../controllers/adminController');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', getDashboard);
router.get('/complaints', getComplaints);
router.patch('/complaints/:id', updateComplaint);
router.get('/users', getUsers);
router.patch('/users/:id', updateUser);
router.get('/providers/:id/documents', getProviderDocuments);
router.get('/providers/:id/documents/:documentId/file', getProviderDocumentFile);

module.exports = router;

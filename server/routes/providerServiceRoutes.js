const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getMyServices,
  createMyService,
  updateMyService,
  deleteMyService,
} = require('../controllers/providerServiceController');

const router = express.Router();

// All routes require a logged-in provider
router.use(authenticate, authorizeRoles('provider'));

router.get('/', getMyServices);
router.post('/', createMyService);
router.put('/:id', updateMyService);
router.delete('/:id', deleteMyService);

module.exports = router;

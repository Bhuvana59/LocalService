const express = require('express');
const {
  getCategories,
  getProviders,
  getTopProviders,
} = require('../controllers/homeController');
const {
  getProviderReviews,
  createProviderReview,
} = require('../controllers/reviewController');
const { getServiceCatalog } = require('../controllers/providerServiceController');
const { createContactMessage } = require('../controllers/contactController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/categories', getCategories);
router.get('/providers', getProviders);
router.get('/providers/top', getTopProviders);
router.get('/providers/:id/reviews', getProviderReviews);
router.post(
  '/providers/:id/reviews',
  authenticate,
  authorizeRoles('customer'),
  createProviderReview
);
router.get('/services/catalog', getServiceCatalog);
router.post('/contact', createContactMessage);

module.exports = router;

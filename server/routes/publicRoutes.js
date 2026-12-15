const express = require('express');
const {
  getCategories,
  getProviders,
  getTopProviders,
} = require('../controllers/homeController');
const { getProviderReviews } = require('../controllers/reviewController');
const { getServiceCatalog } = require('../controllers/providerServiceController');
const { createContactMessage } = require('../controllers/contactController');
const { searchLocations } = require('../controllers/locationController');
const {
  cancelBooking,
  createBooking,
  createBookingComplaint,
  createBookingReview,
  getMyBookings,
  getProviderAvailability,
  recordBookingPayment,
  rescheduleBooking,
} = require('../controllers/bookingController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/categories', getCategories);
router.get('/geocode', searchLocations);
router.get('/providers', getProviders);
router.get('/providers/top', getTopProviders);
router.get('/providers/:id/availability', getProviderAvailability);
router.get('/providers/:id/reviews', getProviderReviews);
router.get('/bookings/my', authenticate, authorizeRoles('customer'), getMyBookings);
router.post('/bookings', authenticate, authorizeRoles('customer'), createBooking);
router.patch(
  '/bookings/:id/cancel',
  authenticate,
  authorizeRoles('customer'),
  cancelBooking
);
router.patch(
  '/bookings/:id/reschedule',
  authenticate,
  authorizeRoles('customer'),
  rescheduleBooking
);
router.post('/reviews', authenticate, authorizeRoles('customer'), createBookingReview);
router.post(
  '/complaints',
  authenticate,
  authorizeRoles('customer'),
  createBookingComplaint
);
router.post(
  '/payments',
  authenticate,
  authorizeRoles('customer'),
  recordBookingPayment
);
router.get('/services/catalog', getServiceCatalog);
router.post('/contact', createContactMessage);

module.exports = router;

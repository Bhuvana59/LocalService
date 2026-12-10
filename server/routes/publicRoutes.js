const express = require('express');
const {
  getCategories,
  getProviders,
  getTopProviders,
} = require('../controllers/homeController');
const { getServiceCatalog } = require('../controllers/providerServiceController');
const { createContactMessage } = require('../controllers/contactController');

const router = express.Router();

router.get('/categories', getCategories);
router.get('/providers', getProviders);
router.get('/providers/top', getTopProviders);
router.get('/services/catalog', getServiceCatalog);
router.post('/contact', createContactMessage);

module.exports = router;

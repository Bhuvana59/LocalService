const express = require('express');
const { supabase, execute } = require('../config/db');

const router = express.Router();

/**
 * GET /api/health
 * Confirms Express is running and tests Supabase Data API access.
 */
router.get('/', async (req, res, next) => {
  try {
    await execute(supabase.from('users').select('id').limit(1));
    res.json({
      success: true,
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

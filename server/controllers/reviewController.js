const { supabase, execute } = require('../config/db');

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function getProviderReviews(req, res, next) {
  const providerId = parseId(req.params.id);
  if (!providerId) {
    return res.status(400).json({
      success: false,
      message: 'A valid provider ID is required.',
    });
  }

  try {
    const provider = await execute(
      supabase.from('providers').select('id').eq('id', providerId).maybeSingle()
    );
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found.' });
    }

    const reviews = await execute(
      supabase
        .from('reviews')
        .select('id, customer_id, rating, comment, created_at')
        .eq('provider_id', providerId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50)
    );
    const customerIds = [...new Set(reviews.map((review) => review.customer_id))];
    const customers = customerIds.length
      ? await execute(
          supabase
            .from('users')
            .select('id, full_name')
            .in('id', customerIds)
        )
      : [];
    const customerNames = new Map(
      customers.map((customer) => [customer.id, customer.full_name])
    );

    return res.json({
      success: true,
      reviews: reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        created_at: review.created_at,
        customer_name: customerNames.get(review.customer_id) || 'Customer',
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function createProviderReview(req, res, next) {
  const providerId = parseId(req.params.id);
  const rating = req.body?.rating;
  const rawComment = req.body?.comment;
  const comment = typeof rawComment === 'string' ? rawComment.trim() : '';

  if (!providerId) {
    return res.status(400).json({
      success: false,
      message: 'A valid provider ID is required.',
    });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({
      success: false,
      message: 'Rating must be a whole number from 1 to 5.',
    });
  }
  if (rawComment != null && typeof rawComment !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Review comment must be text.',
    });
  }
  if (comment.length > 2000) {
    return res.status(400).json({
      success: false,
      message: 'Review comment must be 2000 characters or fewer.',
    });
  }

  try {
    const result = await execute(
      supabase.rpc('localfix_create_provider_review', {
        p_customer_id: req.user.id,
        p_provider_id: providerId,
        p_rating: rating,
        p_comment: comment || null,
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Your review was submitted.',
      review: {
        ...result.review,
        customer_name: req.user.full_name || 'Customer',
      },
      provider: result.provider,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You have already reviewed this provider.',
      });
    }
    if (
      ['PGRST202', '42883'].includes(err.code) ||
      (err.code === '23502' && /booking_id/i.test(err.message))
    ) {
      return res.status(503).json({
        success: false,
        message:
          'Provider reviews are not configured in the database. Run database/customer_provider_reviews.sql in Supabase SQL Editor, then try again.',
      });
    }
    if (err.code === 'P0001' && err.message.includes('PROVIDER_NOT_FOUND')) {
      return res.status(404).json({ success: false, message: 'Provider not found.' });
    }
    if (err.code === 'P0001' && err.message.includes('CUSTOMER_NOT_FOUND')) {
      return res.status(403).json({
        success: false,
        message: 'An active customer account is required to submit a review.',
      });
    }
    return next(err);
  }
}

module.exports = { getProviderReviews, createProviderReview };

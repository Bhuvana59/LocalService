-- Apply to existing Supabase projects to enable customer-submitted provider reviews.

ALTER TABLE reviews
  ALTER COLUMN booking_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_one_unbooked_per_customer_provider
  ON reviews (customer_id, provider_id)
  WHERE booking_id IS NULL;

CREATE OR REPLACE FUNCTION localfix_create_provider_review(
  p_customer_id INTEGER,
  p_provider_id INTEGER,
  p_rating INTEGER,
  p_comment TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  review_row reviews%ROWTYPE;
  average_rating NUMERIC(3, 2);
  review_count INTEGER;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'INVALID_REVIEW_RATING' USING ERRCODE = 'P0001';
  END IF;
  IF p_comment IS NOT NULL AND char_length(p_comment) > 2000 THEN
    RAISE EXCEPTION 'REVIEW_COMMENT_TOO_LONG' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1
  FROM users
  WHERE id = p_customer_id AND role = 'customer' AND is_active = 1
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1 FROM providers WHERE id = p_provider_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO reviews (booking_id, customer_id, provider_id, rating, comment)
  VALUES (NULL, p_customer_id, p_provider_id, p_rating, p_comment)
  RETURNING * INTO review_row;

  SELECT ROUND(AVG(rating), 2), COUNT(*)::INTEGER
  INTO average_rating, review_count
  FROM reviews
  WHERE provider_id = p_provider_id;

  UPDATE providers
  SET avg_rating = COALESCE(average_rating, 0),
      total_reviews = review_count
  WHERE id = p_provider_id;

  RETURN jsonb_build_object(
    'review',
    jsonb_build_object(
      'id', review_row.id,
      'rating', review_row.rating,
      'comment', review_row.comment,
      'created_at', review_row.created_at
    ),
    'provider',
    jsonb_build_object(
      'id', p_provider_id,
      'avg_rating', COALESCE(average_rating, 0),
      'total_reviews', review_count
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION localfix_create_provider_review(INTEGER, INTEGER, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION localfix_create_provider_review(INTEGER, INTEGER, INTEGER, TEXT)
  TO service_role;

-- Apply after schema.sql to enable customer booking and booking lifecycle actions.

CREATE OR REPLACE FUNCTION localfix_parse_scheduled_start(p_slot TEXT)
RETURNS TIME
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  matched_time TEXT[];
  hour_value INTEGER;
BEGIN
  IF p_slot IS NULL THEN
    RETURN NULL;
  END IF;

  IF p_slot ~ '^\d{2}:\d{2}(:\d{2})?$' THEN
    RETURN p_slot::TIME;
  END IF;

  matched_time := regexp_match(
    p_slot,
    '^\s*(\d{1,2}):([0-5]\d)\s*(AM|PM)',
    'i'
  );
  IF matched_time IS NULL THEN
    RETURN NULL;
  END IF;

  hour_value := matched_time[1]::INTEGER % 12;
  IF upper(matched_time[3]) = 'PM' THEN
    hour_value := hour_value + 12;
  END IF;
  RETURN make_time(hour_value, matched_time[2]::INTEGER, 0);
END;
$$;

CREATE OR REPLACE FUNCTION localfix_create_booking(
  p_customer_id INTEGER,
  p_provider_id INTEGER,
  p_service_id INTEGER,
  p_scheduled_date DATE,
  p_scheduled_start TIME,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_pincode TEXT,
  p_notes TEXT,
  p_payment_method TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  service_row RECORD;
  booking_row bookings%ROWTYPE;
  address_id INTEGER;
  service_amount NUMERIC(10, 2);
  protection_fee NUMERIC(10, 2) := 50.00;
  booking_total NUMERIC(10, 2);
  payment_method TEXT;
BEGIN
  IF p_scheduled_date IS NULL
    OR p_scheduled_date < CURRENT_DATE
    OR p_scheduled_start IS NULL THEN
    RAISE EXCEPTION 'INVALID_BOOKING_TIME' USING ERRCODE = 'P0001';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'online') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD' USING ERRCODE = 'P0001';
  END IF;
  IF p_notes IS NOT NULL AND char_length(p_notes) > 1000 THEN
    RAISE EXCEPTION 'BOOKING_DESCRIPTION_TOO_LONG' USING ERRCODE = 'P0001';
  END IF;
  IF p_address_line IS NULL OR char_length(trim(p_address_line)) < 5
    OR p_city IS NULL OR char_length(trim(p_city)) < 2
    OR p_state IS NULL OR char_length(trim(p_state)) < 2
    OR p_pincode IS NULL OR char_length(trim(p_pincode)) < 3 THEN
    RAISE EXCEPTION 'INVALID_SERVICE_ADDRESS' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1
  FROM users
  WHERE id = p_customer_id AND role = 'customer' AND is_active = 1
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  -- Locking the provider serializes competing booking requests for that provider.
  PERFORM 1
  FROM providers
  WHERE id = p_provider_id
    AND verification_status = 'approved'
    AND is_available = 1
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_BOOKABLE' USING ERRCODE = 'P0001';
  END IF;

  SELECT
    provider_service.custom_price,
    provider_service.price_type,
    service.duration_mins,
    service.name AS service_name
  INTO service_row
  FROM provider_services AS provider_service
  JOIN services AS service ON service.id = provider_service.service_id
  WHERE provider_service.provider_id = p_provider_id
    AND provider_service.service_id = p_service_id
    AND provider_service.is_active = 1
    AND service.is_active = 1
  FOR KEY SHARE OF provider_service, service;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SERVICE_NOT_OFFERED' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM availability
    WHERE provider_id = p_provider_id
      AND day_of_week = EXTRACT(DOW FROM p_scheduled_date)::INTEGER
      AND is_available = 1
      AND start_time <= p_scheduled_start
      AND end_time >= p_scheduled_start + make_interval(mins => service_row.duration_mins)
  ) THEN
    RAISE EXCEPTION 'SLOT_OUTSIDE_AVAILABILITY' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM bookings AS booking
    JOIN services AS booked_service ON booked_service.id = booking.service_id
    CROSS JOIN LATERAL (
      SELECT localfix_parse_scheduled_start(booking.scheduled_slot) AS starts_at
    ) AS parsed
    WHERE booking.provider_id = p_provider_id
      AND booking.scheduled_date = p_scheduled_date
      AND booking.status IN ('pending', 'accepted', 'in_progress')
      AND parsed.starts_at IS NOT NULL
      AND parsed.starts_at <
        p_scheduled_start + make_interval(mins => service_row.duration_mins)
      AND parsed.starts_at + make_interval(mins => booked_service.duration_mins) >
        p_scheduled_start
  ) THEN
    RAISE EXCEPTION 'SLOT_CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  service_amount := CASE
    WHEN service_row.price_type = 'hourly'
      THEN ROUND(service_row.custom_price * service_row.duration_mins / 60.0, 2)
    ELSE ROUND(service_row.custom_price, 2)
  END;
  booking_total := service_amount + protection_fee;

  INSERT INTO addresses (user_id, label, address_line, city, state, pincode)
  VALUES (
    p_customer_id,
    'Service',
    trim(p_address_line),
    trim(p_city),
    trim(p_state),
    trim(p_pincode)
  )
  RETURNING id INTO address_id;

  INSERT INTO bookings (
    customer_id,
    provider_id,
    service_id,
    address_id,
    scheduled_date,
    scheduled_slot,
    status,
    total_amount,
    notes
  )
  VALUES (
    p_customer_id,
    p_provider_id,
    p_service_id,
    address_id,
    p_scheduled_date,
    to_char(p_scheduled_start, 'HH24:MI'),
    'pending',
    booking_total,
    NULLIF(trim(p_notes), '')
  )
  RETURNING * INTO booking_row;

  payment_method := CASE WHEN p_payment_method = 'online' THEN 'card' ELSE 'cash' END;
  INSERT INTO payments (booking_id, amount, method, status)
  VALUES (booking_row.id, booking_total, payment_method, 'pending');

  RETURN jsonb_build_object(
    'booking',
    jsonb_build_object(
      'id', booking_row.id,
      'provider_id', booking_row.provider_id,
      'service_id', booking_row.service_id,
      'scheduled_date', booking_row.scheduled_date,
      'scheduled_slot', booking_row.scheduled_slot,
      'status', booking_row.status,
      'total_amount', booking_row.total_amount,
      'notes', booking_row.notes
    ),
    'price_summary',
    jsonb_build_object(
      'service_amount', service_amount,
      'protection_fee', protection_fee,
      'total_amount', booking_total
    ),
    'payment_method', p_payment_method
  );
END;
$$;

REVOKE ALL ON FUNCTION localfix_parse_scheduled_start(TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_create_booking(
  INTEGER, INTEGER, INTEGER, DATE, TIME, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION localfix_parse_scheduled_start(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION localfix_create_booking(
  INTEGER, INTEGER, INTEGER, DATE, TIME, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) TO service_role;

CREATE OR REPLACE FUNCTION localfix_reschedule_booking(
  p_customer_id INTEGER,
  p_booking_id INTEGER,
  p_scheduled_date DATE,
  p_scheduled_start TIME
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  booking_row bookings%ROWTYPE;
  target_provider_id INTEGER;
  service_duration INTEGER;
BEGIN
  IF p_scheduled_date IS NULL
    OR p_scheduled_date < CURRENT_DATE
    OR p_scheduled_start IS NULL THEN
    RAISE EXCEPTION 'INVALID_BOOKING_TIME' USING ERRCODE = 'P0001';
  END IF;

  SELECT provider_id INTO target_provider_id
  FROM bookings
  WHERE id = p_booking_id AND customer_id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1
  FROM providers
  WHERE id = target_provider_id
    AND verification_status = 'approved'
    AND is_available = 1
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_BOOKABLE' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO booking_row
  FROM bookings
  WHERE id = p_booking_id AND customer_id = p_customer_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF booking_row.status NOT IN ('pending', 'accepted') THEN
    RAISE EXCEPTION 'BOOKING_NOT_RESCHEDULABLE' USING ERRCODE = 'P0001';
  END IF;

  SELECT duration_mins INTO service_duration
  FROM services
  WHERE id = booking_row.service_id AND is_active = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SERVICE_NOT_OFFERED' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM availability
    WHERE provider_id = target_provider_id
      AND day_of_week = EXTRACT(DOW FROM p_scheduled_date)::INTEGER
      AND is_available = 1
      AND start_time <= p_scheduled_start
      AND end_time >= p_scheduled_start + make_interval(mins => service_duration)
  ) THEN
    RAISE EXCEPTION 'SLOT_OUTSIDE_AVAILABILITY' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM bookings AS other_booking
    JOIN services AS other_service ON other_service.id = other_booking.service_id
    CROSS JOIN LATERAL (
      SELECT localfix_parse_scheduled_start(other_booking.scheduled_slot) AS starts_at
    ) AS parsed
    WHERE other_booking.id <> p_booking_id
      AND other_booking.provider_id = target_provider_id
      AND other_booking.scheduled_date = p_scheduled_date
      AND other_booking.status IN ('pending', 'accepted', 'in_progress')
      AND parsed.starts_at IS NOT NULL
      AND parsed.starts_at <
        p_scheduled_start + make_interval(mins => service_duration)
      AND parsed.starts_at + make_interval(mins => other_service.duration_mins) >
        p_scheduled_start
  ) THEN
    RAISE EXCEPTION 'SLOT_CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  UPDATE bookings
  SET scheduled_date = p_scheduled_date,
      scheduled_slot = to_char(p_scheduled_start, 'HH24:MI')
  WHERE id = p_booking_id
  RETURNING * INTO booking_row;

  RETURN jsonb_build_object(
    'id', booking_row.id,
    'scheduled_date', booking_row.scheduled_date,
    'scheduled_slot', booking_row.scheduled_slot,
    'status', booking_row.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION localfix_create_booking_review(
  p_customer_id INTEGER,
  p_booking_id INTEGER,
  p_rating INTEGER,
  p_comment TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  target_provider_id INTEGER;
  booking_row bookings%ROWTYPE;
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

  SELECT provider_id INTO target_provider_id
  FROM bookings
  WHERE id = p_booking_id
    AND customer_id = p_customer_id
    AND status = 'completed';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_REVIEWABLE' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1 FROM providers WHERE id = target_provider_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO booking_row
  FROM bookings
  WHERE id = p_booking_id
    AND customer_id = p_customer_id
    AND status = 'completed'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_REVIEWABLE' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO reviews (booking_id, customer_id, provider_id, rating, comment)
  VALUES (p_booking_id, p_customer_id, target_provider_id, p_rating, NULLIF(trim(p_comment), ''))
  RETURNING * INTO review_row;

  SELECT ROUND(AVG(rating), 2), COUNT(*)::INTEGER
  INTO average_rating, review_count
  FROM reviews
  WHERE provider_id = target_provider_id;

  UPDATE providers
  SET avg_rating = COALESCE(average_rating, 0),
      total_reviews = review_count
  WHERE id = target_provider_id;

  RETURN jsonb_build_object(
    'review',
    jsonb_build_object(
      'id', review_row.id,
      'booking_id', review_row.booking_id,
      'rating', review_row.rating,
      'comment', review_row.comment,
      'created_at', review_row.created_at
    ),
    'provider',
    jsonb_build_object(
      'id', target_provider_id,
      'avg_rating', COALESCE(average_rating, 0),
      'total_reviews', review_count
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION localfix_record_booking_payment(
  p_customer_id INTEGER,
  p_booking_id INTEGER,
  p_method TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  booking_row bookings%ROWTYPE;
  payment_row payments%ROWTYPE;
  stored_method TEXT;
  payment_status TEXT;
  transaction_reference TEXT;
  has_existing_payment BOOLEAN;
BEGIN
  IF p_method IS NULL OR p_method NOT IN ('cash', 'online') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO booking_row
  FROM bookings
  WHERE id = p_booking_id AND customer_id = p_customer_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF booking_row.status IN ('cancelled', 'rejected') THEN
    RAISE EXCEPTION 'BOOKING_NOT_PAYABLE' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO payment_row
  FROM payments
  WHERE booking_id = p_booking_id
  ORDER BY id DESC
  LIMIT 1
  FOR UPDATE;
  has_existing_payment := FOUND;
  IF has_existing_payment AND payment_row.status = 'paid' THEN
    RAISE EXCEPTION 'PAYMENT_ALREADY_RECORDED' USING ERRCODE = 'P0001';
  END IF;

  stored_method := CASE WHEN p_method = 'online' THEN 'card' ELSE 'cash' END;
  payment_status := CASE WHEN p_method = 'online' THEN 'paid' ELSE 'pending' END;
  transaction_reference := CASE
    WHEN p_method = 'online'
      THEN 'LOCALFIX-TEST-' || p_booking_id || '-' || floor(extract(epoch FROM clock_timestamp()))::BIGINT
    ELSE NULL
  END;

  IF has_existing_payment THEN
    UPDATE payments
    SET method = stored_method,
        status = payment_status,
        transaction_ref = transaction_reference,
        paid_at = CASE WHEN p_method = 'online' THEN CURRENT_TIMESTAMP ELSE NULL END
    WHERE id = payment_row.id
    RETURNING * INTO payment_row;
  ELSE
    INSERT INTO payments (
      booking_id, amount, method, status, transaction_ref, paid_at
    )
    VALUES (
      p_booking_id,
      booking_row.total_amount,
      stored_method,
      payment_status,
      transaction_reference,
      CASE WHEN p_method = 'online' THEN CURRENT_TIMESTAMP ELSE NULL END
    )
    RETURNING * INTO payment_row;
  END IF;

  RETURN jsonb_build_object(
    'id', payment_row.id,
    'booking_id', payment_row.booking_id,
    'amount', payment_row.amount,
    'method', CASE WHEN payment_row.method = 'card' THEN 'online' ELSE 'cash' END,
    'status', payment_row.status,
    'transaction_ref', payment_row.transaction_ref,
    'paid_at', payment_row.paid_at
  );
END;
$$;

REVOKE ALL ON FUNCTION localfix_reschedule_booking(INTEGER, INTEGER, DATE, TIME)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_create_booking_review(INTEGER, INTEGER, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_record_booking_payment(INTEGER, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION localfix_reschedule_booking(INTEGER, INTEGER, DATE, TIME)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_create_booking_review(INTEGER, INTEGER, INTEGER, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_record_booking_payment(INTEGER, INTEGER, TEXT)
  TO service_role;

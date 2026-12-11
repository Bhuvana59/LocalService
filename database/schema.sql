-- LocalFix schema for Supabase PostgreSQL.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  photo_path VARCHAR(255),
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'provider', 'admin')),
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(60) NOT NULL DEFAULT 'Home',
  address_line VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(20) NOT NULL,
  is_default SMALLINT NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS providers (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  skills VARCHAR(255) NOT NULL DEFAULT '',
  service_area VARCHAR(255) NOT NULL DEFAULT '',
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  languages VARCHAR(255) NOT NULL DEFAULT '',
  bio TEXT,
  experience_years INTEGER NOT NULL DEFAULT 0,
  service_radius INTEGER NOT NULL DEFAULT 10,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  is_available SMALLINT NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
  avg_rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  total_reviews INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_provider_search_location
  ON providers (verification_status, is_available, latitude, longitude);

CREATE TABLE IF NOT EXISTS provider_documents (
  id SERIAL PRIMARY KEY,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  doc_type VARCHAR(80) NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'rejected')),
  admin_note VARCHAR(255),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(255),
  icon VARCHAR(80),
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  duration_mins INTEGER NOT NULL DEFAULT 60,
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS provider_services (
  id SERIAL PRIMARY KEY,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  custom_price NUMERIC(10, 2) NOT NULL,
  price_type VARCHAR(20) NOT NULL DEFAULT 'fixed'
    CHECK (price_type IN ('fixed', 'hourly')),
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  UNIQUE (provider_id, service_id)
);

CREATE TABLE IF NOT EXISTS availability (
  id SERIAL PRIMARY KEY,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_available SMALLINT NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1))
);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE RESTRICT,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
  scheduled_date DATE NOT NULL,
  scheduled_slot VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled')),
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  method VARCHAR(20) NOT NULL DEFAULT 'cash'
    CHECK (method IN ('cash', 'card', 'upi', 'wallet')),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'refunded', 'failed')),
  transaction_ref VARCHAR(120),
  paid_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_one_unbooked_per_customer_provider
  ON reviews (customer_id, provider_id)
  WHERE booking_id IS NULL;

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read SMALLINT NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_review', 'rejected', 'resolved', 'refunded')),
  refund_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  admin_resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION localfix_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_set_updated_at ON users;
CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION localfix_set_updated_at();

DROP TRIGGER IF EXISTS providers_set_updated_at ON providers;
CREATE TRIGGER providers_set_updated_at BEFORE UPDATE ON providers
  FOR EACH ROW EXECUTE FUNCTION localfix_set_updated_at();

DROP TRIGGER IF EXISTS bookings_set_updated_at ON bookings;
CREATE TRIGGER bookings_set_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION localfix_set_updated_at();

DROP TRIGGER IF EXISTS complaints_set_updated_at ON complaints;
CREATE TRIGGER complaints_set_updated_at BEFORE UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION localfix_set_updated_at();

CREATE OR REPLACE FUNCTION localfix_register_user(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_password_hash TEXT,
  p_role TEXT,
  p_skills TEXT,
  p_service_area TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  created_user users%ROWTYPE;
  created_provider providers%ROWTYPE;
  provider_result JSONB := NULL;
BEGIN
  INSERT INTO users (full_name, email, phone, password_hash, role)
  VALUES (p_full_name, p_email, p_phone, p_password_hash, p_role)
  RETURNING * INTO created_user;

  IF p_role = 'provider' THEN
    INSERT INTO providers (user_id, skills, service_area, verification_status)
    VALUES (created_user.id, p_skills, p_service_area, 'pending')
    RETURNING * INTO created_provider;
    provider_result := jsonb_build_object(
      'id', created_provider.id,
      'skills', created_provider.skills,
      'service_area', created_provider.service_area,
      'verification_status', created_provider.verification_status
    );
  END IF;

  RETURN jsonb_build_object(
    'user',
    jsonb_build_object(
      'id', created_user.id,
      'full_name', created_user.full_name,
      'email', created_user.email,
      'phone', created_user.phone,
      'role', created_user.role
    ),
    'provider',
    provider_result
  );
END;
$$;

CREATE OR REPLACE FUNCTION localfix_update_provider_account(
  p_user_id INTEGER,
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_bio TEXT,
  p_languages TEXT,
  p_service_area TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE users
  SET full_name = p_full_name, email = p_email, phone = p_phone
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  UPDATE providers
  SET bio = p_bio, languages = p_languages, service_area = p_service_area
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROVIDER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION localfix_update_user_action(
  p_user_id INTEGER,
  p_action TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  target_role TEXT;
  target_provider_id INTEGER;
BEGIN
  SELECT role INTO target_role
  FROM users
  WHERE id = p_user_id AND role IN ('customer', 'provider')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF p_action IN ('approve', 'reject') THEN
    IF target_role <> 'provider' THEN
      RAISE EXCEPTION 'NOT_A_PROVIDER' USING ERRCODE = 'P0001';
    END IF;

    SELECT id INTO target_provider_id
    FROM providers
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PROVIDER_NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    UPDATE providers
    SET verification_status = CASE WHEN p_action = 'approve' THEN 'approved' ELSE 'rejected' END
    WHERE id = target_provider_id;

    UPDATE provider_documents
    SET status = CASE WHEN p_action = 'approve' THEN 'verified' ELSE 'rejected' END
    WHERE provider_id = target_provider_id AND status = 'pending';
  ELSIF p_action IN ('block', 'unblock') THEN
    UPDATE users
    SET is_active = CASE WHEN p_action = 'unblock' THEN 1 ELSE 0 END
    WHERE id = p_user_id;
  ELSE
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION localfix_save_provider_service(
  p_provider_id INTEGER,
  p_row_id INTEGER,
  p_service_id INTEGER,
  p_custom_price NUMERIC,
  p_price_type TEXT,
  p_days INTEGER[],
  p_start_time TIME,
  p_end_time TIME
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  saved_id INTEGER;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM services WHERE id = p_service_id AND is_active = 1
  ) THEN
    RAISE EXCEPTION 'SERVICE_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF p_row_id IS NULL THEN
    INSERT INTO provider_services (provider_id, service_id, custom_price, price_type, is_active)
    VALUES (p_provider_id, p_service_id, p_custom_price, p_price_type, 1)
    RETURNING id INTO saved_id;
  ELSE
    SELECT id INTO saved_id
    FROM provider_services
    WHERE id = p_row_id AND provider_id = p_provider_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'SERVICE_LISTING_NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    UPDATE provider_services
    SET service_id = p_service_id, custom_price = p_custom_price, price_type = p_price_type
    WHERE id = saved_id;
  END IF;

  DELETE FROM availability WHERE provider_id = p_provider_id;
  INSERT INTO availability (provider_id, day_of_week, start_time, end_time, is_available)
  SELECT p_provider_id, available_day.day, p_start_time, p_end_time, 1
  FROM unnest(p_days) AS available_day(day);

  RETURN saved_id;
END;
$$;

CREATE OR REPLACE FUNCTION localfix_resolve_complaint(
  p_complaint_id INTEGER,
  p_status TEXT,
  p_resolution TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  target_complaint complaints%ROWTYPE;
  payment_record RECORD;
  computed_refund_amount NUMERIC(10, 2) := 0;
  refundable_count INTEGER := 0;
  status_label TEXT;
  refund_message TEXT := '';
BEGIN
  SELECT * INTO target_complaint
  FROM complaints
  WHERE id = p_complaint_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'COMPLAINT_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;
  IF target_complaint.status NOT IN ('open', 'in_review') THEN
    RAISE EXCEPTION 'COMPLAINT_ALREADY_RESOLVED' USING ERRCODE = 'P0001';
  END IF;
  IF p_status NOT IN ('refunded', 'rejected', 'resolved') THEN
    RAISE EXCEPTION 'INVALID_COMPLAINT_STATUS' USING ERRCODE = 'P0001';
  END IF;

  IF p_status = 'refunded' THEN
    FOR payment_record IN
      SELECT id, amount
      FROM payments
      WHERE booking_id = target_complaint.booking_id
        AND status IN ('paid', 'pending')
      ORDER BY id ASC
      FOR UPDATE
    LOOP
      computed_refund_amount := computed_refund_amount + payment_record.amount;
      refundable_count := refundable_count + 1;
    END LOOP;

    IF refundable_count = 0 THEN
      RAISE EXCEPTION 'NO_REFUNDABLE_PAYMENT' USING ERRCODE = 'P0001';
    END IF;

    UPDATE payments
    SET status = 'refunded'
    WHERE booking_id = target_complaint.booking_id
      AND status IN ('paid', 'pending');
  END IF;

  UPDATE complaints
  SET status = p_status,
      refund_amount = computed_refund_amount,
      admin_resolution = p_resolution
  WHERE id = p_complaint_id;

  status_label := CASE p_status
    WHEN 'refunded' THEN 'resolved with a refund'
    WHEN 'rejected' THEN 'reviewed and rejected'
    ELSE 'resolved'
  END;
  IF p_status = 'refunded' THEN
    refund_message := ' A refund of ' || to_char(computed_refund_amount, 'FM999999990.00') || ' has been issued.';
  END IF;

  INSERT INTO notifications (user_id, title, message)
  VALUES (
    target_complaint.user_id,
    'Complaint update',
    'Your complaint #' || p_complaint_id || ' has been ' || status_label || '.' ||
      refund_message || ' Resolution: ' || p_resolution
  );

  RETURN jsonb_build_object(
    'refund_amount', computed_refund_amount,
    'status_label', status_label
  );
END;
$$;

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

REVOKE ALL ON FUNCTION localfix_register_user(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_update_provider_account(INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_update_user_action(INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_save_provider_service(INTEGER, INTEGER, INTEGER, NUMERIC, TEXT, INTEGER[], TIME, TIME)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_resolve_complaint(INTEGER, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION localfix_create_provider_review(INTEGER, INTEGER, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION localfix_register_user(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_update_provider_account(INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_update_user_action(INTEGER, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_save_provider_service(INTEGER, INTEGER, INTEGER, NUMERIC, TEXT, INTEGER[], TIME, TIME)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_resolve_complaint(INTEGER, TEXT, TEXT)
  TO service_role;
GRANT EXECUTE ON FUNCTION localfix_create_provider_review(INTEGER, INTEGER, INTEGER, TEXT)
  TO service_role;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;

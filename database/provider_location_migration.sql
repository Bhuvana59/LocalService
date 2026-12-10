-- Apply once to databases created before provider coordinates were added.
ALTER TABLE providers
  ADD COLUMN latitude DECIMAL(10, 7) NULL,
  ADD COLUMN longitude DECIMAL(10, 7) NULL,
  ADD KEY idx_provider_search_location (verification_status, is_available, latitude, longitude);

-- Apply once to databases created before provider profile editing was added.
ALTER TABLE users
  ADD COLUMN photo_path VARCHAR(255) NULL;

ALTER TABLE providers
  ADD COLUMN languages VARCHAR(255) NOT NULL DEFAULT '';

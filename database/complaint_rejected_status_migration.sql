-- Apply once to databases created before complaint rejection was supported.
ALTER TABLE complaints
  MODIFY status ENUM('open', 'in_review', 'rejected', 'resolved', 'refunded')
  NOT NULL DEFAULT 'open';

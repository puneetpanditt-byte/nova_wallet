
USE nova_wallet;

ALTER TABLE transactions
ADD COLUMN request_hash CHAR(64) NULL
AFTER idempotency_key;

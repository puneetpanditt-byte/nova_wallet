
USE nova_wallet;

-- =====================================
-- TRANSACTIONS TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS transactions (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    public_id CHAR(36) NOT NULL UNIQUE,

    idempotency_key VARCHAR(100) NOT NULL,

    sender_wallet_id BIGINT UNSIGNED NOT NULL,

    receiver_wallet_id BIGINT UNSIGNED NOT NULL,

    amount_paise BIGINT UNSIGNED NOT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    status ENUM(
        'COMPLETED',
        'REVERSED'
    ) NOT NULL DEFAULT 'COMPLETED',

    description VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_transaction_sender
        FOREIGN KEY (sender_wallet_id)
        REFERENCES wallets(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_transaction_receiver
        FOREIGN KEY (receiver_wallet_id)
        REFERENCES wallets(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_transaction_amount
        CHECK (amount_paise > 0),

    CONSTRAINT chk_different_wallets
        CHECK (sender_wallet_id <> receiver_wallet_id),

    UNIQUE KEY uq_sender_idempotency (
        sender_wallet_id,
        idempotency_key
    ),

    INDEX idx_sender_wallet (sender_wallet_id, created_at),

    INDEX idx_receiver_wallet (receiver_wallet_id, created_at)

) ENGINE=InnoDB;


-- =====================================
-- LEDGER ENTRIES TABLE
-- =====================================

CREATE TABLE IF NOT EXISTS ledger_entries (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    transaction_id BIGINT UNSIGNED NOT NULL,

    wallet_id BIGINT UNSIGNED NOT NULL,

    entry_type ENUM(
        'DEBIT',
        'CREDIT'
    ) NOT NULL,

    amount_paise BIGINT UNSIGNED NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_ledger_transaction
        FOREIGN KEY (transaction_id)
        REFERENCES transactions(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_ledger_wallet
        FOREIGN KEY (wallet_id)
        REFERENCES wallets(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_ledger_amount
        CHECK (amount_paise > 0),

    UNIQUE KEY uq_transaction_wallet_entry (
        transaction_id,
        wallet_id,
        entry_type
    ),

    INDEX idx_ledger_wallet (wallet_id, created_at)

) ENGINE=InnoDB;

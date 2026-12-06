
USE nova_wallet;

CREATE TABLE IF NOT EXISTS wallet_qr_codes (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    wallet_id BIGINT UNSIGNED NOT NULL UNIQUE,

    token_hash CHAR(64) NOT NULL UNIQUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    revoked_at DATETIME DEFAULT NULL,

    CONSTRAINT fk_qr_wallet
        FOREIGN KEY (wallet_id)
        REFERENCES wallets(id)
        ON DELETE RESTRICT,

    INDEX idx_qr_revoked (revoked_at)

) ENGINE=InnoDB;

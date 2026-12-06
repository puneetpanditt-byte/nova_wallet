
USE nova_wallet;

CREATE TABLE IF NOT EXISTS refresh_tokens (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    user_id BIGINT UNSIGNED NOT NULL,

    family_id CHAR(36) NOT NULL,

    token_hash CHAR(64) NOT NULL UNIQUE,

    user_agent VARCHAR(500) DEFAULT NULL,

    ip_address VARCHAR(45) DEFAULT NULL,

    expires_at DATETIME NOT NULL,

    revoked_at DATETIME DEFAULT NULL,

    replaced_by_hash CHAR(64) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_refresh_tokens_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    INDEX idx_refresh_user_family (user_id, family_id),

    INDEX idx_refresh_family (family_id),

    INDEX idx_refresh_expires (expires_at)

) ENGINE=InnoDB;

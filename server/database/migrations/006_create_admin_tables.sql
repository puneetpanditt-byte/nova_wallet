
USE nova_wallet;

-- ==========================================
-- ADMIN ACCOUNTS
-- ==========================================

CREATE TABLE IF NOT EXISTS admin_accounts (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    name VARCHAR(100) NOT NULL,

    email VARCHAR(150) NOT NULL UNIQUE,

    password_hash VARCHAR(255) NOT NULL,

    role ENUM(
        'SUPER_ADMIN',
        'ADMIN',
        'SUPPORT'
    ) NOT NULL DEFAULT 'ADMIN',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    last_login_at DATETIME DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP

) ENGINE=InnoDB;


-- ==========================================
-- ADMIN SESSIONS
-- ==========================================

CREATE TABLE IF NOT EXISTS admin_sessions (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    admin_id BIGINT UNSIGNED NOT NULL,

    jti CHAR(36) NOT NULL UNIQUE,

    ip_address VARCHAR(45) DEFAULT NULL,

    user_agent VARCHAR(500) DEFAULT NULL,

    expires_at DATETIME NOT NULL,

    revoked_at DATETIME DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_admin_session_account
        FOREIGN KEY (admin_id)
        REFERENCES admin_accounts(id)
        ON DELETE RESTRICT,

    INDEX idx_admin_session_account (admin_id),

    INDEX idx_admin_session_expiry (expires_at)

) ENGINE=InnoDB;


-- ==========================================
-- ADMIN AUDIT LOGS
-- ==========================================

CREATE TABLE IF NOT EXISTS admin_audit_logs (

    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    admin_id BIGINT UNSIGNED NOT NULL,

    action VARCHAR(100) NOT NULL,

    target_type VARCHAR(50) DEFAULT NULL,

    target_id VARCHAR(100) DEFAULT NULL,

    details JSON DEFAULT NULL,

    ip_address VARCHAR(45) DEFAULT NULL,

    user_agent VARCHAR(500) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_admin_audit_account
        FOREIGN KEY (admin_id)
        REFERENCES admin_accounts(id)
        ON DELETE RESTRICT,

    INDEX idx_admin_audit_admin (admin_id),

    INDEX idx_admin_audit_action (action),

    INDEX idx_admin_audit_created (created_at)

) ENGINE=InnoDB;

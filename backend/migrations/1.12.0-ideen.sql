-- Eigenständige Nachrichten. Keine Verknüpfung mit Anzeigen, Bewertungen oder Testern.
CREATE TABLE IF NOT EXISTS general_feedback (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    category ENUM('idee','design','technik','sonstiges') NOT NULL,
    message VARCHAR(1000) NOT NULL,
    created_utc DATETIME NOT NULL,
    daily_slot BINARY(32) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_daily_slot (daily_slot),
    KEY idx_general_created (created_utc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

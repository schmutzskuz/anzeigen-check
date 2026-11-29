-- Datenbankschema für TagCheck (MySQL 8 / MariaDB 10.4+)
-- Gespeichert werden nur Hashes und wenige Metadaten, keine Fotos und keine Volltexte.

CREATE TABLE IF NOT EXISTS ads (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    platform     VARCHAR(20) CHARACTER SET ascii NOT NULL,
    ad_id        VARCHAR(20) CHARACTER SET ascii NOT NULL,
    seller_hash  CHAR(64) CHARACTER SET ascii NOT NULL,
    title_hash   BIGINT UNSIGNED NULL,
    desc_hash    BIGINT UNSIGNED NULL,
    price_cents  INT NULL,
    category     VARCHAR(100) NULL,
    plz2         CHAR(2) CHARACTER SET ascii NULL,
    first_seen   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_ads_platform_ad (platform, ad_id),
    KEY idx_ads_last_seen (last_seen),
    KEY idx_ads_category (platform, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ad_images (
    id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    ad_ref    BIGINT UNSIGNED NOT NULL,
    position  TINYINT UNSIGNED NOT NULL,
    dhash     BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    KEY idx_ad_images_dhash (dhash),
    KEY idx_ad_images_ad (ad_ref),
    CONSTRAINT fk_ad_images_ad FOREIGN KEY (ad_ref) REFERENCES ads (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limit (
    ip_hash      CHAR(64) CHARACTER SET ascii NOT NULL,
    window_start INT UNSIGNED NOT NULL,
    `count`      INT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (ip_hash, window_start),
    KEY idx_rate_limit_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hashes der einzelnen Titelwörter (FNV-1a-64, keine Klartexte), für den Preisvergleich über
-- eine Variante: Anzeigen, deren Titel alle Wörter von z. B. "switch 2 zelda edition" enthält.
CREATE TABLE IF NOT EXISTS ad_words (
    ad_ref     BIGINT UNSIGNED NOT NULL,
    word_hash  BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (ad_ref, word_hash),
    KEY idx_ad_words_hash (word_hash),
    CONSTRAINT fk_ad_words_ad FOREIGN KEY (ad_ref) REFERENCES ads (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satz-Fingerabdrücke (FNV-1a-64 je normalisiertem Satz ab 8 Wörtern, kein Klartext), auch aus
-- den Textauszügen von Suchergebnissen und Verkäuferlisten. seller_key = SHA-256 aus Plattform und
-- Nutzernummer (nicht der Verkäufer-Hash aus ads: Für fremde Anzeigen kennt die Erweiterung nur
-- die Nutzernummer). Eigenständig, damit auch Anzeigen ohne Eintrag in ads Sätze haben können.
CREATE TABLE IF NOT EXISTS ad_sentences (
    platform       VARCHAR(20) CHARACTER SET ascii NOT NULL,
    ad_id          VARCHAR(20) CHARACTER SET ascii NOT NULL,
    sentence_hash  BIGINT UNSIGNED NOT NULL,
    seller_key     CHAR(64) CHARACTER SET ascii NOT NULL,
    last_seen      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (platform, ad_id, sentence_hash),
    KEY idx_ad_sentences_hash (sentence_hash),
    KEY idx_ad_sentences_last_seen (last_seen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Marktpreis je Suchanfrage: Meldungen einzelner Nutzer (Median und Zahl der Vergleichsangebote).
-- query_hash = FNV-1a-64 aus normalisierter Suchanfrage und Kategorie, reporter_hash = SHA-256 aus
-- IP und Salt (wie rate_limit, keine IP im Klartext). Ausgeliefert wird ein Marktpreis erst, wenn
-- mindestens 2 verschiedene Nutzer innerhalb von 24 h Mediane gemeldet haben, die höchstens 15 %
-- auseinanderliegen (dann deren Mittelwert). Die Tabelle market_prices (Backend 0.9.0) wird nicht
-- mehr genutzt und kann gelöscht werden.
CREATE TABLE IF NOT EXISTS market_reports (
    platform       VARCHAR(20) CHARACTER SET ascii NOT NULL,
    query_hash     BIGINT UNSIGNED NOT NULL,
    reporter_hash  CHAR(64) CHARACTER SET ascii NOT NULL,
    median_cents   INT UNSIGNED NOT NULL,
    price_count    SMALLINT UNSIGNED NOT NULL,
    reported_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (platform, query_hash, reporter_hash),
    KEY idx_market_reports_reported (reported_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

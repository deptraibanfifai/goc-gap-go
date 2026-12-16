-- For installations that do not use Hibernate ddl-auto=update. Run once on an existing database.
ALTER TABLE conversations ADD COLUMN wallpaper_url VARCHAR(250) NULL;
CREATE TABLE password_resets (
    email VARCHAR(254) PRIMARY KEY,
    code_hash VARCHAR(100) NOT NULL,
    sent_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0
);

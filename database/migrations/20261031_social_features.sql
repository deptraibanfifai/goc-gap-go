-- For an existing database. Run once after taking a backup; do not re-run init.sql.
USE goc_gap_go_db;
ALTER TABLE meeting_profiles ADD COLUMN website_url VARCHAR(300) NULL;
ALTER TABLE community_posts ADD COLUMN media_url VARCHAR(250) NULL;
ALTER TABLE community_posts ADD COLUMN media_type VARCHAR(10) NULL;
ALTER TABLE community_posts ADD COLUMN updated_at DATETIME NULL;
ALTER TABLE community_likes ADD COLUMN type VARCHAR(12) NOT NULL DEFAULT 'LIKE';

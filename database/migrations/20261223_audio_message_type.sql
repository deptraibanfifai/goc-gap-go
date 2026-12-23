-- Append AUDIO while preserving all existing message types and default values.
ALTER TABLE messages
    MODIFY COLUMN message_type ENUM('TEXT','SYSTEM','AI','IMAGE','FILE','AUDIO') DEFAULT 'TEXT';

ALTER TABLE classer_direct_messages ADD COLUMN edited_at TEXT;
--> statement-breakpoint
ALTER TABLE classer_direct_messages ADD COLUMN attachment_ids TEXT NOT NULL DEFAULT '[]';

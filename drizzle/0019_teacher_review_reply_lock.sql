ALTER TABLE classer_teacher_reviews ADD COLUMN reply_locked INTEGER NOT NULL DEFAULT 0 CHECK(reply_locked IN (0,1));
--> statement-breakpoint
UPDATE classer_teacher_reviews SET reply_locked=1 WHERE reply IS NOT NULL;
--> statement-breakpoint
ALTER TABLE classer_teacher_reviews ADD COLUMN reply_edited_at TEXT;

CREATE TABLE classer_teacher_reviews (
 id TEXT PRIMARY KEY NOT NULL,
 student_account_id TEXT NOT NULL REFERENCES classer_accounts(id) ON DELETE CASCADE,
 teacher_id TEXT NOT NULL REFERENCES teacher_public_profiles(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL,
 student_name TEXT NOT NULL,
 course TEXT NOT NULL,
 rating INTEGER NOT NULL CHECK(rating BETWEEN 0 AND 5),
 body TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 edited_at TEXT,
 reply TEXT,
 reply_status TEXT CHECK(reply_status IN ('pending','approved','rejected')),
 created_at TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 UNIQUE(student_account_id,teacher_id,course_id)
);
--> statement-breakpoint
CREATE INDEX classer_reviews_public ON classer_teacher_reviews(teacher_id,status,active,created_at);
--> statement-breakpoint
CREATE INDEX classer_reviews_moderation ON classer_teacher_reviews(status,reply_status,created_at);

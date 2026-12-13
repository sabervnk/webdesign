CREATE TABLE IF NOT EXISTS classer_student_meet_links (
 owner_id TEXT NOT NULL REFERENCES teacher_workspaces(owner_id) ON DELETE CASCADE,
 student_id TEXT NOT NULL,
 meet_url TEXT NOT NULL,
 PRIMARY KEY (owner_id, student_id)
);
--> statement-breakpoint
ALTER TABLE classer_online_class_links ADD COLUMN inherit_default INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS classer_online_class_links (
 owner_id TEXT NOT NULL REFERENCES teacher_workspaces(owner_id) ON DELETE CASCADE,
 session_id TEXT NOT NULL,
 student_id TEXT NOT NULL,
 meet_url TEXT NOT NULL,
 PRIMARY KEY (owner_id, session_id)
);

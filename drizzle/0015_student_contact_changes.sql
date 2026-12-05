CREATE TABLE classer_student_contact_changes (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL REFERENCES classer_accounts(id) ON DELETE CASCADE,
 epoch INTEGER NOT NULL,
 field TEXT NOT NULL CHECK(field IN ('email','phone')),
 value TEXT NOT NULL,
 email_before TEXT NOT NULL,
 phone_before TEXT NOT NULL,
 email_digest TEXT NOT NULL,
 phone_digest TEXT NOT NULL,
 expires INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 ready INTEGER NOT NULL DEFAULT 0,
 completed_at TEXT
);
--> statement-breakpoint
CREATE INDEX classer_student_contact_by_account ON classer_student_contact_changes(account_id,expires);
--> statement-breakpoint
CREATE INDEX classer_student_contact_recent ON classer_student_contact_changes(completed_at) WHERE completed_at IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER apply_classer_student_contact_change AFTER UPDATE OF completed_at ON classer_student_contact_changes
WHEN OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
BEGIN
 UPDATE classer_accounts
 SET email=CASE WHEN NEW.field='email' THEN NEW.value ELSE email END,
 phone=CASE WHEN NEW.field='phone' THEN NEW.value ELSE phone END,
 epoch=epoch+1
 WHERE id=NEW.account_id;
 UPDATE classer_student_contact_changes
 SET value='',email_before='',phone_before='',email_digest='',phone_digest=''
 WHERE id=NEW.id;
END;

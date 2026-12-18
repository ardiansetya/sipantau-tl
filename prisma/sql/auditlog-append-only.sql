-- Second layer for F-21: an application DB user that can only INSERT/SELECT on AuditLog.
-- Run as root after `prisma migrate deploy`, then point the app's DATABASE_URL at `app_user`.
-- Migrations and seeding keep using the root/owner account.

CREATE USER IF NOT EXISTS 'app_user'@'%' IDENTIFIED BY 'change-me';

GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`User` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`Unit` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`Assignment` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`AssignmentMember` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`Finding` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`Recommendation` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`FollowUp` TO 'app_user'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON sisten_audit.`Attachment` TO 'app_user'@'%';

-- Append-only: no UPDATE or DELETE.
GRANT SELECT, INSERT ON sisten_audit.`AuditLog` TO 'app_user'@'%';

FLUSH PRIVILEGES;

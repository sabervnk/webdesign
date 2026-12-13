// SQL fragments accept only server-owned column names, never user input.
export function teachingOwner(column:'owner_id'|'p.owner_id'|'teacher_public_profiles.owner_id'|'a.teacher_id'){
 return `NOT EXISTS(SELECT 1 FROM classer_accounts inactive_account WHERE inactive_account.id=${column} AND (inactive_account.active=0 OR inactive_account.role<>'teacher')) AND NOT EXISTS(SELECT 1 FROM classer_accounts admin_account WHERE admin_account.id=${column} AND admin_account.role='admin') AND NOT EXISTS(SELECT 1 FROM classer_administrator_ids admin_owner WHERE admin_owner.owner_id=${column}) AND NOT EXISTS(SELECT 1 FROM classer_suspended_legacy_teachers s WHERE s.owner_id=${column} AND NOT EXISTS(SELECT 1 FROM classer_accounts a WHERE a.id=s.owner_id))`;
}

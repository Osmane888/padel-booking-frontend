export function getRoleLabel(role: string | undefined | null): string {
  const value = String(role || '').trim();

  if (value === 'AdminGlobal' || value === 'ADMIN_GLOBAL') return 'Administrateur global';
  if (value === 'AdminClub' || value === 'ADMIN_SITE') return 'Administrateur du site';

  return 'Membre';
}

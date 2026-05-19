export type UserRole = 'User' | 'AdminClub' | 'AdminGlobal';
export type MemberType = 'FREE' | 'SITE' | 'GLOBAL';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  city: string;
  level: string;
  matricule: string;
  role: UserRole;

  siteId?: number;
  siteName?: string;

  memberType?: MemberType;
  active?: boolean;

  bookingBlockedUntil?: string;

  createdAt: string;
}

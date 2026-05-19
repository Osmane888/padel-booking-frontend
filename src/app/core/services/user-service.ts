import { Injectable, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { MemberApiService, BackendCreateMemberRequestDTO, BackendMemberResponseDTO } from './member-api.service';
import { MemberType, User, UserRole } from '../../models/user.model';

const CURRENT_USER_STORAGE_KEY = 'pb_current_user';
const CURRENT_USER_MATRICULE_STORAGE_KEY = 'pb_current_user_matricule';

type RegisterPayload = Omit<User, 'id' | 'matricule' | 'role' | 'createdAt'> & {
  memberType: MemberType;
  role?: UserRole;
};

@Injectable({ providedIn: 'root' })
export class UserService {
  private memberApiService = inject(MemberApiService);

  private usersState = signal<User[]>([]);
  currentUser = signal<User | null>(null);

  constructor() {
    this.refreshUsers();
    this.restoreCurrentUserFromStorage();
  }

  refreshUsers(): void {
    this.memberApiService.getMembers().subscribe(users => {
      const mapped = users.map(user => this.mapBackendUser(user));
      this.usersState.set(mapped);

      const current = this.currentUser();
      if (current) {
        const fresh = mapped.find(user => user.matricule === current.matricule) ?? null;
        this.currentUser.set(fresh);
        if (fresh) {
          localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(fresh));
        }
      }
    });
  }

  register(payload: RegisterPayload): Observable<User | null> {
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      throw new Error('L’email est obligatoire.');
    }

    if (payload.memberType === 'SITE' && !String(payload.siteName || '').trim() && !payload.siteId) {
      throw new Error('Le site est obligatoire pour un membre SITE.');
    }

    const request: BackendCreateMemberRequestDTO = {
      matricule: null,
      firstName: String(payload.firstName || '').trim(),
      lastName: String(payload.lastName || '').trim(),
      email: normalizedEmail,
      phone: this.nullIfBlank(payload.phone),
      city: this.nullIfBlank(payload.city),
      level: this.nullIfBlank(payload.level),
      memberType: payload.memberType,
      role: this.mapFrontendRoleToBackend(payload.role ?? 'User'),
      siteId: payload.siteId ?? null,
      active: payload.active ?? true,
    };

    return this.memberApiService.createMember(request).pipe(
      map(result => (result ? this.mapBackendUser(result) : null)),
      tap(user => {
        if (!user) return;

        this.usersState.update(users => {
          const next = [...users.filter(item => item.matricule !== user.matricule), user];
          return next.sort((a, b) =>
            `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)
          );
        });

        this.persistCurrentUser(user);
      })
    );
  }

  createUser(payload: RegisterPayload): Observable<User | null> {
    return this.register(payload);
  }

  loginByEmail(email: string): Observable<User | null> {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) return of(null);

    const existing = this.listUsers().find(
      item => String(item.email || '').trim().toLowerCase() === normalizedEmail
    );

    if (existing) {
      this.persistCurrentUser(existing);
      return of(existing);
    }

    this.refreshUsers();

    const refreshed = this.listUsers().find(
      item => String(item.email || '').trim().toLowerCase() === normalizedEmail
    );

    if (refreshed) {
      this.persistCurrentUser(refreshed);
      return of(refreshed);
    }

    return of(null);
  }

  loginByMatricule(matricule: string): Observable<User | null> {
    const normalizedMatricule = String(matricule || '').trim().toUpperCase();
    if (!normalizedMatricule) return of(null);

    return this.memberApiService.getMemberByMatricule(normalizedMatricule).pipe(
      map(result => (result ? this.mapBackendUser(result) : null)),
      tap(user => {
        if (!user) return;

        this.usersState.update(users => {
          const next = [...users.filter(item => item.matricule !== user.matricule), user];
          return next.sort((a, b) =>
            `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)
          );
        });

        this.persistCurrentUser(user);
      })
    );
  }

  logout(): void {
    localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
    localStorage.removeItem(CURRENT_USER_MATRICULE_STORAGE_KEY);
    this.currentUser.set(null);
  }

  /**
   * On garde la méthode pour éviter la casse,
   * mais maintenant elle ne crée plus d’admins locaux.
   */
  seedAdmins(): void {
    // no-op : les admins doivent venir de la DB
  }

  updateCurrent(patch: Partial<User>): void {
    const user = this.currentUser();
    if (!user) return;

    const updatedUser: User = {
      ...user,
      ...patch,
      email: patch.email ? String(patch.email).trim().toLowerCase() : user.email,
      siteName:
        patch.siteName !== undefined
          ? String(patch.siteName || '').trim() || undefined
          : user.siteName,
    };

    this.persistCurrentUser(updatedUser);
  }

  listUsers(): User[] {
    return this.usersState();
  }

  getUserByMatricule(matricule: string): User | undefined {
    const normalizedMatricule = String(matricule || '').trim();
    if (!normalizedMatricule) return undefined;

    return this.usersState().find(
      user => String(user.matricule || '').trim() === normalizedMatricule
    );
  }

  getMemberTypeFromMatricule(matricule: string): MemberType {
    const user = this.getUserByMatricule(matricule);
    if (user?.memberType) return user.memberType;

    const value = String(matricule || '').trim().toUpperCase();

    if (value.startsWith('AG')) return 'GLOBAL';
    if (value.startsWith('AS')) return 'SITE';
    if (value.startsWith('G')) return 'GLOBAL';
    if (value.startsWith('S')) return 'SITE';
    return 'FREE';
  }

  blockBookingForDays(matricule: string, days: number): void {
    const normalizedMatricule = String(matricule || '').trim();
    if (!normalizedMatricule || days <= 0) return;

    const users = [...this.usersState()];
    const index = users.findIndex(user => user.matricule === normalizedMatricule);
    if (index < 0) return;

    const until = new Date();
    until.setDate(until.getDate() + days);

    users[index] = {
      ...users[index],
      bookingBlockedUntil: until.toISOString(),
    };

    this.usersState.set(users);

    if (this.currentUser()?.matricule === normalizedMatricule) {
      this.persistCurrentUser(users[index]);
    }
  }

  clearBookingBlock(matricule: string): void {
    const normalizedMatricule = String(matricule || '').trim();
    if (!normalizedMatricule) return;

    const users = [...this.usersState()];
    const index = users.findIndex(user => user.matricule === normalizedMatricule);
    if (index < 0) return;

    users[index] = {
      ...users[index],
      bookingBlockedUntil: undefined,
    };

    this.usersState.set(users);

    if (this.currentUser()?.matricule === normalizedMatricule) {
      this.persistCurrentUser(users[index]);
    }
  }

  isBookingBlocked(matricule: string): boolean {
    const user = this.getUserByMatricule(matricule);
    if (!user?.bookingBlockedUntil) return false;

    return new Date(user.bookingBlockedUntil).getTime() > Date.now();
  }

  getBookingBlockedUntil(matricule: string): string | null {
    const user = this.getUserByMatricule(matricule);
    return user?.bookingBlockedUntil ?? null;
  }

  private persistCurrentUser(user: User): void {
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
    localStorage.setItem(CURRENT_USER_MATRICULE_STORAGE_KEY, user.matricule);
    this.currentUser.set(user);
  }

  private restoreCurrentUserFromStorage(): void {
    const matricule = localStorage.getItem(CURRENT_USER_MATRICULE_STORAGE_KEY);
    if (!matricule) {
      const raw = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw) as User;
        if (parsed?.matricule) {
          this.loginByMatricule(parsed.matricule).subscribe();
        }
      } catch {
        // rien
      }
      return;
    }

    this.loginByMatricule(matricule).subscribe();
  }

  private mapBackendUser(dto: BackendMemberResponseDTO): User {
    return {
      id: String(dto.id),
      firstName: String(dto.firstName || '').trim(),
      lastName: String(dto.lastName || '').trim(),
      email: String(dto.email || '').trim().toLowerCase(),
      phone: dto.phone ? String(dto.phone).trim() : '',
      city: String(dto.city || '').trim(),
      level: String(dto.level || '').trim(),
      matricule: String(dto.matricule || '').trim(),
      role: this.mapBackendRoleToFrontend(dto.role),
      siteId: dto.siteId ?? undefined,
      siteName: dto.siteName ? String(dto.siteName).trim() : undefined,
      memberType: this.mapBackendMemberType(dto.memberType),
      active: dto.active,
      bookingBlockedUntil: dto.blockedUntil ? `${dto.blockedUntil}T00:00:00.000Z` : undefined,
      createdAt: dto.createdAt ?? new Date().toISOString(),
    };
  }

  private mapBackendRoleToFrontend(role: string | null | undefined): UserRole {
    const value = String(role || '').trim().toUpperCase();

    if (value === 'ADMIN_GLOBAL') return 'AdminGlobal';
    if (value === 'ADMIN_SITE') return 'AdminClub';
    return 'User';
  }

  private mapFrontendRoleToBackend(role: UserRole): string {
    if (role === 'AdminGlobal') return 'ADMIN_GLOBAL';
    if (role === 'AdminClub') return 'ADMIN_SITE';
    return 'USER';
  }

  private mapBackendMemberType(value: string | null | undefined): MemberType {
    const raw = String(value || '').trim().toUpperCase();
    if (raw === 'GLOBAL') return 'GLOBAL';
    if (raw === 'SITE') return 'SITE';
    return 'FREE';
  }


  private nullIfBlank(value: string | undefined): string | null {
    const normalized = String(value || '').trim();
    return normalized ? normalized : null;
  }
}

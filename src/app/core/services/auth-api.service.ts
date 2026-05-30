import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, switchMap } from 'rxjs';
import { MemberType, User, UserRole } from '../../models/user.model';
import { throwError } from 'rxjs';

interface BackendMemberResponseDTO {
  id: number;
  matricule: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  city: string | null;
  level: string | null;
  memberType: string | null;
  role: string | null;
  siteId: number | null;
  siteName: string | null;
  siteCode: string | null;
  blockedUntil: string | null;
  active: boolean;
  createdAt: string | null;
}

interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  level: string;
  memberType: MemberType;
  siteId?: number | null;
  siteName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthApiService {
  private http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:8080/api/members';
  private readonly authUrl = 'http://localhost:8080/api/auth';

  loginByMatricule(matricule: string, password?: string): Observable<User | null> {
    const value = String(matricule || '').trim();
    if (!value || !password) {
      return of(null);
    }

    // 1. Authentification avec mdp vers l'api JJWT qui renvoie le token
    return this.http.post<{ token: string; type: string }>(`${this.authUrl}/login`, {
      matricule: value,
      password: password
    }).pipe(
      switchMap(authData => {
        if (authData && authData.token) {
          // Stockage du token qui sera intercepté par notre authInterceptorFn
          localStorage.setItem('jwt_token', authData.token);
          // 2. Récupération du profil membre complet comme l'avait fait le collègue
          return this.http.get<BackendMemberResponseDTO>(`${this.baseUrl}/matricule/${value}`);
        }
        return of(null as any);
      }),
      map(dto => dto ? this.mapBackendUser(dto) : null),
      catchError(error => {
        console.error(`Erreur login matricule ${value}`, error);
        return of(null);
      })
    );
  }

  register(payload: RegisterRequest): Observable<{ message: string, matricule: string } | null> {
    const requestBody = {
      firstName: String(payload.firstName || '').trim(),
      lastName: String(payload.lastName || '').trim(),
      email: String(payload.email || '').trim().toLowerCase(),
      password: payload.password,
      phone: this.nullIfBlank(payload.phone),
      city: this.nullIfBlank(payload.city),
      level: this.nullIfBlank(payload.level),
      memberType: payload.memberType,
      siteId: payload.siteId ?? null,
    };

    return this.http.post<{ message: string, matricule: string }>(`${this.authUrl}/register`, requestBody).pipe(
      catchError(error => {
        console.error('Erreur register membre', error);
        return throwError(() => error);
      })
    );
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

  private mapBackendMemberType(value: string | null | undefined): MemberType {
    const raw = String(value || '').trim().toUpperCase();
    if (raw === 'GLOBAL') return 'GLOBAL';
    if (raw === 'SITE') return 'SITE';
    return 'FREE';
  }

  private generateMatricule(memberType: MemberType): string {
    const prefix =
      memberType === 'GLOBAL'
        ? 'G'
        : memberType === 'SITE'
          ? 'S'
          : 'L';

    const digitsCount = memberType === 'GLOBAL' ? 4 : 5;

    let digits = '';
    for (let index = 0; index < digitsCount; index++) {
      digits += Math.floor(Math.random() * 10).toString();
    }

    return `${prefix}${digits}`;
  }

  private nullIfBlank(value: string | undefined): string | null {
    const normalized = String(value || '').trim();
    return normalized ? normalized : null;
  }
}

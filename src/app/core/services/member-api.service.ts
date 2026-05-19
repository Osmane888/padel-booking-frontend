import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface BackendMemberResponseDTO {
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

export interface BackendCreateMemberRequestDTO {
  matricule?: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  city: string | null;
  level: string | null;
  memberType: string;
  role: string | null;
  siteId: number | null;
  active: boolean | null;
}

@Injectable({
  providedIn: 'root',
})
export class MemberApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/members';

  getMembers(): Observable<BackendMemberResponseDTO[]> {
    return this.http.get<BackendMemberResponseDTO[]>(this.apiUrl).pipe(
      catchError(error => {
        console.error('Erreur chargement membres', error);
        return of([]);
      })
    );
  }

  getMembersBySite(siteId: number): Observable<BackendMemberResponseDTO[]> {
    if (!siteId) return of([]);

    return this.http.get<BackendMemberResponseDTO[]>(`${this.apiUrl}/site/${siteId}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement membres site ${siteId}`, error);
        return of([]);
      })
    );
  }

  getMemberByMatricule(matricule: string): Observable<BackendMemberResponseDTO | null> {
    const value = String(matricule || '').trim();
    if (!value) return of(null);

    return this.http.get<BackendMemberResponseDTO>(`${this.apiUrl}/matricule/${value}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement membre ${value}`, error);
        return of(null);
      })
    );
  }

  createMember(payload: BackendCreateMemberRequestDTO): Observable<BackendMemberResponseDTO | null> {
    return this.http.post<BackendMemberResponseDTO>(this.apiUrl, payload).pipe(
      catchError(error => {
        console.error('Erreur création membre', error);
        return of(null);
      })
    );
  }
}

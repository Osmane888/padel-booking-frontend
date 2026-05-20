import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface AdminDebtItemDTO {
  id: number;
  memberId: number | null;
  memberMatricule: string | null;
  memberFullName: string | null;
  matchId: number | null;
  siteId: number | null;
  siteName: string | null;
  debtType: string | null;
  status: string | null;
  amountRemaining: number;
  createdAt: string | null;
  settledAt: string | null;
}

export interface AdminPenaltyItemDTO {
  id: number;
  memberId: number | null;
  memberMatricule: string | null;
  memberFullName: string | null;
  matchId: number | null;
  siteId: number | null;
  siteName: string | null;
  reason: string | null;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class AdminMonitoringApiService {
  private http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:8080/api/admin-monitoring';

  getAllOpenDebts(): Observable<AdminDebtItemDTO[]> {
    return this.http.get<AdminDebtItemDTO[]>(`${this.baseUrl}/debts/open`).pipe(
      catchError(error => {
        console.error('Erreur chargement dettes ouvertes globales', error);
        return of([]);
      })
    );
  }

  getAllActivePenalties(): Observable<AdminPenaltyItemDTO[]> {
    return this.http.get<AdminPenaltyItemDTO[]>(`${this.baseUrl}/penalties/active`).pipe(
      catchError(error => {
        console.error('Erreur chargement pénalités actives globales', error);
        return of([]);
      })
    );
  }

  getOpenDebtsBySite(siteId: number): Observable<AdminDebtItemDTO[]> {
    if (!siteId) return of([]);

    return this.http.get<AdminDebtItemDTO[]>(`${this.baseUrl}/site/${siteId}/debts/open`).pipe(
      catchError(error => {
        console.error(`Erreur chargement dettes ouvertes site ${siteId}`, error);
        return of([]);
      })
    );
  }

  getActivePenaltiesBySite(siteId: number): Observable<AdminPenaltyItemDTO[]> {
    if (!siteId) return of([]);

    return this.http.get<AdminPenaltyItemDTO[]>(`${this.baseUrl}/site/${siteId}/penalties/active`).pipe(
      catchError(error => {
        console.error(`Erreur chargement pénalités actives site ${siteId}`, error);
        return of([]);
      })
    );
  }
}

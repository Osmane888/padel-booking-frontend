import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface SiteStatsItemDTO {
  siteId: number;
  siteName: string;
  matches: number;
  players: number;
  revenue: number;
}

export interface CourtStatsItemDTO {
  courtId: number;
  courtName: string;
  matches: number;
  players: number;
  revenue: number;
}

export interface AdminGlobalStatsResponseDTO {
  totalRevenue: number;
  totalMatches: number;
  totalPlayers: number;
  occupancyRate: number;
  totalMembers: number;
  totalUsers: number;
  totalGlobalAdmins: number;
  totalSiteAdmins: number;
  bySite: SiteStatsItemDTO[];
}

export interface AdminSiteStatsResponseDTO {
  siteId: number;
  siteName: string;
  totalRevenue: number;
  totalMatches: number;
  totalPlayers: number;
  occupancyRate: number;
  totalMembers: number;
  totalUsers: number;
  totalSiteAdmins: number;
  byCourt: CourtStatsItemDTO[];
}

@Injectable({
  providedIn: 'root',
})
export class StatsApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/stats';

  getGlobalStats(): Observable<AdminGlobalStatsResponseDTO | null> {
    return this.http.get<AdminGlobalStatsResponseDTO>(`${this.apiUrl}/global`).pipe(
      catchError(error => {
        console.error('Erreur chargement stats globales', error);
        return of(null);
      })
    );
  }

  getSiteStats(siteId: number): Observable<AdminSiteStatsResponseDTO | null> {
    if (!siteId) return of(null);

    return this.http.get<AdminSiteStatsResponseDTO>(`${this.apiUrl}/site/${siteId}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement stats site ${siteId}`, error);
        return of(null);
      })
    );
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface AvailabilityCourtResponseDTO {
  id: number;
  name: string;
  type: string;
}

export interface AvailabilitySlotResponseDTO {
  time: string;
  availableCourtsCount: number;
  availableCourts: AvailabilityCourtResponseDTO[];
}

export interface PublicMatchAvailabilityDTO {
  id: number;
  courtId: number;
  courtName: string;
  organizerMatricule: string;
  startDatetime: string;
  remainingPlaces: number;
  amountPerPlayer: number;
}

export interface SiteAvailabilityResponseDTO {
  siteId: number;
  siteName: string;
  date: string;
  closed: boolean;
  closureReason: string | null;
  slots: AvailabilitySlotResponseDTO[];
  publicMatches: PublicMatchAvailabilityDTO[];
}

export interface SiteCalendarDayDTO {
  date: string;
  closed: boolean;
  closureReason: string | null;
}

export interface SiteCalendarResponseDTO {
  siteId: number;
  siteName: string;
  year: number;
  month: number;
  days: SiteCalendarDayDTO[];
}

export interface SiteWeeklyClosuresResponseDTO {
  siteId: number;
  siteName: string;
  weekdays: number[];
}

export interface AdminReservedSlotResponseDTO {
  matchId: number;
  courtId: number;
  courtName: string;
  time: string;
  playersCount: number;
  visibility: string;
}

@Injectable({
  providedIn: 'root',
})
export class AvailabilityApiService {
  private http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:8080/api/sites';

  getSiteAvailability(siteId: number, date: string): Observable<SiteAvailabilityResponseDTO | null> {
    if (!siteId || !date) {
      return of(null);
    }

    return this.http.get<SiteAvailabilityResponseDTO>(`${this.apiUrl}/${siteId}/availability`, {
      params: { date },
    }).pipe(
      catchError(error => {
        console.error(`Erreur chargement disponibilités site ${siteId} pour ${date}`, error);
        return of(null);
      })
    );
  }

  getSiteCalendar(siteId: number, year: number, month: number): Observable<SiteCalendarResponseDTO | null> {
    if (!siteId || !year || !month) {
      return of(null);
    }

    return this.http.get<SiteCalendarResponseDTO>(`${this.apiUrl}/${siteId}/calendar`, {
      params: {
        year,
        month,
      },
    }).pipe(
      catchError(error => {
        console.error(`Erreur chargement calendrier site ${siteId} ${year}-${month}`, error);
        return of(null);
      })
    );
  }

  getWeeklyClosures(siteId: number): Observable<SiteWeeklyClosuresResponseDTO | null> {
    if (!siteId) {
      return of(null);
    }

    return this.http.get<SiteWeeklyClosuresResponseDTO>(`${this.apiUrl}/${siteId}/weekly-closures`).pipe(
      catchError(error => {
        console.error(`Erreur chargement weekly closures site ${siteId}`, error);
        return of(null);
      })
    );
  }

  updateWeeklyClosures(siteId: number, weekdays: number[]): Observable<SiteWeeklyClosuresResponseDTO | null> {
    if (!siteId) {
      return of(null);
    }

    return this.http.put<SiteWeeklyClosuresResponseDTO>(`${this.apiUrl}/${siteId}/weekly-closures`, {
      weekdays,
    }).pipe(
      catchError(error => {
        console.error(`Erreur mise à jour weekly closures site ${siteId}`, error);
        return of(null);
      })
    );
  }

  getReservedSlots(siteId: number, date: string): Observable<AdminReservedSlotResponseDTO[]> {
    if (!siteId || !date) {
      return of([]);
    }

    return this.http.get<AdminReservedSlotResponseDTO[]>(`${this.apiUrl}/${siteId}/reserved-slots`, {
      params: { date },
    }).pipe(
      catchError(error => {
        console.error(`Erreur chargement réservations site ${siteId} pour ${date}`, error);
        return of([]);
      })
    );
  }
}

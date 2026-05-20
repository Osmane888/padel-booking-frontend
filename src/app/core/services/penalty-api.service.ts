import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface BookingPenaltyResponseDTO {
  id: number;
  memberId: number | null;
  memberMatricule: string | null;
  matchId: number | null;
  reason: string | null;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class PenaltyApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/penalties';

  getPenaltiesByMember(matricule: string): Observable<BookingPenaltyResponseDTO[]> {
    const value = String(matricule || '').trim();
    if (!value) {
      return of([]);
    }

    return this.http.get<BookingPenaltyResponseDTO[]>(`${this.apiUrl}/member/${value}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement pénalités ${value}`, error);
        return of([]);
      })
    );
  }
}

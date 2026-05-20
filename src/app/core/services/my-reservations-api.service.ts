import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';

export interface MyReservationResponseDTO {
  backendMatchId: number;
  clubName: string;
  courtName: string;
  siteName: string;
  date: string;
  time: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  status: 'CONFIRMED' | 'CANCELED';
  organizerMatricule: string | null;
  organizer: boolean;
  participationStatus: string | null;
  paid: boolean;
  amount: number;
  playersCount: number;
  createdAt: string | null;
}

export interface MyReservationViewModel {
  id: string;
  backendMatchId: number;
  clubName: string;
  courtName: string;
  siteName: string;
  date: string;
  time: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  status: 'CONFIRMED' | 'CANCELED';
  organizerMatricule: string | null;
  organizer: boolean;
  participationStatus: string | null;
  paid: boolean;
  total: number;
  playersCount: number;
  createdAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class MyReservationsApiService {
  private http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:8080/api/my-reservations';
  private readonly privateInvitationsUrl = 'http://localhost:8080/api/matches';

  getMyReservations(matricule: string): Observable<MyReservationViewModel[]> {
    const value = String(matricule || '').trim();
    if (!value) {
      return of([]);
    }

    return this.http.get<MyReservationResponseDTO[]>(`${this.baseUrl}/${value}`).pipe(
      map(items =>
        items.map((item): MyReservationViewModel => ({
          id: String(item.backendMatchId),
          backendMatchId: item.backendMatchId,
          clubName: item.clubName || '—',
          courtName: item.courtName || '—',
          siteName: item.siteName || '—',
          date: item.date || '',
          time: item.time || '—',
          visibility: item.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
          status: item.status === 'CANCELED' ? 'CANCELED' : 'CONFIRMED',
          organizerMatricule: item.organizerMatricule ?? null,
          organizer: !!item.organizer,
          participationStatus: item.participationStatus ?? null,
          paid: !!item.paid,
          total: Number(item.amount ?? 0),
          playersCount: Number(item.playersCount ?? 0),
          createdAt: item.createdAt || '',
        }))
      ),
      catchError(error => {
        console.error(`Erreur chargement mes réservations ${value}`, error);
        return of([]);
      })
    );
  }

  cancelReservation(matchId: number, memberMatricule: string): Observable<MyReservationViewModel | null> {
    if (!matchId || !memberMatricule) {
      return of(null);
    }

    return this.http.post<MyReservationResponseDTO>(`${this.baseUrl}/${matchId}/cancel`, {
      memberMatricule,
    }).pipe(
      map((item): MyReservationViewModel => ({
        id: String(item.backendMatchId),
        backendMatchId: item.backendMatchId,
        clubName: item.clubName || '—',
        courtName: item.courtName || '—',
        siteName: item.siteName || '—',
        date: item.date || '',
        time: item.time || '—',
        visibility: item.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        status: item.status === 'CANCELED' ? 'CANCELED' : 'CONFIRMED',
        organizerMatricule: item.organizerMatricule ?? null,
        organizer: !!item.organizer,
        participationStatus: item.participationStatus ?? null,
        paid: !!item.paid,
        total: Number(item.amount ?? 0),
        playersCount: Number(item.playersCount ?? 0),
        createdAt: item.createdAt || '',
      })),
      catchError(error => {
        console.error(`Erreur annulation match ${matchId}`, error);
        return of(null);
      })
    );
  }

  sendPrivateInvitations(
    matchId: number,
    organizerMatricule: string,
    emails: string[]
  ): Observable<boolean> {
    if (!matchId || !organizerMatricule || !emails.length) {
      return of(false);
    }

    return this.http.post(
      `${this.privateInvitationsUrl}/${matchId}/private-invitations`,
      {
        organizerMatricule,
        emails,
      }
    ).pipe(
      map(() => true),
      catchError(error => {
        console.error(`Erreur envoi invitations match ${matchId}`, error);
        return of(false);
      })
    );
  }
}

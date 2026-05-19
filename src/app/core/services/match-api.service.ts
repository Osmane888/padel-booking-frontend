import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';

export interface MatchApiResponse {
  id: number;
  siteId: number;
  siteName: string;
  courtId: number;
  courtName: string;
  organizerId: number;
  organizerMatricule: string;
  organizerFullName: string;
  startDatetime: string;
  endDatetime: string;
  visibility: string;
  status: string;
  totalPrice: number;
  becamePublicAt: string | null;
  createdAt: string;
}

export interface MatchPlayerView {
  matricule: string;
  paid: boolean;
}

export interface PublicMatchViewModel {
  id: string;
  clubName: string;
  siteName: string;
  courtName: string;
  organizerMatricule: string;
  organizerFullName: string;
  date: string;
  time: string;
  total: number; // prix par joueur pour rester compatible avec l'écran actuel
  totalPrice: number; // prix total réel du match
  status: 'CONFIRMED';
  visibility: 'PUBLIC';
  players: MatchPlayerView[];
}

export interface JoinPublicMatchResponse {
  matchParticipantId: number;
  matchId: number;
  memberMatricule: string;
  amount: number;
  participantStatus: string;
}

@Injectable({
  providedIn: 'root',
})
export class MatchApiService {
  private http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:8080/api/matches';

  getPublicMatches(): Observable<PublicMatchViewModel[]> {
    return this.http.get<MatchApiResponse[]>(`${this.apiUrl}/public`).pipe(
      map(matches => matches.map(match => this.toPublicMatchViewModel(match))),
      catchError(error => {
        console.error('Erreur chargement matches publics', error);
        return of([]);
      })
    );
  }

  getMatchById(id: string | number): Observable<MatchApiResponse | null> {
    return this.http.get<MatchApiResponse>(`${this.apiUrl}/${id}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement match ${id}`, error);
        return of(null);
      })
    );
  }

  getMatchesByCourt(courtId: number): Observable<MatchApiResponse[]> {
    return this.http.get<MatchApiResponse[]>(`${this.apiUrl}/court/${courtId}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement matches du terrain ${courtId}`, error);
        return of([]);
      })
    );
  }

  private toPublicMatchViewModel(match: MatchApiResponse): PublicMatchViewModel {
    const { date, time } = this.extractDateAndTime(match.startDatetime);
    const totalPrice = Number(match.totalPrice ?? 0);
    const perPlayer = Number((totalPrice / 4).toFixed(2));

    return {
      id: String(match.id),
      clubName: match.siteName || '—',
      siteName: match.siteName || '—',
      courtName: match.courtName || '—',
      organizerMatricule: match.organizerMatricule || '—',
      organizerFullName: match.organizerFullName || '—',
      date,
      time,
      total: perPlayer,
      totalPrice,
      status: 'CONFIRMED',
      visibility: 'PUBLIC',
      players: [
        {
          matricule: match.organizerMatricule || '—',
          paid: true,
        },
      ],
    };
  }

  private extractDateAndTime(isoDateTime: string | null | undefined): { date: string; time: string } {
    if (!isoDateTime) {
      return { date: '', time: '' };
    }

    const [datePart, timePart = ''] = isoDateTime.split('T');

    return {
      date: datePart ?? '',
      time: timePart.slice(0, 5),
    };
  }
  joinPublicMatch(matchId: string | number, memberMatricule: string): Observable<JoinPublicMatchResponse | null> {
    return this.http.post<JoinPublicMatchResponse>(`${this.apiUrl}/${matchId}/join`, {
      memberMatricule,
    }).pipe(
      catchError(error => {
        console.error(`Erreur join match ${matchId}`, error);
        return of(null);
      })
    );
  }
  createMatch(
    courtId: number,
    organizerMatricule: string,
    startTime: string,
    visibility: 'PUBLIC' | 'PRIVATE'
  ): Observable<MatchApiResponse | null> {
    return this.http.post<MatchApiResponse>(`${this.apiUrl}`, {
      courtId,
      organizerMatricule,
      startTime,
      visibility,
    }).pipe(
      catchError(error => {
        console.error('Erreur création match', error);
        return of(null);
      })
    );
  }
}

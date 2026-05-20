import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';

export interface MatchApiResponse {
  id: number;
  siteId?: number | null;
  siteName?: string | null;
  courtId?: number | null;
  courtName?: string | null;
  organizerId?: number | null;
  organizerMatricule?: string | null;
  organizerFullName?: string | null;
  startDatetime?: string | null;
  endDatetime?: string | null;
  visibility?: string | null;
  status?: string | null;
  totalPrice?: number | null;
  becamePublicAt?: string | null;
  createdAt?: string | null;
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
  total: number;
  totalPrice: number;
  status: 'CONFIRMED';
  visibility: 'PUBLIC';
  players: MatchPlayerView[];
}

export interface JoinPublicMatchResponseDTO {
  matchParticipantId: number;
  matchId: number;
  amount: number;
  participantStatus: string;
}

export interface MatchDetailParticipantResponseDTO {
  matchParticipantId: number | null;
  memberId: number | null;
  matricule: string | null;
  fullName: string | null;
  email: string | null;
  role: string | null;
  status: string | null;
  amountDue: number;
  amountPaid: number;
  paid: boolean;
  invitedByOrganizer: boolean;
  joinedAt: string | null;
}

export interface MatchDetailResponseDTO {
  id: number;
  siteId: number | null;
  siteName: string | null;
  courtId: number | null;
  courtName: string | null;
  organizerId: number | null;
  organizerMatricule: string | null;
  organizerFullName: string | null;
  startDatetime: string | null;
  endDatetime: string | null;
  visibility: string | null;
  status: string | null;
  totalPrice: number;
  becamePublicAt: string | null;
  createdAt: string | null;
  participants: MatchDetailParticipantResponseDTO[];
  invitedEmails: string[];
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
    const value = String(id || '').trim();
    if (!value) {
      return of(null);
    }

    return this.http.get<MatchApiResponse>(`${this.apiUrl}/${value}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement match ${value}`, error);
        return of(null);
      })
    );
  }

  getMatchDetailById(id: string | number): Observable<MatchDetailResponseDTO | null> {
    const value = String(id || '').trim();
    if (!value) {
      return of(null);
    }

    return this.http.get<MatchDetailResponseDTO>(`${this.apiUrl}/${value}/detail`).pipe(
      catchError(error => {
        console.error(`Erreur chargement détail match ${value}`, error);
        return of(null);
      })
    );
  }

  getMatchesByCourt(courtId: number): Observable<MatchApiResponse[]> {
    if (!courtId) {
      return of([]);
    }

    return this.http.get<MatchApiResponse[]>(`${this.apiUrl}/court/${courtId}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement matches du terrain ${courtId}`, error);
        return of([]);
      })
    );
  }

  createMatch(
    courtId: number,
    organizerMatricule: string,
    startTime: string,
    visibility: 'PUBLIC' | 'PRIVATE'
  ): Observable<MatchApiResponse | null> {
    if (!courtId || !organizerMatricule || !startTime) {
      return of(null);
    }

    return this.http.post<MatchApiResponse>(`${this.apiUrl}`, {
      courtId,
      organizerMatricule: String(organizerMatricule || '').trim(),
      startTime: String(startTime || '').trim(),
      visibility,
    }).pipe(
      catchError(error => {
        console.error('Erreur création match', error);
        return of(null);
      })
    );
  }

  joinPublicMatch(
    matchId: string | number,
    memberMatricule: string
  ): Observable<JoinPublicMatchResponseDTO | null> {
    const value = String(matchId || '').trim();
    if (!value || !memberMatricule) {
      return of(null);
    }

    return this.http.post<JoinPublicMatchResponseDTO>(`${this.apiUrl}/${value}/join`, {
      memberMatricule: String(memberMatricule || '').trim(),
    }).pipe(
      catchError(error => {
        console.error(`Erreur join match ${value}`, error);
        return of(null);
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
}

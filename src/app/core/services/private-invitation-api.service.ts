import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface SendPrivateInvitationsRequestDTO {
  organizerMatricule: string;
  emails: string[];
}

export interface SendPrivateInvitationsResponseDTO {
  matchId: number;
  invitationsCreated: number;
  invitedEmails: string[];
}

export interface AcceptPrivateInvitationRequestDTO {
  memberMatricule: string;
}

export interface AcceptPrivateInvitationResponseDTO {
  matchId: number;
  matchParticipantId: number;
  memberMatricule: string;
  amount: number;
  participantStatus: string;
}

@Injectable({
  providedIn: 'root',
})
export class PrivateInvitationApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/matches';

  sendInvitations(
    matchId: number,
    organizerMatricule: string,
    emails: string[]
  ): Observable<SendPrivateInvitationsResponseDTO | null> {
    if (!matchId || !organizerMatricule || !emails.length) {
      return of(null);
    }

    const payload: SendPrivateInvitationsRequestDTO = {
      organizerMatricule: String(organizerMatricule || '').trim(),
      emails: emails
        .map(email => String(email || '').trim().toLowerCase())
        .filter(Boolean),
    };

    return this.http.post<SendPrivateInvitationsResponseDTO>(
      `${this.apiUrl}/${matchId}/private-invitations`,
      payload
    ).pipe(
      catchError(error => {
        console.error(`Erreur envoi invitations match ${matchId}`, error);
        return of(null);
      })
    );
  }

  acceptInvitation(
    matchId: number,
    memberMatricule: string
  ): Observable<AcceptPrivateInvitationResponseDTO | null> {
    if (!matchId || !memberMatricule) {
      return of(null);
    }

    const payload: AcceptPrivateInvitationRequestDTO = {
      memberMatricule: String(memberMatricule || '').trim(),
    };

    return this.http.post<AcceptPrivateInvitationResponseDTO>(
      `${this.apiUrl}/${matchId}/private-invitations/accept`,
      payload
    ).pipe(
      catchError(error => {
        console.error(`Erreur acceptation invitation match ${matchId}`, error);
        return of(null);
      })
    );
  }
}

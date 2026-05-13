import { Injectable, inject } from '@angular/core';
import { ReservationModel } from '../../models/reservation.model';
import { UserService } from './user-service';
import { ReservationRulesService } from './reservation-rules.service';

@Injectable({ providedIn: 'root' })
export class ReservationInvitationService {
  private userService = inject(UserService);
  private reservationRulesService = inject(ReservationRulesService);

  inviteByEmails(
    reservations: ReservationModel[],
    matchId: string,
    emails: string[]
  ): {
    reservations: ReservationModel[];
    match: ReservationModel;
    newlyInvitedEmails: string[];
  } {
    const all = [...reservations];
    const idx = all.findIndex(r => r.id === matchId);

    if (idx === -1) throw new Error('Match introuvable.');

    const match = all[idx];
    if (match.status !== 'CONFIRMED') throw new Error('Match non disponible.');
    if (match.visibility !== 'PRIVATE') {
      throw new Error('Invitation possible uniquement pour un match privé.');
    }

    const users = this.userService.listUsers();
    const organizer = (match.organizerMatricule || '').trim();

    const normalizedEmails = Array.from(
      new Set(
        (emails || [])
          .map(e => (e || '').trim().toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 3);

    const existingPlayers = Array.isArray(match.players) ? [...match.players] : [];
    const existingInvitedEmails = Array.isArray(match.invitedEmails) ? [...match.invitedEmails] : [];
    const acceptedEmails = Array.isArray(match.acceptedEmails) ? [...match.acceptedEmails] : [];

    const newlyInvitedEmails: string[] = [];

    for (const email of normalizedEmails) {
      const user = users.find(u => String(u.email || '').trim().toLowerCase() === email);

      if (user) {
        const matricule = String(user.matricule || '').trim();
        if (
          matricule &&
          matricule !== organizer &&
          !existingPlayers.some(p => (p.matricule || '').trim() === matricule) &&
          existingPlayers.length < 4
        ) {
          existingPlayers.push({
            matricule,
            paid: false,
            joinedAt: new Date().toISOString(),
          });
        }
      }

      if (!existingInvitedEmails.includes(email)) {
        existingInvitedEmails.push(email);
        newlyInvitedEmails.push(email);
      }
    }

    const updatedMatch: ReservationModel = {
      ...match,
      players: existingPlayers.slice(0, 4),
      invitedEmails: existingInvitedEmails.slice(0, 3),
      acceptedEmails,
    };

    all[idx] = updatedMatch;

    return {
      reservations: all,
      match: updatedMatch,
      newlyInvitedEmails,
    };
  }

  acceptPrivateInvitationAndMarkPaid(
    reservations: ReservationModel[],
    matchId: string,
    email: string,
    matricule: string
  ): {
    reservations: ReservationModel[];
    match: ReservationModel;
  } {
    const e = (email || '').trim().toLowerCase();
    const m = (matricule || '').trim();

    if (!e) throw new Error('Email manquant.');
    if (!m) throw new Error('Matricule manquant.');

    const user = this.userService.getUserByMatricule(m);
    const all = [...reservations];
    const idx = all.findIndex(x => x.id === matchId);

    if (idx === -1) throw new Error('Match introuvable.');

    const match = all[idx];

    const ruleCheck = this.reservationRulesService.canUserReserveClub({
      matricule: m,
      userSiteName: user?.siteName,
      clubName: match.clubName,
      reservationDate: match.date,
    });

    if (!ruleCheck.allowed) {
      throw new Error(ruleCheck.message);
    }

    if (match.status !== 'CONFIRMED') throw new Error('Match non disponible.');
    if (match.visibility !== 'PRIVATE') throw new Error('Ce match n’est pas privé.');

    const invitedEmails = Array.isArray(match.invitedEmails) ? [...match.invitedEmails] : [];
    const players = Array.isArray(match.players) ? [...match.players] : [];
    const acceptedEmails = Array.isArray(match.acceptedEmails) ? [...match.acceptedEmails] : [];

    const playerIdx = players.findIndex(p => (p.matricule || '').trim() === m);

    if (playerIdx !== -1) {
      players[playerIdx] = {
        ...players[playerIdx],
        paid: true,
      };
    } else {
      const isInvited = invitedEmails.some(x => String(x || '').trim().toLowerCase() === e);
      if (!isInvited) throw new Error('Tu n’es pas invité à ce match.');

      if (players.length >= 4) {
        throw new Error('Match complet.');
      }

      players.push({
        matricule: m,
        paid: true,
        joinedAt: new Date().toISOString(),
      });
    }

    const updatedMatch: ReservationModel = {
      ...match,
      players,
      invitedEmails: invitedEmails.filter(x => String(x || '').trim().toLowerCase() !== e),
      acceptedEmails: Array.from(new Set([...acceptedEmails, e])),
    };

    all[idx] = updatedMatch;

    return {
      reservations: all,
      match: updatedMatch,
    };
  }
}

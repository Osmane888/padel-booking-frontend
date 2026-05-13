import { Injectable } from '@angular/core';
import { ReservationModel } from '../../models/reservation.model';

@Injectable({ providedIn: 'root' })
export class ReservationQueryService {

  listByUser(reservations: ReservationModel[], matricule: string): ReservationModel[] {
    const m = (matricule || '').trim();
    return reservations.filter(r =>
      (r.organizerMatricule || '').trim() === m ||
      (r.players || []).some(p => (p.matricule || '').trim() === m)
    );
  }

  listInvitationsByEmail(reservations: ReservationModel[], email: string): ReservationModel[] {
    const e = (email || '').trim().toLowerCase();
    if (!e) return [];

    return reservations.filter(r =>
      r.status === 'CONFIRMED' &&
      r.visibility === 'PRIVATE' &&
      Array.isArray(r.invitedEmails) &&
      r.invitedEmails.some(x => String(x || '').trim().toLowerCase() === e)
    );
  }

  listInvitationsForUser(
    reservations: ReservationModel[],
    email: string,
    matricule: string
  ): ReservationModel[] {
    const e = (email || '').trim().toLowerCase();
    const m = (matricule || '').trim();

    if (!e && !m) return [];

    return reservations.filter(r => {
      if (r.status !== 'CONFIRMED') return false;
      if (r.visibility !== 'PRIVATE') return false;

      const invitedByEmail =
        Array.isArray(r.invitedEmails) &&
        r.invitedEmails.some(x => String(x || '').trim().toLowerCase() === e);

      const alreadyInPlayers =
        Array.isArray(r.players) &&
        r.players.some(p =>
          (p.matricule || '').trim() === m &&
          (p.matricule || '').trim() !== (r.organizerMatricule || '').trim()
        );

      const alreadyAccepted =
        Array.isArray(r.acceptedEmails) &&
        r.acceptedEmails.some(x => String(x || '').trim().toLowerCase() === e);

      return invitedByEmail || alreadyInPlayers || alreadyAccepted;
    });
  }

  getInvitationStatus(
    match: ReservationModel,
    email: string,
    matricule: string
  ): 'PENDING' | 'ACCEPTED' {
    const e = (email || '').trim().toLowerCase();
    const m = (matricule || '').trim();

    const player = (match.players || []).find(p => (p.matricule || '').trim() === m);
    if (player?.paid) return 'ACCEPTED';

    const accepted =
      Array.isArray(match.acceptedEmails) &&
      match.acceptedEmails.some(x => String(x || '').trim().toLowerCase() === e);

    if (accepted) return 'ACCEPTED';

    const invited =
      Array.isArray(match.invitedEmails) &&
      match.invitedEmails.some(x => String(x || '').trim().toLowerCase() === e);

    return invited ? 'PENDING' : 'ACCEPTED';
  }

  isSlotAvailable(
    reservations: ReservationModel[],
    clubName: string,
    courtName: string,
    date: string,
    time: string
  ): boolean {
    const c = (clubName || '').trim().toLowerCase();
    const t = (courtName || '').trim().toLowerCase();
    const d = (date || '').trim();
    const ti = (time || '').trim();

    return !reservations.some(r =>
      r.status === 'CONFIRMED' &&
      (r.clubName || '').trim().toLowerCase() === c &&
      (r.courtName || '').trim().toLowerCase() === t &&
      (r.date || '').trim() === d &&
      (r.time || '').trim() === ti
    );
  }

  listBySite(reservations: ReservationModel[], siteName: string): ReservationModel[] {
    const site = (siteName || '').trim().toLowerCase();
    if (!site) return [];

    return reservations.filter(r =>
      r.status === 'CONFIRMED' &&
      (r.siteName || r.clubName || '').trim().toLowerCase() === site
    );
  }

  listBySiteAndDate(
    reservations: ReservationModel[],
    siteName: string,
    date: string
  ): ReservationModel[] {
    const site = (siteName || '').trim().toLowerCase();
    const d = (date || '').trim();

    return reservations.filter(r =>
      r.status === 'CONFIRMED' &&
      (r.siteName || r.clubName || '').trim().toLowerCase() === site &&
      (r.date || '').trim() === d
    );
  }

  listReservedSlotsBySiteAndDate(
    reservations: ReservationModel[],
    siteName: string,
    date: string
  ): Array<{
    reservationId: string;
    courtName: string;
    time: string;
    clubName: string;
    date: string;
    organizerMatricule: string;
    playersCount: number;
    total: number;
  }> {
    return this.listBySiteAndDate(reservations, siteName, date)
      .sort((a, b) => {
        const court = (a.courtName || '').localeCompare(b.courtName || '');
        if (court !== 0) return court;
        return (a.time || '').localeCompare(b.time || '');
      })
      .map(r => ({
        reservationId: r.id,
        courtName: r.courtName,
        time: r.time,
        clubName: r.clubName,
        date: r.date,
        organizerMatricule: r.organizerMatricule,
        playersCount: r.players?.length || 0,
        total: Number(r.total) || 0,
      }));
  }

  getOrganizerOutstandingDebt(reservations: ReservationModel[], matricule: string): number {
    const m = String(matricule || '').trim();
    if (!m) return 0;

    return reservations
      .filter(match => (match.organizerMatricule || '').trim() === m)
      .reduce((sum, match) => sum + (Number(match.organizerDebtAmount) || 0), 0);
  }
}

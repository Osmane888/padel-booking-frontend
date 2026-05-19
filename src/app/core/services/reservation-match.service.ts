import { Injectable, inject } from '@angular/core';
import { ReservationModel, MatchPlayer, MatchVisibility } from '../../models/reservation.model';
import { UserService } from './user-service';
import { ReservationRulesService } from './reservation-rules.service';

function toVisibility(v: any): MatchVisibility {
  const s = String(v ?? '').toUpperCase();
  return s === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
}

type AddReservationData = {
  organizerMatricule: string;
  currentUserMatricule?: string;
  clubName: string;
  courtName: string;
  time: string;
  date: string;
  total: number;
  siteName?: string;
  visibility: MatchVisibility;
  invitedMatricules?: string[];
  invitedEmails?: string[];
  acceptedEmails?: string[];
  players?: MatchPlayer[];
  matchId?: string | null;
  backendMatchId?: number | null;
  skipConflictCheck?: boolean;
};

@Injectable({ providedIn: 'root' })
export class ReservationMatchService {
  private userService = inject(UserService);
  private reservationRulesService = inject(ReservationRulesService);

  add(
    reservations: ReservationModel[],
    data: AddReservationData
  ): { reservations: ReservationModel[]; created: ReservationModel } {
    const clubName = (data.clubName || '').trim();
    const courtName = (data.courtName || '').trim();
    const time = (data.time || '').trim();
    const date = (data.date || '').trim();

    if (!clubName || !courtName || !time || !date) {
      throw new Error('Données de réservation invalides.');
    }

    const organizer = (data.organizerMatricule || '').trim();
    if (!organizer) throw new Error('Organisateur manquant.');

    const actingMatricule = (data.currentUserMatricule || data.organizerMatricule || '').trim();
    if (!actingMatricule) throw new Error('Utilisateur manquant.');

    const user = this.userService.getUserByMatricule(actingMatricule);
    const ruleCheck = this.reservationRulesService.canUserReserveClub({
      matricule: actingMatricule,
      userSiteName: user?.siteName,
      clubName,
      reservationDate: date,
    });

    if (!ruleCheck.allowed) {
      throw new Error(ruleCheck.message);
    }

    const visibility = toVisibility(data.visibility);
    const backendMatchId = this.toBackendMatchId(data.backendMatchId ?? data.matchId);

    const conflict = !data.skipConflictCheck && reservations.some(r => {
      const sameSlot =
        r.status === 'CONFIRMED' &&
        (r.clubName || '').trim().toLowerCase() === clubName.toLowerCase() &&
        (r.courtName || '').trim().toLowerCase() === courtName.toLowerCase() &&
        (r.time || '').trim() === time &&
        (r.date || '').trim() === date;

      if (!sameSlot) return false;

      const existingBackendMatchId = this.toBackendMatchId((r as any)?.backendMatchId ?? (r as any)?.matchId);

      if (backendMatchId && existingBackendMatchId && existingBackendMatchId === backendMatchId) {
        return false;
      }

      return true;
    });

    if (conflict) {
      throw new Error('Ce créneau est déjà réservé.');
    }

    if (
      !data.skipConflictCheck &&
      this.reservationRulesService.isSameDayReservation(date) &&
      visibility === 'PRIVATE'
    ) {
      throw new Error('Un match privé ne peut pas être créé le jour même.');
    }

    const nowIso = new Date().toISOString();

    const players: MatchPlayer[] =
      Array.isArray(data.players) && data.players.length
        ? data.players.map(player => ({
          matricule: String(player?.matricule || '').trim(),
          paid: Boolean(player?.paid),
          joinedAt: player?.joinedAt || nowIso,
        }))
        : [{ matricule: organizer, paid: true, joinedAt: nowIso }];

    if (!Array.isArray(data.players) && visibility === 'PRIVATE') {
      const invitedMatricules = (data.invitedMatricules || [])
        .map(x => (x || '').trim())
        .filter(Boolean)
        .filter(x => x !== organizer);

      for (const m of invitedMatricules.slice(0, 3)) {
        players.push({
          matricule: m,
          paid: false,
          joinedAt: nowIso
        });
      }
    }

    const invitedEmails = visibility === 'PRIVATE'
      ? Array.from(
        new Set(
          (data.invitedEmails || [])
            .map(e => (e || '').trim().toLowerCase())
            .filter(Boolean)
        )
      ).slice(0, 3)
      : [];

    const acceptedEmails = visibility === 'PRIVATE'
      ? Array.from(
        new Set(
          (data.acceptedEmails || [])
            .map(e => (e || '').trim().toLowerCase())
            .filter(Boolean)
        )
      )
      : [];

    const item: ReservationModel = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
      createdAt: nowIso,
      organizerMatricule: organizer,
      clubName,
      courtName,
      time,
      date,
      siteName: (data.siteName || clubName || '').trim() || undefined,
      total: Number(data.total) || 60,
      visibility,
      players: Array.isArray(players) ? players : [],
      invitedEmails,
      acceptedEmails,
      status: 'CONFIRMED',
      organizerDebtApplied: false,
      organizerDebtAmount: 0,
      matchId: data.matchId ?? (backendMatchId ? String(backendMatchId) : null),
      backendMatchId: backendMatchId ?? null,
    } as any;

    return {
      reservations: [item, ...reservations],
      created: item,
    };
  }

  cancel(
    reservations: ReservationModel[],
    id: string
  ): { reservations: ReservationModel[]; canceled?: ReservationModel } {
    const all = [...reservations];
    const idx = all.findIndex(r => r.id === id);
    if (idx === -1) {
      return { reservations: all };
    }

    const item = all[idx];
    const canceled = { ...item, status: 'CANCELED' as const };
    all[idx] = canceled;

    return {
      reservations: all,
      canceled,
    };
  }

  adminCancelReservation(reservations: ReservationModel[], id: string): ReservationModel[] {
    const all = [...reservations];
    const idx = all.findIndex(r => r.id === id);
    if (idx === -1) return all;

    all[idx] = {
      ...all[idx],
      status: 'CANCELED',
    };

    return all;
  }

  join(reservations: ReservationModel[], matchId: string, matricule: string): ReservationModel[] {
    const m = (matricule || '').trim();
    if (!m) throw new Error('Matricule manquant.');

    const user = this.userService.getUserByMatricule(m);
    const all = [...reservations];
    const idx = all.findIndex(x => x.id === matchId);

    if (idx === -1) throw new Error('Match introuvable.');

    const r = all[idx];

    const ruleCheck = this.reservationRulesService.canUserReserveClub({
      matricule: m,
      userSiteName: user?.siteName,
      clubName: r.clubName,
      reservationDate: r.date,
    });

    if (!ruleCheck.allowed) {
      throw new Error(ruleCheck.message);
    }

    if (r.status !== 'CONFIRMED') throw new Error('Match non disponible.');
    if (r.visibility !== 'PUBLIC') throw new Error('Impossible de rejoindre un match privé.');
    if ((r.players || []).some(p => (p.matricule || '').trim() === m)) {
      throw new Error('Tu participes déjà à ce match.');
    }
    if ((r.players || []).length >= 4) throw new Error('Match complet.');

    all[idx] = {
      ...r,
      players: [
        ...(r.players || []),
        {
          matricule: m,
          paid: false,
          joinedAt: new Date().toISOString()
        }
      ]
    };

    return all;
  }

  markPaid(reservations: ReservationModel[], matchId: string, matricule: string): ReservationModel[] {
    const m = (matricule || '').trim();
    if (!m) throw new Error('Matricule manquant.');

    const all = [...reservations];
    const idx = all.findIndex(x => x.id === matchId);

    if (idx === -1) throw new Error('Match introuvable.');

    const r = all[idx];

    all[idx] = {
      ...r,
      players: (r.players || []).map(p =>
        (p.matricule || '').trim() === m ? { ...p, paid: true } : p
      )
    };

    return all;
  }

  joinAndMarkPaid(
    reservations: ReservationModel[],
    matchId: string,
    matricule: string
  ): { reservations: ReservationModel[]; match?: ReservationModel } {
    const m = (matricule || '').trim();
    if (!m) throw new Error('Matricule manquant.');

    const user = this.userService.getUserByMatricule(m);
    const all = [...reservations];
    const idx = all.findIndex(x => x.id === matchId);

    if (idx === -1) throw new Error('Match introuvable.');

    const r = all[idx];

    const ruleCheck = this.reservationRulesService.canUserReserveClub({
      matricule: m,
      userSiteName: user?.siteName,
      clubName: r.clubName,
      reservationDate: r.date,
    });

    if (!ruleCheck.allowed) {
      throw new Error(ruleCheck.message);
    }

    if (r.status !== 'CONFIRMED') throw new Error('Match non disponible.');
    if (r.visibility !== 'PUBLIC') throw new Error('Impossible de rejoindre un match privé.');
    if ((r.players || []).some(p => (p.matricule || '').trim() === m)) {
      throw new Error('Tu participes déjà à ce match.');
    }
    if ((r.players || []).length >= 4) throw new Error('Match complet.');

    const updatedMatch: ReservationModel = {
      ...r,
      players: [
        ...(r.players || []),
        {
          matricule: m,
          paid: true,
          joinedAt: new Date().toISOString()
        }
      ]
    };

    all[idx] = updatedMatch;

    return {
      reservations: all,
      match: updatedMatch,
    };
  }

  clearOrganizerDebtForMatch(reservations: ReservationModel[], matchId: string): ReservationModel[] {
    const all = [...reservations];
    const idx = all.findIndex(r => r.id === matchId);
    if (idx === -1) return all;

    all[idx] = {
      ...all[idx],
      organizerDebtAmount: 0,
      organizerDebtApplied: false,
    };

    return all;
  }

  private toBackendMatchId(value: unknown): number | null {
    const raw = String(value ?? '').trim();
    if (!raw) return null;

    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return null;
    }

    return parsed;
  }
}

import { Injectable } from '@angular/core';
import { ReservationModel, MatchVisibility } from '../../models/reservation.model';

function toVisibility(v: any): MatchVisibility {
  const s = String(v ?? '').toUpperCase();
  return s === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
}

@Injectable({ providedIn: 'root' })
export class ReservationNormalizationService {

  normalize(all: ReservationModel[]): {
    data: ReservationModel[];
    changed: boolean;
    organizersToBlock: string[];
  } {
    let changed = false;
    const now = new Date();
    const organizersToBlock = new Set<string>();

    const updated: ReservationModel[] = all.map((r): ReservationModel => {
      const normalized: ReservationModel = {
        ...r,
        visibility: toVisibility(r.visibility),
        status: String(r.status).toUpperCase() === 'CANCELED' ? 'CANCELED' : 'CONFIRMED',
        total: Number(r.total) || 0,
        players: Array.isArray(r.players) ? r.players : [],
        invitedEmails: Array.isArray(r.invitedEmails) ? r.invitedEmails : [],
        acceptedEmails: Array.isArray(r.acceptedEmails) ? r.acceptedEmails : [],
        organizerDebtApplied: !!r.organizerDebtApplied,
        organizerDebtAmount: Number(r.organizerDebtAmount) || 0,
      };

      if (normalized.status !== 'CONFIRMED') return normalized;

      const start = this.getMatchStartDateTime(normalized);
      if (!start) return normalized;

      const msToStart = start.getTime() - now.getTime();
      const daysToStart = msToStart / (1000 * 60 * 60 * 24);

      const isComplete = (normalized.players?.length || 0) >= 4;

      if (daysToStart <= 1 && daysToStart > 0) {
        const organizer = normalized.organizerMatricule;
        const kept = (normalized.players || []).filter(
          p => p.matricule === organizer || p.paid
        );

        const removedSomeone = kept.length !== (normalized.players?.length || 0);
        const shouldBePublic = normalized.visibility !== 'PUBLIC';

        if (removedSomeone || shouldBePublic) {
          changed = true;
          return {
            ...normalized,
            players: kept,
            visibility: 'PUBLIC'
          };
        }
      }

      if (daysToStart <= 0) {
        if (normalized.visibility === 'PRIVATE' && !isComplete) {
          changed = true;
          return {
            ...normalized,
            visibility: 'PUBLIC'
          };
        }
      }

      if (daysToStart <= 0 && !isComplete && !normalized.organizerDebtApplied) {
        const debt = Number(normalized.total) || 0;
        changed = true;

        if (normalized.organizerMatricule) {
          organizersToBlock.add(normalized.organizerMatricule);
        }

        return {
          ...normalized,
          organizerDebtApplied: true,
          organizerDebtAmount: debt,
        };
      }

      return normalized;
    });

    return {
      data: updated,
      changed,
      organizersToBlock: [...organizersToBlock],
    };
  }

  getMatchStartDateTime(r: ReservationModel): Date | null {
    const date = (r.date || '').trim();
    const startTime = this.extractStartHHmm(r.time);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    if (!/^\d{2}:\d{2}$/.test(startTime)) return null;

    const d = new Date(`${date}T${startTime}:00`);
    return isNaN(d.getTime()) ? null : d;
  }

  extractStartHHmm(time: string): string {
    const s = (time || '').trim();
    const m = s.match(/(\d{2}:\d{2})/);
    return m ? m[1] : '';
  }
}

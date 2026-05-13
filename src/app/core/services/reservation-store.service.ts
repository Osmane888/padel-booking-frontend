import {inject, Injectable, signal} from '@angular/core';
import {MatchVisibility, ReservationModel} from '../../models/reservation.model';
import {UserService} from './user-service';
import {ReservationNormalizationService} from './reservation-normalization.service';

const KEY = 'pb_reservations';

function toVisibility(v: any): MatchVisibility {
  const s = String(v ?? '').toUpperCase();
  return s === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
}

@Injectable({ providedIn: 'root' })
export class ReservationStoreService {
  private userService = inject(UserService);
  private reservationNormalizationService = inject(ReservationNormalizationService);

  private reservations = signal<ReservationModel[]>([]);

  constructor() {
    this.hydrate();
  }

  list(): ReservationModel[] {
    return this.reservations();
  }

  write(all: ReservationModel[]): void {
    const normalized = this.reservationNormalizationService.normalize(all);

    localStorage.setItem(KEY, JSON.stringify(normalized.data));
    this.reservations.set(normalized.data);

    normalized.organizersToBlock.forEach(matricule => {
      this.userService.blockBookingForDays(matricule, 7);
    });
  }

  clear(): void {
    localStorage.removeItem(KEY);
    this.reservations.set([]);
  }

  private hydrate(): void {
    const normalized = this.reservationNormalizationService.normalize(this.read());

    this.reservations.set(normalized.data);

    if (normalized.changed) {
      localStorage.setItem(KEY, JSON.stringify(normalized.data));
    }

    normalized.organizersToBlock.forEach(matricule => {
      this.userService.blockBookingForDays(matricule, 7);
    });
  }

  private read(): ReservationModel[] {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? (JSON.parse(raw) as any[]) : [];

      return arr.map((r: any): ReservationModel => ({
        id: String(r?.id ?? `${Date.now()}-${Math.floor(Math.random() * 1e9)}`),
        createdAt: String(r?.createdAt ?? new Date().toISOString()),
        organizerMatricule: String(r?.organizerMatricule ?? '').trim(),
        clubName: String(r?.clubName ?? '').trim(),
        courtName: String(r?.courtName ?? '').trim(),
        time: String(r?.time ?? '').trim(),
        date: String(r?.date ?? '').trim(),
        siteName: r?.siteName ? String(r.siteName).trim() : undefined,
        total: Number(r?.total) || 0,
        visibility: toVisibility(r?.visibility),
        players: Array.isArray(r?.players)
          ? r.players.map((p: any) => ({
            matricule: String(p?.matricule ?? '').trim(),
            paid: !!p?.paid,
            joinedAt: String(p?.joinedAt ?? new Date().toISOString()),
          }))
          : [],
        invitedEmails: Array.isArray(r?.invitedEmails)
          ? r.invitedEmails.map((e: any) => String(e ?? '').trim().toLowerCase()).filter(Boolean)
          : [],
        acceptedEmails: Array.isArray(r?.acceptedEmails)
          ? r.acceptedEmails.map((e: any) => String(e ?? '').trim().toLowerCase()).filter(Boolean)
          : [],
        status: String(r?.status).toUpperCase() === 'CANCELED' ? 'CANCELED' : 'CONFIRMED',
        organizerDebtApplied: !!r?.organizerDebtApplied,
        organizerDebtAmount: Number(r?.organizerDebtAmount) || 0,
      }));
    } catch {
      return [];
    }
  }
}

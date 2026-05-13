

import { Injectable, inject } from '@angular/core';
import { UserService } from './user-service';

type MemberType = 'GLOBAL' | 'SITE' | 'FREE';

@Injectable({ providedIn: 'root' })
export class ReservationRulesService {
  private userService = inject(UserService);

  getMemberTypeFromMatricule(matricule: string): MemberType {
    const value = String(matricule || '').trim().toUpperCase();
    if (value.startsWith('G')) return 'GLOBAL';
    if (value.startsWith('S')) return 'SITE';
    return 'FREE';
  }

  getMaxAdvanceDays(memberType: MemberType): number {
    if (memberType === 'GLOBAL') return 21;
    if (memberType === 'SITE') return 14;
    return 5;
  }

  getDaysBetweenTodayAnd(reservationDate: string): number {
    const d = String(reservationDate || '').trim();
    if (!d) return Number.POSITIVE_INFINITY;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = new Date(`${d}T00:00:00`);
    if (isNaN(target.getTime())) return Number.POSITIVE_INFINITY;

    const diffMs = target.getTime() - today.getTime();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

  isSameDayReservation(reservationDate: string): boolean {
    const d = String(reservationDate || '').trim();
    if (!d) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = new Date(`${d}T00:00:00`);
    if (isNaN(target.getTime())) return false;

    target.setHours(0, 0, 0, 0);
    return target.getTime() === today.getTime();
  }

  canUserReserveClub(params: {
    matricule: string;
    userSiteName?: string;
    clubName: string;
    reservationDate: string;
  }): { allowed: boolean; message: string } {
    const matricule = String(params.matricule || '').trim();
    const clubName = String(params.clubName || '').trim();
    const reservationDate = String(params.reservationDate || '').trim();
    const userSiteName = String(params.userSiteName || '').trim();

    if (!matricule) {
      return { allowed: false, message: 'Utilisateur introuvable.' };
    }

    if (!clubName) {
      return { allowed: false, message: 'Club introuvable.' };
    }

    if (!reservationDate) {
      return { allowed: false, message: 'Date de réservation manquante.' };
    }

    if (this.userService.isBookingBlocked(matricule)) {
      return {
        allowed: false,
        message: 'Tu ne peux pas réserver pendant 7 jours suite à une annulation ou un match non complété.',
      };
    }

    const memberType = this.getMemberTypeFromMatricule(matricule);

    if (memberType === 'SITE') {
      const normalizedUserSite = userSiteName.toLowerCase();
      const normalizedClub = clubName.toLowerCase();

      if (!normalizedUserSite) {
        return {
          allowed: false,
          message: 'Ton compte SITE n’est lié à aucun club.',
        };
      }

      if (normalizedUserSite !== normalizedClub) {
        return {
          allowed: false,
          message: 'Un membre SITE peut réserver uniquement dans son propre site.',
        };
      }
    }

    const maxDays = this.getMaxAdvanceDays(memberType);
    const diffDays = this.getDaysBetweenTodayAnd(reservationDate);

    if (diffDays < 0) {
      return {
        allowed: false,
        message: 'Impossible de réserver dans le passé.',
      };
    }

    if (diffDays > maxDays) {
      return {
        allowed: false,
        message:
          memberType === 'GLOBAL'
            ? 'Un membre GLOBAL peut réserver maximum 3 semaines à l’avance.'
            : memberType === 'SITE'
              ? 'Un membre SITE peut réserver maximum 2 semaines à l’avance.'
              : 'Un membre FREE peut réserver maximum 5 jours à l’avance.',
      };
    }

    return { allowed: true, message: '' };
  }
}

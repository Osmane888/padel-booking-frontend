import {inject, Injectable} from '@angular/core';
import {MatchVisibility, ReservationModel} from '../../models/reservation.model';
import {UserService} from './user-service';
import {NotificationService} from './notification-service';
import {ReservationRulesService} from './reservation-rules.service';
import {ReservationQueryService} from './reservation-query.service';
import {ReservationStatsService} from './reservation-stats.service';
import {ReservationMatchService} from './reservation-match.service';
import {ReservationInvitationService} from './reservation-invitation.service';
import {ReservationStoreService} from './reservation-store.service';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private userService = inject(UserService);
  private notificationService = inject(NotificationService);
  private reservationRulesService = inject(ReservationRulesService);
  private reservationQueryService = inject(ReservationQueryService);
  private reservationStatsService = inject(ReservationStatsService);
  private reservationMatchService = inject(ReservationMatchService);
  private reservationInvitationService = inject(ReservationInvitationService);
  private reservationStoreService = inject(ReservationStoreService);

  // =========================
  // Lecture principale
  // =========================

  list(): ReservationModel[] {
    return this.reservationStoreService.list();
  }

  // Methode listByUser: recupere les donnees necessaires a cette fonctionnalite.
  listByUser(matricule: string): ReservationModel[] {
    return this.reservationQueryService.listByUser(this.list(), matricule);
  }

  // Methode listInvitationsByEmail: recupere les donnees necessaires a cette fonctionnalite.
  listInvitationsByEmail(email: string): ReservationModel[] {
    return this.reservationQueryService.listInvitationsByEmail(this.list(), email);
  }

  // Methode listInvitationsForUser: recupere les donnees necessaires a cette fonctionnalite.
  listInvitationsForUser(email: string, matricule: string): ReservationModel[] {
    return this.reservationQueryService.listInvitationsForUser(this.list(), email, matricule);
  }

  // Methode getInvitationStatus: recupere les donnees necessaires a cette fonctionnalite.
  getInvitationStatus(match: ReservationModel, email: string, matricule: string): 'PENDING' | 'ACCEPTED' {
    return this.reservationQueryService.getInvitationStatus(match, email, matricule);
  }

  // =========================
  // Disponibilité / validation
  // =========================

  isSlotAvailable(clubName: string, courtName: string, date: string, time: string): boolean {
    return this.reservationQueryService.isSlotAvailable(
      this.list(),
      clubName,
      courtName,
      date,
      time
    );
  }

  // Methode canUserReserveClub: verifie une condition metier et renvoie le resultat attendu.
  canUserReserveClub(params: {
    matricule: string;
    userSiteName?: string;
    clubName: string;
    reservationDate: string;
  }): { allowed: boolean; message: string } {
    return this.reservationRulesService.canUserReserveClub(params);
  }

  // =========================
  // Création / modification réservation
  // =========================

  add(data: {
    organizerMatricule: string;
    clubName: string;
    courtName: string;
    time: string;
    date: string;
    total: number;
    siteName?: string;
    visibility: MatchVisibility;
    invitedMatricules?: string[];
    invitedEmails?: string[];
  }): ReservationModel {
    const result = this.reservationMatchService.add(this.list(), data);
    this.write(result.reservations);
    return result.created;
  }

  // Methode cancel: verifie une condition metier et renvoie le resultat attendu.
  cancel(id: string): void {
    const result = this.reservationMatchService.cancel(this.list(), id);
    this.write(result.reservations);

    if (result.canceled?.organizerMatricule) {
      this.userService.blockBookingForDays(result.canceled.organizerMatricule, 7);
    }
  }

  // Methode adminCancelReservation: gere admin cancel reservation de ce bloc.
  adminCancelReservation(id: string): void {
    const updated = this.reservationMatchService.adminCancelReservation(this.list(), id);
    this.write(updated);
  }

  // =========================
  // Invitations privées
  // =========================

  inviteByEmails(matchId: string, emails: string[]): void {
    const result = this.reservationInvitationService.inviteByEmails(this.list(), matchId, emails);
    this.write(result.reservations);

    result.newlyInvitedEmails.forEach(email => {
      this.notificationService.add({
        type: 'INVITE_PRIVATE',
        title: 'Invitation reçue',
        message: `Tu as été invité à un match privé chez ${result.match.clubName}.`,
        matchId: result.match.id,
        clubName: result.match.clubName,
        date: result.match.date,
        time: result.match.time,
        email,
      });
    });
  }

  // Methode acceptPrivateInvitationAndMarkPaid: traite l action utilisateur avec les validations necessaires.
  acceptPrivateInvitationAndMarkPaid(matchId: string, email: string, matricule: string): void {
    const result = this.reservationInvitationService.acceptPrivateInvitationAndMarkPaid(
      this.list(),
      matchId,
      email,
      matricule
    );

    this.write(result.reservations);

    this.notificationService.add({
      type: 'MATCH_PAID',
      title: 'Invitation acceptée',
      message: `Un joueur invité a payé sa place pour ton match sur ${result.match.courtName}.`,
      matchId: result.match.id,
      clubName: result.match.clubName,
      date: result.match.date,
      time: result.match.time,
      userMatricule: result.match.organizerMatricule,
    });
  }

  // =========================
  // Matches publics / participation
  // =========================

  join(matchId: string, matricule: string): void {
    const updated = this.reservationMatchService.join(this.list(), matchId, matricule);
    this.write(updated);
  }

  // Methode markPaid: gere mark paid de ce bloc.
  markPaid(matchId: string, matricule: string): void {
    const updated = this.reservationMatchService.markPaid(this.list(), matchId, matricule);
    this.write(updated);
  }

  // Methode joinAndMarkPaid: traite l action utilisateur avec les validations necessaires.
  joinAndMarkPaid(matchId: string, matricule: string): void {
    const result = this.reservationMatchService.joinAndMarkPaid(this.list(), matchId, matricule);
    this.write(result.reservations);

    if (result.match) {
      this.notificationService.add({
        type: 'MATCH_JOINED',
        title: 'Des joueurs ont rejoint',
        message: `Un joueur a rejoint ton match sur ${result.match.courtName}.`,
        matchId: result.match.id,
        clubName: result.match.clubName,
        date: result.match.date,
        time: result.match.time,
        userMatricule: result.match.organizerMatricule,
      });
    }
  }

  // =========================
  // Dette organisateur
  // =========================

  getOrganizerOutstandingDebt(matricule: string): number {
    return this.reservationQueryService.getOrganizerOutstandingDebt(this.list(), matricule);
  }

  // Methode clearOrganizerDebtForMatch: supprime ou reinitialise les donnees concernees.
  clearOrganizerDebtForMatch(matchId: string): void {
    const updated = this.reservationMatchService.clearOrganizerDebtForMatch(this.list(), matchId);
    this.write(updated);
  }

  // =========================
  // Réservations par site
  // =========================

  listBySite(siteName: string): ReservationModel[] {
    return this.reservationQueryService.listBySite(this.list(), siteName);
  }

  // Methode listBySiteAndDate: recupere les donnees necessaires a cette fonctionnalite.
  listBySiteAndDate(siteName: string, date: string): ReservationModel[] {
    return this.reservationQueryService.listBySiteAndDate(this.list(), siteName, date);
  }

  // Methode listReservedSlotsBySiteAndDate: recupere les donnees necessaires a cette fonctionnalite.
  listReservedSlotsBySiteAndDate(siteName: string, date: string): Array<{
    reservationId: string;
    courtName: string;
    time: string;
    clubName: string;
    date: string;
    organizerMatricule: string;
    playersCount: number;
    total: number;
  }> {
    return this.reservationQueryService.listReservedSlotsBySiteAndDate(
      this.list(),
      siteName,
      date
    );
  }

  // =========================
  // Statistiques
  // =========================

  getGlobalStats() {
    return this.reservationStatsService.getGlobalStats(this.list());
  }

  // Methode getGlobalStatsDetailed: recupere les donnees necessaires a cette fonctionnalite.
  getGlobalStatsDetailed() {
    return this.reservationStatsService.getGlobalStatsDetailed(this.list());
  }

  // Methode getSiteStats: recupere les donnees necessaires a cette fonctionnalite.
  getSiteStats(siteName: string) {
    return this.reservationStatsService.getSiteStats(this.list(), siteName);
  }

  // =========================
  // Persistance
  // =========================

  private write(all: ReservationModel[]) {
    this.reservationStoreService.write(all);
  }
}

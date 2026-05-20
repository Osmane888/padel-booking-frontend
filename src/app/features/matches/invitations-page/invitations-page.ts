import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { UserService } from '../../../core/services/user-service';
import {
  NotificationApiService,
  NotificationResponseDTO,
} from '../../../core/services/notification-api.service';
import { PrivateInvitationApiService } from '../../../core/services/private-invitation-api.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';

@Component({
  selector: 'app-invitations-page',
  standalone: true,
  imports: [CommonModule, EmptyState, PageHeader],
  templateUrl: './invitations-page.html',
})
export class InvitationsPage {
  private userService = inject(UserService);
  private notificationApiService = inject(NotificationApiService);
  private privateInvitationApiService = inject(PrivateInvitationApiService);
  private router = inject(Router);

  currentUser = this.userService.currentUser;

  loading = signal(false);
  actionLoadingId = signal<number | null>(null);
  invitations = signal<NotificationResponseDTO[]>([]);
  errorMessage = signal('');
  successMessage = signal('');

  hasResults = computed(() => this.invitations().length > 0);

  constructor() {
    this.loadInvitations();
  }

  loadInvitations() {
    this.errorMessage.set('');
    this.successMessage.set('');

    const matricule = this.currentUser()?.matricule;
    if (!matricule) {
      this.invitations.set([]);
      return;
    }

    this.loading.set(true);

    this.notificationApiService.getNotifications(matricule).subscribe(results => {
      const filtered = results.filter(
        item => String(item.type || '').trim().toUpperCase() === 'PRIVATE_MATCH_INVITATION'
      );

      this.invitations.set(filtered);
      this.loading.set(false);
    });
  }

  getInvitationStatus(invitation: NotificationResponseDTO): string {
    return invitation.read ? 'Vue' : 'En attente';
  }

  formatDateTime(value: string | null | undefined): string {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    return date.toLocaleString('fr-BE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  navigateToMatchDetail(invitation: NotificationResponseDTO) {
    if (!invitation.matchId) {
      this.errorMessage.set('Détail du match introuvable.');
      this.successMessage.set('');
      return;
    }

    const matricule = this.currentUser()?.matricule;
    if (matricule && !invitation.read) {
      this.notificationApiService.markAsRead(invitation.id, matricule).subscribe(marked => {
        if (marked) {
          this.invitations.update(items =>
            items.map(item => item.id === invitation.id ? marked : item)
          );
        }
      });
    }

    this.router.navigate(['/match', invitation.matchId]);
  }

  acceptInvitationAndGoToPayment(invitation: NotificationResponseDTO) {
    const matricule = this.currentUser()?.matricule;
    const matchId = invitation.matchId ?? 0;

    if (!matricule || !matchId) {
      this.errorMessage.set('Invitation invalide.');
      this.successMessage.set('');
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.actionLoadingId.set(invitation.id);

    this.privateInvitationApiService.acceptInvitation(matchId, matricule).subscribe(result => {
      this.actionLoadingId.set(null);

      if (!result) {
        this.errorMessage.set('Impossible d’accepter cette invitation.');
        return;
      }

      if (!invitation.read) {
        this.notificationApiService.markAsRead(invitation.id, matricule).subscribe(marked => {
          if (marked) {
            this.invitations.update(items =>
              items.map(item => item.id === invitation.id ? marked : item)
            );
          }
        });
      }

      this.successMessage.set('Invitation acceptée. Redirection vers le paiement...');

      this.router.navigate(['/payment'], {
        queryParams: {
          mode: 'JOIN_PRIVATE_INVITE',
          matchId: result.matchId,
          matchParticipantId: result.matchParticipantId,
          total: result.amount,
        },
      });
    });
  }

  navigateToProfile() {
    this.router.navigate(['/user']);
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { UserService } from '../../../core/services/user-service';
import {
  NotificationApiService,
  NotificationResponseDTO,
} from '../../../core/services/notification-api.service';
import { PrivateInvitationApiService } from '../../../core/services/private-invitation-api.service';
import { MatchApiService } from '../../../core/services/match-api.service';

@Component({
  selector: 'app-notifications-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notifications-page.html',
})
export class NotificationsPage {
  private userService = inject(UserService);
  private notificationApiService = inject(NotificationApiService);
  private privateInvitationApiService = inject(PrivateInvitationApiService);
  private matchApiService = inject(MatchApiService);
  private router = inject(Router);

  loading = signal(false);
  actionLoadingId = signal<number | null>(null);
  notifications = signal<NotificationResponseDTO[]>([]);
  errorMessage = signal('');
  successMessage = signal('');

  currentUser = this.userService.currentUser;

  unreadCount = computed(() =>
    this.notifications().filter(notification => !notification.read).length
  );

  constructor() {
    this.loadNotifications();
  }

  loadNotifications() {
    this.errorMessage.set('');
    this.successMessage.set('');

    const matricule = this.currentUser()?.matricule;
    if (!matricule) {
      this.notifications.set([]);
      return;
    }

    this.loading.set(true);

    this.notificationApiService.getNotifications(matricule).subscribe(results => {
      this.notifications.set(results);
      this.loading.set(false);
    });
  }

  markAsRead(notification: NotificationResponseDTO) {
    const matricule = this.currentUser()?.matricule;
    if (!matricule || notification.read) {
      return;
    }

    this.actionLoadingId.set(notification.id);

    this.notificationApiService.markAsRead(notification.id, matricule).subscribe(result => {
      this.actionLoadingId.set(null);

      if (!result) {
        this.errorMessage.set('Impossible de marquer la notification comme lue.');
        return;
      }

      this.notifications.update(items =>
        items.map(item => item.id === notification.id ? result : item)
      );
    });
  }

  acceptInvitationAndGoToPayment(notification: NotificationResponseDTO) {
    const matricule = this.currentUser()?.matricule;
    const matchId = notification.matchId ?? 0;

    if (!matricule || !matchId) {
      this.errorMessage.set('Invitation invalide.');
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.actionLoadingId.set(notification.id);

    this.privateInvitationApiService.acceptInvitation(matchId, matricule).subscribe(result => {
      if (!result) {
        this.actionLoadingId.set(null);
        this.errorMessage.set('Impossible d’accepter l’invitation.');
        return;
      }

      if (!notification.read) {
        this.notificationApiService.markAsRead(notification.id, matricule).subscribe(marked => {
          if (marked) {
            this.notifications.update(items =>
              items.map(item => item.id === notification.id ? marked : item)
            );
          }
        });
      }

      this.matchApiService.getMatchById(String(result.matchId)).subscribe(match => {
        this.actionLoadingId.set(null);

        if (!match) {
          this.errorMessage.set('Impossible de récupérer le match.');
          return;
        }

        const startDatetime = String(match.startDatetime || '');
        const [datePart, timePart = ''] = startDatetime.split('T');

        this.router.navigate(['/payment'], {
          queryParams: {
            clubName: match.siteName ?? '—',
            courtName: match.courtName ?? '—',
            siteName: match.siteName ?? '',
            date: datePart ?? '',
            time: timePart.slice(0, 5) || '—',
            total: result.amount,
            visibility: (match.visibility ?? 'PRIVATE').toUpperCase(),
            mode: 'JOIN_PRIVATE_INVITE',
            matchId: result.matchId,
            matchParticipantId: result.matchParticipantId,
            organizerMatricule: match.organizerMatricule ?? '',
          },
        });
      });
    });
  }

  openMatch(notification: NotificationResponseDTO) {
    if (!notification.matchId) {
      return;
    }

    this.router.navigate(['/match', notification.matchId]);
  }

  isPrivateInvitation(notification: NotificationResponseDTO): boolean {
    return notification.type === 'PRIVATE_MATCH_INVITATION';
  }

  formatDate(value: string): string {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString('fr-BE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

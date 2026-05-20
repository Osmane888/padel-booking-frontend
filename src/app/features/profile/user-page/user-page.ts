import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { UserService } from '../../../core/services/user-service';
import {
  DebtApiService,
  MemberDebtResponseDTO,
} from '../../../core/services/debt-api.service';
import {
  PenaltyApiService,
  BookingPenaltyResponseDTO,
} from '../../../core/services/penalty-api.service';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './user-page.html',
})
export class ProfilePage {
  private userService = inject(UserService);
  private debtApiService = inject(DebtApiService);
  private penaltyApiService = inject(PenaltyApiService);
  private router = inject(Router);

  me = this.userService.currentUser;

  loading = signal(false);
  debts = signal<MemberDebtResponseDTO[]>([]);
  penalties = signal<BookingPenaltyResponseDTO[]>([]);
  errorMessage = signal('');

  openDebts = computed(() =>
    this.debts().filter(debt => String(debt.status || '').toUpperCase() === 'OPEN')
  );

  paidDebts = computed(() =>
    this.debts().filter(debt => String(debt.status || '').toUpperCase() === 'PAID')
  );

  activePenalties = computed(() =>
    this.penalties().filter(penalty => penalty.active)
  );

  totalOpenDebtAmount = computed(() =>
    Number(
      this.openDebts()
        .reduce((sum, debt) => sum + Number(debt.amountRemaining || 0), 0)
        .toFixed(2)
    )
  );

  hasBlockingStatus = computed(() =>
    this.openDebts().length > 0 || this.activePenalties().length > 0
  );

  constructor() {
    this.loadBackendProfileData();
  }

  loadBackendProfileData() {
    this.errorMessage.set('');

    const user = this.me();
    if (!user?.matricule) {
      this.debts.set([]);
      this.penalties.set([]);
      return;
    }

    this.loading.set(true);

    this.debtApiService.getDebtsByMember(user.matricule).subscribe({
      next: results => {
        this.debts.set(results);
      },
      error: () => {
        this.errorMessage.set('Impossible de charger les dettes.');
      },
    });

    this.penaltyApiService.getPenaltiesByMember(user.matricule).subscribe({
      next: results => {
        this.penalties.set(results);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Impossible de charger les pénalités.');
      },
    });
  }

  goToDebts() {
    this.router.navigate(['/debts']);
  }

  goToNotifications() {
    this.router.navigate(['/notifications']);
  }

  goToReservations() {
    this.router.navigate(['/my-reservations']);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      const [year, month, day] = String(value).split('-');
      if (year && month && day) {
        return `${day}/${month}/${year}`;
      }
      return String(value);
    }

    return date.toLocaleDateString('fr-BE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  getRoleLabel(role: string | null | undefined): string {
    const value = String(role || '').trim();

    if (value === 'AdminGlobal') return 'Administrateur global';
    if (value === 'AdminClub') return 'Administrateur du site';

    return 'Membre';
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  DebtApiService,
  MemberDebtResponseDTO,
} from '../../../core/services/debt-api.service';
import { UserService } from '../../../core/services/user-service';

@Component({
  selector: 'app-debts-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './debts-page.html',
})
export class DebtsPage {
  private debtApiService = inject(DebtApiService);
  private userService = inject(UserService);

  currentUser = this.userService.currentUser;

  loading = signal(false);
  actionLoadingId = signal<number | null>(null);
  debts = signal<MemberDebtResponseDTO[]>([]);
  errorMessage = signal('');
  successMessage = signal('');

  openDebts = computed(() =>
    this.debts().filter(debt => String(debt.status || '').toUpperCase() === 'OPEN')
  );

  paidDebts = computed(() =>
    this.debts().filter(debt => String(debt.status || '').toUpperCase() === 'PAID')
  );

  totalOpenAmount = computed(() =>
    Number(
      this.openDebts()
        .reduce((sum, debt) => sum + Number(debt.amountRemaining || 0), 0)
        .toFixed(2)
    )
  );

  constructor() {
    this.loadDebts();
  }

  loadDebts() {
    this.errorMessage.set('');
    this.successMessage.set('');

    const matricule = this.currentUser()?.matricule;
    if (!matricule) {
      this.debts.set([]);
      return;
    }

    this.loading.set(true);

    this.debtApiService.getDebtsByMember(matricule).subscribe(results => {
      this.debts.set(results);
      this.loading.set(false);
    });
  }

  canPay(debt: MemberDebtResponseDTO): boolean {
    return String(debt.status || '').toUpperCase() === 'OPEN'
      && Number(debt.amountRemaining || 0) > 0;
  }

  payDebt(debt: MemberDebtResponseDTO) {
    const matricule = this.currentUser()?.matricule;
    if (!matricule || !this.canPay(debt)) {
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.actionLoadingId.set(debt.id);

    this.debtApiService.payDebt(debt.id, matricule).subscribe(result => {
      this.actionLoadingId.set(null);

      if (!result) {
        this.errorMessage.set('Impossible de payer cette dette pour le moment.');
        return;
      }

      this.debts.update(items =>
        items.map(item => item.id === debt.id ? result : item)
      );

      this.successMessage.set('Dette payée avec succès.');
    });
  }

  formatDateTime(value: string | null | undefined): string {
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

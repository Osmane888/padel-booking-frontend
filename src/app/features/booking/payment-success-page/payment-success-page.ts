import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { formatDisplayDate } from '../../../core/utils/date.utils';

type MatchVisibility = 'PUBLIC' | 'PRIVATE';

@Component({
  selector: 'app-payment-success-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './payment-success-page.html',
})
export class PaymentSuccessPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  clubName = signal<string>('—');
  courtName = signal<string>('—');
  time = signal<string>('—');
  total = signal<number>(0);

  baseTotal = signal<number>(0);
  outstandingDebt = signal<number>(0);

  date = signal<string>('');
  siteName = signal<string>('');

  visibility = signal<MatchVisibility>('PUBLIC');

  invitedMatricules = signal<string[]>([]);
  invitedEmails = signal<string[]>([]);

  paymentMode = signal<string>('CREATE_MATCH');
  matchId = signal<string>('');

  errorMessage = signal('');

  reference = computed(() => {
    const time = this.time() || '—';
    return `PADEL-${time.replace(':', '')}-${Math.floor(Math.random() * 9000 + 1000)}`;
  });

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      this.clubName.set(params.get('clubName') ?? '—');
      this.courtName.set(params.get('courtName') ?? '—');
      this.time.set(params.get('time') ?? '—');

      this.total.set(Number(params.get('total') ?? 0));
      this.baseTotal.set(Number(params.get('baseTotal') ?? 0));
      this.outstandingDebt.set(Number(params.get('outstandingDebt') ?? 0));

      this.date.set(params.get('date') ?? '');
      this.siteName.set(params.get('siteName') ?? '');

      const visibility = (params.get('visibility') ?? 'PUBLIC').toUpperCase();
      this.visibility.set(visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC');

      const emails = (params.get('invitedEmails') ?? '')
        .split(',')
        .map(value => value.trim().toLowerCase())
        .filter(Boolean);
      this.invitedEmails.set(emails);

      const matricules = (params.get('invitedMatricules') ?? '')
        .split(',')
        .map(value => value.trim())
        .filter(Boolean);
      this.invitedMatricules.set(matricules);

      this.paymentMode.set(params.get('mode') ?? 'CREATE_MATCH');
      this.matchId.set(params.get('matchId') ?? '');
    });
  }

  formatDisplayDate(date: string | undefined | null): string {
    return formatDisplayDate(date);
  }

  navigateToHome() {
    this.router.navigate(['/home']);
  }

  navigateToReservations() {
    this.router.navigate(['/my-reservations']);
  }

  navigateToClub() {
    this.router.navigate(['/home']);
  }
}

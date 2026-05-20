import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { UserService } from '../../../core/services/user-service';
import { PaymentApiService } from '../../../core/services/payment-api.service';
import { MatchApiService } from '../../../core/services/match-api.service';
import {
  DebtApiService,
  MemberDebtResponseDTO,
} from '../../../core/services/debt-api.service';
import { formatDisplayDate } from '../../../core/utils/date.utils';


type MatchVisibility = 'PUBLIC' | 'PRIVATE';

@Component({
  selector: 'app-payment-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './payment-page.html',
})
export class PaymentPage {
  private formBuilder = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private userService = inject(UserService);
  private paymentApiService = inject(PaymentApiService);
  private matchApiService = inject(MatchApiService);
  private debtApiService = inject(DebtApiService);

  currentUser = this.userService.currentUser;

  paymentError = signal('');
  isSubmitting = signal(false);
  memberDebts = signal<MemberDebtResponseDTO[]>([]);

  clubId = computed(() => Number(this.route.snapshot.queryParamMap.get('clubId') ?? 0));
  courtId = computed(() => Number(this.route.snapshot.queryParamMap.get('courtId') ?? 0));

  clubName = computed(() => this.route.snapshot.queryParamMap.get('clubName') ?? '—');
  courtName = computed(() => this.route.snapshot.queryParamMap.get('courtName') ?? '—');
  time = computed(() => this.route.snapshot.queryParamMap.get('time') ?? '—');
  date = computed(() => this.route.snapshot.queryParamMap.get('date') ?? '');
  siteName = computed(() => this.route.snapshot.queryParamMap.get('siteName') ?? '');

  baseTotal = computed(() => Number(this.route.snapshot.queryParamMap.get('total') ?? 0));

  visibility = computed<MatchVisibility>(() => {
    const value = (this.route.snapshot.queryParamMap.get('visibility') ?? 'PUBLIC').toUpperCase();
    return value === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
  });

  invitedMatricules = computed(() => this.route.snapshot.queryParamMap.get('invitedMatricules') ?? '');
  invitedEmails = computed(() => this.route.snapshot.queryParamMap.get('invitedEmails') ?? '');

  paymentMode = computed(() => this.route.snapshot.queryParamMap.get('mode') ?? 'CREATE_MATCH');
  matchId = computed(() => this.route.snapshot.queryParamMap.get('matchId') ?? '');
  matchParticipantId = computed(() => Number(this.route.snapshot.queryParamMap.get('matchParticipantId') ?? 0));

  openOrganizerDebts = computed(() =>
    this.memberDebts().filter(debt =>
      String(debt.status || '').toUpperCase() === 'OPEN' &&
      String(debt.debtType || '').toUpperCase() === 'ORGANIZER_BALANCE'
    )
  );

  openOrganizerDebtAmount = computed(() =>
    Number(
      this.openOrganizerDebts()
        .reduce((sum, debt) => sum + Number(debt.amountRemaining || 0), 0)
        .toFixed(2)
    )
  );

  hasOpenOrganizerDebt = computed(() => this.openOrganizerDebtAmount() > 0);

  total = computed(() => Number(this.baseTotal().toFixed(2)));

  paymentForm = this.formBuilder.nonNullable.group({
    cardHolder: ['', [Validators.required, Validators.minLength(2)]],
    cardNumber: ['', [Validators.required, Validators.pattern(/^\d{16}$/)]],
    expirationDate: ['', [Validators.required, Validators.pattern(/^(0[1-9]|1[0-2])\/\d{2}$/)]],
    cvc: ['', [Validators.required, Validators.pattern(/^\d{3}$/)]],
  });

  constructor() {
    this.loadMemberDebts();
  }

  private loadMemberDebts() {
    const user = this.currentUser();
    if (!user?.matricule) {
      this.memberDebts.set([]);
      return;
    }

    this.debtApiService.getDebtsByMember(user.matricule).subscribe(results => {
      this.memberDebts.set(results);
    });
  }

  formatDisplayDate(date: string | undefined | null): string {
    return formatDisplayDate(date);
  }

  isFieldInvalid(fieldName: 'cardHolder' | 'cardNumber' | 'expirationDate' | 'cvc'): boolean {
    const field = this.paymentForm.controls[fieldName];
    return field.invalid && (field.touched || field.dirty);
  }

  getFieldError(fieldName: 'cardHolder' | 'cardNumber' | 'expirationDate' | 'cvc'): string {
    const field = this.paymentForm.controls[fieldName];
    if (!field.errors) return '';

    if (field.errors['required']) {
      if (fieldName === 'cardHolder') return 'Le nom du titulaire est obligatoire.';
      if (fieldName === 'cardNumber') return 'Le numéro de carte est obligatoire.';
      if (fieldName === 'expirationDate') return 'La date d’expiration est obligatoire.';
      return 'Le CVC est obligatoire.';
    }

    if (field.errors['minlength']) {
      return 'Le nom doit contenir au moins 2 caractères.';
    }

    if (field.errors['pattern']) {
      if (fieldName === 'cardNumber') return 'Le numéro de carte doit contenir 16 chiffres.';
      if (fieldName === 'expirationDate') return 'Le format doit être MM/AA.';
      if (fieldName === 'cvc') return 'Le CVC doit contenir 3 chiffres.';
    }

    return 'Champ invalide.';
  }

  submitPayment() {
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      return;
    }

    this.paymentError.set('');

    if (
      this.paymentMode() === 'JOIN_PUBLIC' ||
      this.paymentMode() === 'JOIN_PRIVATE_INVITE'
    ) {
      this.submitParticipationPayment();
      return;
    }

    if (this.paymentMode() === 'CREATE_MATCH') {
      this.submitCreateMatchPayment();
      return;
    }

    this.router.navigate(['/payment-success'], {
      queryParams: {
        clubName: this.clubName(),
        courtName: this.courtName(),
        time: this.time(),
        date: this.date(),
        siteName: this.siteName(),
        total: this.total(),
        baseTotal: this.baseTotal(),
        outstandingDebt: this.openOrganizerDebtAmount(),
        visibility: this.visibility(),
        invitedMatricules: this.invitedMatricules(),
        invitedEmails: this.invitedEmails(),
        mode: this.paymentMode(),
        matchId: this.matchId(),
      },
    });
  }

  private submitCreateMatchPayment() {
    const user = this.currentUser();
    const courtId = this.courtId();
    const date = this.date();
    const time = this.time();

    if (!user) {
      this.paymentError.set('Utilisateur introuvable.');
      return;
    }

    if (this.hasOpenOrganizerDebt()) {
      this.paymentError.set(
        `Tu as encore €${this.openOrganizerDebtAmount()} de dette organisateur. Règle-la d’abord dans "Mes dettes".`
      );
      return;
    }

    if (!courtId || !date || !time || time === '—') {
      this.paymentError.set('Informations de réservation invalides.');
      return;
    }

    const startTime = `${date}T${time}:00`;

    this.isSubmitting.set(true);

    this.matchApiService.createMatch(
      courtId,
      user.matricule,
      startTime,
      this.visibility()
    ).subscribe(createdMatch => {
      this.isSubmitting.set(false);

      if (!createdMatch) {
        this.paymentError.set('Impossible de créer le match pour le moment.');
        return;
      }

      this.router.navigate(['/payment-success'], {
        queryParams: {
          clubName: this.clubName(),
          courtName: this.courtName(),
          time: this.time(),
          date: this.date(),
          siteName: this.siteName(),
          total: this.total(),
          baseTotal: this.baseTotal(),
          outstandingDebt: this.openOrganizerDebtAmount(),
          visibility: this.visibility(),
          invitedMatricules: this.invitedMatricules(),
          invitedEmails: this.invitedEmails(),
          mode: this.paymentMode(),
          matchId: createdMatch.id,
        },
      });
    });
  }

  private submitParticipationPayment() {
    const matchParticipantId = this.matchParticipantId();
    const amount = this.total();

    if (!matchParticipantId) {
      this.paymentError.set('Participant de match introuvable pour le paiement.');
      return;
    }

    const externalReference = this.buildExternalReference();

    this.isSubmitting.set(true);

    this.paymentApiService.createParticipationPayment(
      matchParticipantId,
      amount,
      externalReference
    ).pipe(
      switchMap(createdPayment => {
        if (!createdPayment) {
          return of(null);
        }

        return this.paymentApiService.markPaymentAsPaid(createdPayment.id, externalReference);
      })
    ).subscribe(paidPayment => {
      this.isSubmitting.set(false);

      if (!paidPayment) {
        this.paymentError.set('Impossible de valider le paiement pour le moment.');
        return;
      }

      this.router.navigate(['/payment-success'], {
        queryParams: {
          clubName: this.clubName(),
          courtName: this.courtName(),
          time: this.time(),
          date: this.date(),
          siteName: this.siteName(),
          total: this.total(),
          baseTotal: this.baseTotal(),
          outstandingDebt: this.openOrganizerDebtAmount(),
          visibility: this.visibility(),
          invitedMatricules: this.invitedMatricules(),
          invitedEmails: this.invitedEmails(),
          mode: this.paymentMode(),
          matchId: this.matchId(),
          matchParticipantId: this.matchParticipantId(),
          paymentId: paidPayment.id,
          paymentStatus: paidPayment.paymentStatus,
          externalReference: paidPayment.externalReference,
        },
      });
    });
  }

  private buildExternalReference(): string {
    const time = (this.time() || '0000').replace(':', '');
    return `PAY-${time}-${Math.floor(Math.random() * 9000 + 1000)}`;
  }

  navigateBack() {
    if (
      (this.paymentMode() === 'JOIN_PUBLIC' || this.paymentMode() === 'JOIN_PRIVATE_INVITE') &&
      this.matchId()
    ) {
      this.router.navigate(['/match', this.matchId()]);
      return;
    }

    this.router.navigate(['/my-reservations']);
  }

  goToDebts() {
    this.router.navigate(['/debts']);
  }
}

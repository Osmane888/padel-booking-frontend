import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserService } from '../../../core/services/user-service';
import { ClubService } from '../../../core/services/club.service';
import { MemberType } from '../../../models/user.model';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register-page.html',
})
export class RegisterPage {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private userService = inject(UserService);
  private clubService = inject(ClubService);

  errorMessage = signal('');
  successMessage = signal('');
  submitted = signal(false);
  isSubmitting = signal(false);

  clubs = computed(() => this.clubService.getClubs());

  form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
    phone: ['', [Validators.pattern(/^\+?[0-9 ]{8,15}$/)]],
    city: ['Bruxelles', [Validators.required]],
    level: ['Débutant', [Validators.required]],
    memberType: ['FREE' as MemberType, [Validators.required]],
    siteId: [''],
  });

  get isSiteMember(): boolean {
    return this.form.controls.memberType.value === 'SITE';
  }

  submit() {
    this.submitted.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const memberType = this.form.controls.memberType.value;
    const rawSiteId = this.form.controls.siteId.value;
    const siteId: number | undefined = rawSiteId ? Number(rawSiteId) : undefined;
    if (memberType === 'SITE' && !siteId) {
      this.errorMessage.set('Sélectionne un club.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    this.userService.register({
      firstName: this.form.controls.firstName.value.trim(),
      lastName: this.form.controls.lastName.value.trim(),
      email: this.form.controls.email.value.trim().toLowerCase(),
      password: this.form.controls.password.value,
      phone: this.form.controls.phone.value.trim(),
      city: this.form.controls.city.value.trim(),
      level: this.form.controls.level.value.trim(),
      memberType,
      role: 'User',
      siteId: memberType === 'SITE' ? siteId : undefined,
      siteName: memberType === 'SITE'
        ? (this.clubs().find(club => club.id === siteId)?.name ?? undefined)
        : undefined,
      active: true,
      bookingBlockedUntil: undefined,
    }).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (!response) {
          this.errorMessage.set('Erreur lors de l’inscription.');
          return;
        }

        this.successMessage.set(`${response.message} Ton matricule de connexion est : ${response.matricule}`);
        this.form.reset();
        this.submitted.set(false);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(error?.message ?? 'Erreur lors de l’inscription.');
      }
    });
  }
}

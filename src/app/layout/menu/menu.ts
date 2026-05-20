import { Component, computed, inject, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs/operators';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { UserService } from '../../core/services/user-service';
import { NotificationApiService } from '../../core/services/notification-api.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './menu.html',
})
export class Menu {
  private router = inject(Router);
  private userService = inject(UserService);
  private notificationApiService = inject(NotificationApiService);
  private destroyRef = inject(DestroyRef);

  mobileOpen = false;

  me = this.userService.currentUser;

  unreadNotificationsCount = signal(0);

  readonly routes = {
    home: '/home',
    clubs: '/clubs',
    myReservations: '/my-reservations',
    login: '/login',
    register: '/register',
    profile: '/user',
    notifications: '/notifications',
    debts: '/debts',
    adminGlobal: '/admin-global',
    adminSite: '/admin-site',
    publicMatches: '/matches-publics',
  };

  initials = computed(() => {
    const user = this.me();
    if (!user) return '—';
    return `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  });

  roleLabel = computed(() => {
    const role = this.me()?.role;
    if (role === 'AdminGlobal') return 'Admin global';
    if (role === 'AdminClub') return 'Admin site';
    return 'Joueur';
  });

  hasUnreadNotifications = computed(() => this.unreadNotificationsCount() > 0);

  constructor() {
    this.refreshUnreadNotifications();

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.refreshUnreadNotifications();
      });

    interval(20000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshUnreadNotifications();
      });
  }

  private refreshUnreadNotifications() {
    const user = this.me();

    if (!user?.matricule) {
      this.unreadNotificationsCount.set(0);
      return;
    }

    this.notificationApiService.getNotifications(user.matricule).subscribe(results => {
      const unread = results.filter(notification => !notification.read).length;
      this.unreadNotificationsCount.set(unread);
    });
  }

  // Methode toggle: gere toggle de ce bloc.
  toggle() {
    this.mobileOpen = !this.mobileOpen;
  }

  // Methode closeMobile: gere close mobile de ce bloc.
  closeMobile() {
    this.mobileOpen = false;
  }

  // Methode logout: ferme la session utilisateur courante.
  logout() {
    this.userService.logout();
    this.closeMobile();
    this.unreadNotificationsCount.set(0);
    this.router.navigate([this.routes.home], { replaceUrl: true });
  }
}

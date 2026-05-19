import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClubService } from '../../../core/services/club.service';
import {
  AdminReservedSlotResponseDTO,
  AvailabilityApiService
} from '../../../core/services/availability-api.service';
import { ReservationService } from '../../../core/services/reservation-service';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SiteDatePickerComponent } from '../../../shared/components/site-date-picker/site-date-picker';
import { getTodayIso } from '../../../core/utils/date.utils';

@Component({
  selector: 'app-admin-global-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, StatCard, PageHeader, RouterLink, SiteDatePickerComponent],
  templateUrl: './admin-global-dashboard-page.html',
})
export class AdminGlobalDashboardPage {
  private reservationService = inject(ReservationService);
  private clubService = inject(ClubService);
  private availabilityApiService = inject(AvailabilityApiService);

  infoMessage = signal('');
  errorMessage = signal('');

  selectedSiteId = signal(0);
  selectedScheduleDate = signal(getTodayIso());
  closedWeekdays = signal<number[]>([]);
  reservedSlots = signal<AdminReservedSlotResponseDTO[]>([]);

  dashboardStats = computed(() =>
    this.reservationService.getGlobalStatsDetailed()
  );

  siteOptions = computed(() => this.clubService.getClubs());

  weekdayOptions = [
    { value: 0, label: 'Dim' },
    { value: 1, label: 'Lun' },
    { value: 2, label: 'Mar' },
    { value: 3, label: 'Mer' },
    { value: 4, label: 'Jeu' },
    { value: 5, label: 'Ven' },
    { value: 6, label: 'Sam' },
  ];

  constructor() {
    effect(() => {
      const sites = this.siteOptions();
      if (!sites.length) return;

      if (!this.selectedSiteId()) {
        this.selectedSiteId.set(sites[0].id);
      }
    });

    effect(() => {
      const siteId = this.selectedSiteId();

      if (!siteId) {
        this.closedWeekdays.set([]);
        return;
      }

      this.availabilityApiService.getWeeklyClosures(siteId).subscribe(response => {
        this.closedWeekdays.set(response?.weekdays ?? []);
      });
    });

    effect(() => {
      const siteId = this.selectedSiteId();
      const date = this.selectedScheduleDate();

      if (!siteId || !date) {
        this.reservedSlots.set([]);
        return;
      }

      this.availabilityApiService.getReservedSlots(siteId, date).subscribe(results => {
        this.reservedSlots.set(results);
      });
    });
  }

  maxSiteRevenue = computed(() => {
    const values = this.dashboardStats().bySite.map(site => site.revenue);
    return values.length ? Math.max(...values) : 1;
  });

  getRevenueWidth(value: number): number {
    const max = this.maxSiteRevenue() || 1;
    return Math.max(10, Math.round((value / max) * 100));
  }

  isWeekdayClosed(day: number): boolean {
    return this.closedWeekdays().includes(day);
  }

  toggleClosedWeekday(day: number) {
    const siteId = this.selectedSiteId();

    if (!siteId) {
      this.errorMessage.set('Choisis un site.');
      this.infoMessage.set('');
      return;
    }

    const current = [...this.closedWeekdays()];
    const next = current.includes(day)
      ? current.filter(x => x !== day)
      : [...current, day].sort((a, b) => a - b);

    this.availabilityApiService.updateWeeklyClosures(siteId, next).subscribe(response => {
      if (!response) {
        this.errorMessage.set('Impossible de mettre à jour les jours de fermeture.');
        this.infoMessage.set('');
        return;
      }

      this.closedWeekdays.set(response.weekdays);
      this.infoMessage.set('Jours de fermeture hebdomadaire mis à jour.');
      this.errorMessage.set('');
    });
  }

  handleSiteChange(value: string) {
    this.selectedSiteId.set(Number(value) || 0);
    this.infoMessage.set('');
    this.errorMessage.set('');
  }

  handleScheduleDateChange(value: string) {
    this.selectedScheduleDate.set(value || getTodayIso());
  }
}

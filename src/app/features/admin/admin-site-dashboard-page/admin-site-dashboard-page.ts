import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClubService } from '../../../core/services/club.service';
import {
  AdminReservedSlotResponseDTO,
  AvailabilityApiService,
  SiteClosureResponseDTO
} from '../../../core/services/availability-api.service';
import { StatsApiService, AdminSiteStatsResponseDTO } from '../../../core/services/stats-api.service';
import { UserService } from '../../../core/services/user-service';
import { StatCard } from '../../../shared/components/stat-card/stat-card';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SiteDatePickerComponent } from '../../../shared/components/site-date-picker/site-date-picker';
import { getTodayIso } from '../../../core/utils/date.utils';

@Component({
  selector: 'app-admin-site-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, StatCard, PageHeader, RouterLink, SiteDatePickerComponent],
  templateUrl: './admin-site-dashboard-page.html',
})
export class AdminSiteDashboardPage {
  private userService = inject(UserService);
  private clubService = inject(ClubService);
  private availabilityApiService = inject(AvailabilityApiService);
  private statsApiService = inject(StatsApiService);

  currentUser = this.userService.currentUser;

  infoMessage = signal('');
  errorMessage = signal('');

  selectedScheduleDate = signal(getTodayIso());
  selectedClosedDate = signal('');
  closureReason = signal('');

  closedWeekdays = signal<number[]>([]);
  reservedSlots = signal<AdminReservedSlotResponseDTO[]>([]);
  siteClosures = signal<SiteClosureResponseDTO[]>([]);

  dashboardStats = signal<AdminSiteStatsResponseDTO>({
    siteId: 0,
    siteName: '',
    totalRevenue: 0,
    totalMatches: 0,
    totalPlayers: 0,
    occupancyRate: 0,
    totalMembers: 0,
    totalUsers: 0,
    totalSiteAdmins: 0,
    byCourt: [],
  });

  weekdayOptions = [
    { value: 0, label: 'Dim' },
    { value: 1, label: 'Lun' },
    { value: 2, label: 'Mar' },
    { value: 3, label: 'Mer' },
    { value: 4, label: 'Jeu' },
    { value: 5, label: 'Ven' },
    { value: 6, label: 'Sam' },
  ];

  private normalizeSiteName(value: string): string {
    return String(value || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/padely/g, 'padel')
      .replace(/[^a-z0-9]/g, '');
  }

  site = computed(() => {
    const currentSiteName = this.currentUser()?.siteName || '';
    const normalizedCurrent = this.normalizeSiteName(currentSiteName);

    return this.clubService.getClubs().find(club => {
      const normalizedClub = this.normalizeSiteName(club.name);
      return normalizedClub === normalizedCurrent;
    }) ?? null;
  });

  siteId = computed(() => this.site()?.id ?? 0);
  siteName = computed(() => this.site()?.name || this.currentUser()?.siteName || '');

  maxCourtMatches = computed(() => {
    const values = this.dashboardStats().byCourt.map(court => court.matches);
    return values.length ? Math.max(...values) : 1;
  });

  constructor() {
    effect(() => {
      const siteId = this.siteId();

      if (!siteId) {
        this.closedWeekdays.set([]);
        this.siteClosures.set([]);
        return;
      }

      this.loadStats(siteId);

      this.availabilityApiService.getWeeklyClosures(siteId).subscribe(response => {
        this.closedWeekdays.set(response?.weekdays ?? []);
      });

      this.loadSiteClosures(siteId);
    });

    effect(() => {
      const siteId = this.siteId();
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

  private loadStats(siteId: number) {
    this.statsApiService.getSiteStats(siteId).subscribe(result => {
      if (result) {
        this.dashboardStats.set(result);
      }
    });
  }

  private loadSiteClosures(siteId: number) {
    this.availabilityApiService.getSiteClosures(siteId).subscribe(results => {
      this.siteClosures.set(results);
    });
  }

  getCourtWidth(value: number): number {
    const max = this.maxCourtMatches() || 1;
    return Math.max(10, Math.round((value / max) * 100));
  }

  isWeekdayClosed(day: number): boolean {
    return this.closedWeekdays().includes(day);
  }

  toggleClosedWeekday(day: number) {
    const siteId = this.siteId();

    if (!siteId) {
      this.errorMessage.set('Site introuvable.');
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

  addClosedDate() {
    const siteId = this.siteId();
    const startDate = this.selectedClosedDate().trim();

    if (!siteId) {
      this.errorMessage.set('Site introuvable.');
      this.infoMessage.set('');
      return;
    }

    if (!startDate) {
      this.errorMessage.set('Choisis une date de fermeture.');
      this.infoMessage.set('');
      return;
    }

    this.availabilityApiService.createSiteClosure(siteId, {
      startDate,
      endDate: startDate,
      reason: this.closureReason().trim(),
    }).subscribe(result => {
      if (!result) {
        this.errorMessage.set('Impossible d’ajouter la fermeture exceptionnelle.');
        this.infoMessage.set('');
        return;
      }

      this.selectedClosedDate.set('');
      this.closureReason.set('');
      this.loadSiteClosures(siteId);

      this.infoMessage.set('Fermeture exceptionnelle ajoutée.');
      this.errorMessage.set('');
    });
  }

  removeClosedDate(closureId: number) {
    const siteId = this.siteId();

    if (!siteId) {
      this.errorMessage.set('Site introuvable.');
      this.infoMessage.set('');
      return;
    }

    this.availabilityApiService.deleteSiteClosure(siteId, closureId).subscribe(ok => {
      if (!ok) {
        this.errorMessage.set('Impossible de supprimer la fermeture.');
        this.infoMessage.set('');
        return;
      }

      this.loadSiteClosures(siteId);

      this.infoMessage.set('Fermeture exceptionnelle supprimée.');
      this.errorMessage.set('');
    });
  }

  handleScheduleDateChange(value: string) {
    this.selectedScheduleDate.set(value || getTodayIso());
  }

  formatDisplayDate(date: string): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }
}

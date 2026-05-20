import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClubService } from '../../../core/services/club.service';
import {
  AdminReservedSlotResponseDTO,
  AvailabilityApiService,
  GlobalClosureResponseDTO,
  SiteClosureResponseDTO
} from '../../../core/services/availability-api.service';
import { StatsApiService, AdminGlobalStatsResponseDTO } from '../../../core/services/stats-api.service';
import {
  AdminMonitoringApiService,
  AdminDebtItemDTO,
  AdminPenaltyItemDTO,
} from '../../../core/services/admin-monitoring-api.service';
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
  private clubService = inject(ClubService);
  private availabilityApiService = inject(AvailabilityApiService);
  private statsApiService = inject(StatsApiService);
  private adminMonitoringApiService = inject(AdminMonitoringApiService);

  infoMessage = signal('');
  errorMessage = signal('');

  selectedSiteId = signal(0);
  selectedScheduleDate = signal(getTodayIso());

  selectedClosedDate = signal('');
  closureReason = signal('');

  selectedGlobalClosedDate = signal('');
  globalClosureReason = signal('');

  closedWeekdays = signal<number[]>([]);
  reservedSlots = signal<AdminReservedSlotResponseDTO[]>([]);
  siteClosures = signal<SiteClosureResponseDTO[]>([]);
  globalClosures = signal<GlobalClosureResponseDTO[]>([]);

  monitoringLoading = signal(false);
  openDebts = signal<AdminDebtItemDTO[]>([]);
  activePenalties = signal<AdminPenaltyItemDTO[]>([]);

  dashboardStats = signal<AdminGlobalStatsResponseDTO>({
    totalRevenue: 0,
    totalMatches: 0,
    totalPlayers: 0,
    occupancyRate: 0,
    totalMembers: 0,
    totalUsers: 0,
    totalGlobalAdmins: 0,
    totalSiteAdmins: 0,
    bySite: [],
  });

  siteOptions = computed(() => this.clubService.getClubs());

  totalOpenDebtAmount = computed(() =>
    Number(
      this.openDebts()
        .reduce((sum, debt) => sum + Number(debt.amountRemaining || 0), 0)
        .toFixed(2)
    )
  );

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
    this.loadStats();
    this.loadGlobalClosures();
    this.loadAdminMonitoring();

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
        this.siteClosures.set([]);
        return;
      }

      this.availabilityApiService.getWeeklyClosures(siteId).subscribe(response => {
        this.closedWeekdays.set(response?.weekdays ?? []);
      });

      this.loadSiteClosures(siteId);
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

  private loadStats() {
    this.statsApiService.getGlobalStats().subscribe(result => {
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

  private loadGlobalClosures() {
    this.availabilityApiService.getGlobalClosures().subscribe(results => {
      this.globalClosures.set(results);
    });
  }

  loadAdminMonitoring() {
    this.monitoringLoading.set(true);

    this.adminMonitoringApiService.getAllOpenDebts().subscribe(debts => {
      this.openDebts.set(debts);
    });

    this.adminMonitoringApiService.getAllActivePenalties().subscribe(penalties => {
      this.activePenalties.set(penalties);
      this.monitoringLoading.set(false);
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

  addClosedDate() {
    const siteId = this.selectedSiteId();
    const startDate = this.selectedClosedDate().trim();

    if (!siteId) {
      this.errorMessage.set('Choisis un site.');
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
        this.errorMessage.set('Impossible d’ajouter la fermeture exceptionnelle du site.');
        this.infoMessage.set('');
        return;
      }

      this.selectedClosedDate.set('');
      this.closureReason.set('');
      this.loadSiteClosures(siteId);

      this.infoMessage.set('Fermeture exceptionnelle du site ajoutée.');
      this.errorMessage.set('');
    });
  }

  removeClosedDate(closureId: number) {
    const siteId = this.selectedSiteId();

    if (!siteId) {
      this.errorMessage.set('Choisis un site.');
      this.infoMessage.set('');
      return;
    }

    this.availabilityApiService.deleteSiteClosure(siteId, closureId).subscribe(ok => {
      if (!ok) {
        this.errorMessage.set('Impossible de supprimer la fermeture du site.');
        this.infoMessage.set('');
        return;
      }

      this.loadSiteClosures(siteId);

      this.infoMessage.set('Fermeture exceptionnelle du site supprimée.');
      this.errorMessage.set('');
    });
  }

  addGlobalClosedDate() {
    const startDate = this.selectedGlobalClosedDate().trim();

    if (!startDate) {
      this.errorMessage.set('Choisis une date de fermeture globale.');
      this.infoMessage.set('');
      return;
    }

    this.availabilityApiService.createGlobalClosure({
      startDate,
      endDate: startDate,
      reason: this.globalClosureReason().trim(),
    }).subscribe(result => {
      if (!result) {
        this.errorMessage.set('Impossible d’ajouter la fermeture globale.');
        this.infoMessage.set('');
        return;
      }

      this.selectedGlobalClosedDate.set('');
      this.globalClosureReason.set('');
      this.loadGlobalClosures();

      this.infoMessage.set('Fermeture globale ajoutée.');
      this.errorMessage.set('');
    });
  }

  removeGlobalClosedDate(closureId: number) {
    this.availabilityApiService.deleteGlobalClosure(closureId).subscribe(ok => {
      if (!ok) {
        this.errorMessage.set('Impossible de supprimer la fermeture globale.');
        this.infoMessage.set('');
        return;
      }

      this.loadGlobalClosures();

      this.infoMessage.set('Fermeture globale supprimée.');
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

  formatDisplayDate(date: string): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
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
}

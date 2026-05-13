import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ClubService } from '../../core/services/club.service';
import { Club } from '../../models/club.model';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { CourtService } from '../../core/services/court.service';

@Component({
  selector: 'app-clubs',
  standalone: true,
  imports: [CommonModule, PageHeader, EmptyState],
  templateUrl: './clubs.html',
})
export class ClubsPage {
  private clubService = inject(ClubService);
  private router = inject(Router);
  private courtService = inject(CourtService);

  getCourtCount(clubId: number): number {
    return this.courtService.getCourtsByClubId(clubId).length;
  }

  clubs = computed<Club[]>(() => this.clubService.getClubs());

  navigateToClubCourts(clubId: number) {
    this.router.navigate(['/terrain', clubId]);
  }

  navigateToHome() {
    this.router.navigate(['/home']);
  }

  getClubTags(club: Club): string[] {
    const tags: string[] = [];

    tags.push(club.type === 'indoor' ? 'Indoor' : 'Outdoor');

    if (club.location === 'Waterloo') {
      tags.push('Parking', 'Vestiaires', 'caféteria');
    }

    if (club.location === 'Uccle') {
      tags.push('Parking', 'Vestiaire', 'Bar', 'Saunna');
    }

    if (club.location === 'Forest') {
      tags.push('Parking', 'Tournois', 'Pro shop');
    }

    return tags.slice(0, 3);
  }
}

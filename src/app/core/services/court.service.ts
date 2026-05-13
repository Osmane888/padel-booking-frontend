import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CourtListModel } from '../../models/court.model';
import { ClubService } from './club.service';

type CourtApiDto = {
  id: number;
  name: string;
  type?: string;
  indoor?: boolean;
};

@Injectable({
  providedIn: 'root',
})
export class CourtService {
  private http = inject(HttpClient);
  private clubService = inject(ClubService);

  private readonly apiUrl = 'http://localhost:8080/api';
  private readonly courtsByClubId = signal<Record<number, CourtListModel[]>>({});
  private readonly loadingClubIds = new Set<number>();

  getCourtsByClubId(clubId: number): CourtListModel[] {
    this.ensureClubLoaded(clubId);
    return this.courtsByClubId()[clubId] ?? [];
  }

  getCourts(): CourtListModel[] {
    return Object.values(this.courtsByClubId()).flat();
  }

  getCourtById(clubId: number, courtId: number): CourtListModel | undefined {
    this.ensureClubLoaded(clubId);
    const courts = this.courtsByClubId()[clubId] ?? [];
    return courts.find(court => court.id === courtId);
  }

  private ensureClubLoaded(clubId: number): void {
    if (!clubId) return;

    const current = this.courtsByClubId();
    if (current[clubId]) return;
    if (this.loadingClubIds.has(clubId)) return;

    this.loadingClubIds.add(clubId);

    this.http.get<CourtApiDto[]>(`${this.apiUrl}/courts/site/${clubId}`).subscribe({
      next: (courts) => {
        const mapped: CourtListModel[] = courts.map(court => ({
          id: court.id,
          name: court.name,
          type: court.type
            ? (String(court.type).toLowerCase().includes('out') ? 'outdoor' : 'indoor')
            : (court.indoor ? 'indoor' : 'outdoor'),
          status: 'libre',
          availableTimes: true,
        }));

        this.courtsByClubId.update(state => ({
          ...state,
          [clubId]: mapped
        }));

        this.loadingClubIds.delete(clubId);
      },
      error: (error) => {
        console.error(`Erreur chargement terrains du club ${clubId}`, error);
        this.courtsByClubId.update(state => ({
          ...state,
          [clubId]: []
        }));
        this.loadingClubIds.delete(clubId);
      }
    });
  }
}

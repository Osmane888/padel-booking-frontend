import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Club } from '../../models/club.model';

type SiteApiDto = {
  id: number;
  code: string;
  name: string;
  city: string;
  address?: string;
};

@Injectable({
  providedIn: 'root'
})
export class ClubService {
  private http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:8080/api';
  private readonly clubs = signal<Club[]>([]);
  private loaded = false;

  constructor() {
    this.loadClubs();
  }

  private loadClubs(): void {
    if (this.loaded) return;
    this.loaded = true;

    this.http.get<SiteApiDto[]>(`${this.apiUrl}/sites`).subscribe({
      next: (sites) => {
        const mapped: Club[] = sites.map(site => ({
          id: site.id,
          code: site.code,
          name: site.name,
          location: site.city,
          type: 'indoor',
          price: 60,
          courts: 0,
        }));

        this.clubs.set(mapped);
      },
      error: (error) => {
        console.error('Erreur chargement clubs', error);
        this.clubs.set([]);
      }
    });
  }

  getClubs(): Club[] {
    return this.clubs();
  }

  getClubById(id: number): Club | undefined {
    return this.clubs().find(club => club.id === id);
  }

  getClubCodeById(id: number): string | undefined {
    return this.getClubById(id)?.code;
  }
}

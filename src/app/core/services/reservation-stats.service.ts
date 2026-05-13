import { Injectable } from '@angular/core';
import { ReservationModel } from '../../models/reservation.model';

@Injectable({ providedIn: 'root' })
export class ReservationStatsService {

  getGlobalStats(reservations: ReservationModel[]) {
    const all = reservations.filter(r => r.status === 'CONFIRMED');

    const totalRevenue = all.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const totalMatches = all.length;
    const totalPlayers = all.reduce((sum, r) => sum + (r.players?.length || 0), 0);
    const totalCapacity = totalMatches * 4;
    const occupancyRate = totalCapacity ? Math.round((totalPlayers / totalCapacity) * 100) : 0;

    const privateMatches = all.filter(r => r.visibility === 'PRIVATE').length;
    const publicMatches = all.filter(r => r.visibility === 'PUBLIC').length;

    const siteMap = new Map<string, { site: string; revenue: number; matches: number; players: number }>();

    for (const r of all) {
      const site = (r.siteName || r.clubName || 'Sans site').trim();
      const current = siteMap.get(site) || { site, revenue: 0, matches: 0, players: 0 };
      current.revenue += Number(r.total) || 0;
      current.matches += 1;
      current.players += r.players?.length || 0;
      siteMap.set(site, current);
    }

    const bySite = Array.from(siteMap.values()).sort((a, b) => b.revenue - a.revenue);

    return {
      totalRevenue,
      totalMatches,
      totalPlayers,
      occupancyRate,
      privateMatches,
      publicMatches,
      bySite,
    };
  }

  getGlobalStatsDetailed(reservations: ReservationModel[]) {
    const all = reservations.filter(r => r.status === 'CONFIRMED');

    const totalRevenue = all.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const totalMatches = all.length;
    const totalPlayers = all.reduce((sum, r) => sum + (r.players?.length || 0), 0);
    const totalCapacity = totalMatches * 4;
    const occupancyRate = totalCapacity ? Math.round((totalPlayers / totalCapacity) * 100) : 0;

    const privateMatches = all.filter(r => r.visibility === 'PRIVATE').length;
    const publicMatches = all.filter(r => r.visibility === 'PUBLIC').length;

    const siteMap = new Map<string, {
      site: string;
      revenue: number;
      matches: number;
      players: number;
      occupancyRate: number;
    }>();

    for (const r of all) {
      const site = (r.siteName || r.clubName || 'Sans site').trim();
      const current = siteMap.get(site) || {
        site,
        revenue: 0,
        matches: 0,
        players: 0,
        occupancyRate: 0,
      };

      current.revenue += Number(r.total) || 0;
      current.matches += 1;
      current.players += r.players?.length || 0;

      siteMap.set(site, current);
    }

    const bySite = Array.from(siteMap.values())
      .map(x => ({
        ...x,
        occupancyRate: x.matches ? Math.round((x.players / (x.matches * 4)) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const recentReservations = [...all]
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 12);

    return {
      totalRevenue,
      totalMatches,
      totalPlayers,
      occupancyRate,
      privateMatches,
      publicMatches,
      bySite,
      recentReservations,
    };
  }

  getSiteStats(reservations: ReservationModel[], siteName: string) {
    const target = (siteName || '').trim().toLowerCase();

    const all = reservations.filter(r =>
      r.status === 'CONFIRMED' &&
      (r.siteName || r.clubName || '').trim().toLowerCase() === target
    );

    const totalRevenue = all.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const totalMatches = all.length;
    const totalPlayers = all.reduce((sum, r) => sum + (r.players?.length || 0), 0);
    const totalCapacity = totalMatches * 4;
    const occupancyRate = totalCapacity ? Math.round((totalPlayers / totalCapacity) * 100) : 0;

    const privateMatches = all.filter(r => r.visibility === 'PRIVATE').length;
    const publicMatches = all.filter(r => r.visibility === 'PUBLIC').length;

    const courtMap = new Map<string, number>();
    for (const r of all) {
      const court = (r.courtName || 'Terrain inconnu').trim();
      courtMap.set(court, (courtMap.get(court) || 0) + 1);
    }

    const byCourt = Array.from(courtMap.entries())
      .map(([court, matches]) => ({ court, matches }))
      .sort((a, b) => b.matches - a.matches);

    return {
      siteName,
      totalRevenue,
      totalMatches,
      totalPlayers,
      occupancyRate,
      privateMatches,
      publicMatches,
      byCourt,
    };
  }
}

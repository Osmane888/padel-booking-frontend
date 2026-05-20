import { inject, Injectable } from '@angular/core';
import { ReservationRulesService } from './reservation-rules.service';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private reservationRulesService = inject(ReservationRulesService);

  canUserReserveClub(params: {
    matricule: string;
    userSiteName?: string;
    clubName: string;
    reservationDate: string;
  }): { allowed: boolean; message: string } {
    return this.reservationRulesService.canUserReserveClub(params);
  }
}

import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ReservationRulesService } from './reservation-rules.service';
import { UserService } from './user-service';

describe('ReservationRulesService', () => {
  let service: ReservationRulesService;
  let userServiceMock: { isBookingBlocked: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    userServiceMock = {
      isBookingBlocked: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        ReservationRulesService,
        { provide: UserService, useValue: userServiceMock }
      ]
    });

    service = TestBed.inject(ReservationRulesService);
  });

  it('should allow a GLOBAL member to reserve within 21 days', () => {
    userServiceMock.isBookingBlocked.mockReturnValue(false);

    const future = new Date();
    future.setDate(future.getDate() + 10);
    const reservationDate = future.toISOString().slice(0, 10);

    const result = service.canUserReserveClub({
      matricule: 'G12345',
      userSiteName: 'Club A',
      clubName: 'Club B',
      reservationDate
    });

    expect(result.allowed).toBe(true);
    expect(result.message).toBe('');
  });

  it('should refuse a SITE member booking on another site', () => {
    userServiceMock.isBookingBlocked.mockReturnValue(false);

    const future = new Date();
    future.setDate(future.getDate() + 3);
    const reservationDate = future.toISOString().slice(0, 10);

    const result = service.canUserReserveClub({
      matricule: 'S12345',
      userSiteName: 'Club A',
      clubName: 'Club B',
      reservationDate
    });

    expect(result.allowed).toBe(false);
    expect(result.message).toContain('propre site');
  });

  it('should detect same-day reservation', () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(service.isSameDayReservation(today)).toBe(true);
  });

  it('should refuse blocked user', () => {
    userServiceMock.isBookingBlocked.mockReturnValue(true);

    const future = new Date();
    future.setDate(future.getDate() + 2);
    const reservationDate = future.toISOString().slice(0, 10);

    const result = service.canUserReserveClub({
      matricule: 'G12345',
      userSiteName: 'Club A',
      clubName: 'Club A',
      reservationDate
    });

    expect(result.allowed).toBe(false);
    expect(result.message).toContain('7 jours');
  });
});

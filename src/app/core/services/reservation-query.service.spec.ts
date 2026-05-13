import { ReservationQueryService } from './reservation-query.service';
import { ReservationModel } from '../../models/reservation.model';

describe('ReservationQueryService', () => {
  let service: ReservationQueryService;

  const reservations: ReservationModel[] = [
    {
      id: '1',
      createdAt: new Date().toISOString(),
      organizerMatricule: 'G100',
      clubName: 'Club A',
      courtName: 'Terrain 1',
      time: '18:00',
      date: '2026-05-20',
      siteName: 'Club A',
      total: 60,
      visibility: 'PRIVATE',
      players: [
        { matricule: 'G100', paid: true, joinedAt: new Date().toISOString() },
        { matricule: 'S200', paid: false, joinedAt: new Date().toISOString() }
      ],
      invitedEmails: ['test@example.com'],
      acceptedEmails: [],
      status: 'CONFIRMED',
      organizerDebtApplied: false,
      organizerDebtAmount: 0
    },
    {
      id: '2',
      createdAt: new Date().toISOString(),
      organizerMatricule: 'G300',
      clubName: 'Club B',
      courtName: 'Terrain 2',
      time: '19:00',
      date: '2026-05-21',
      siteName: 'Club B',
      total: 60,
      visibility: 'PUBLIC',
      players: [
        { matricule: 'G300', paid: true, joinedAt: new Date().toISOString() }
      ],
      invitedEmails: [],
      acceptedEmails: [],
      status: 'CONFIRMED',
      organizerDebtApplied: true,
      organizerDebtAmount: 15
    }
  ];

  beforeEach(() => {
    service = new ReservationQueryService();
  });

  it('should return reservations for a user', () => {
    const result = service.listByUser(reservations, 'S200');
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('1');
  });

  it('should return invitations for user email', () => {
    const result = service.listInvitationsByEmail(reservations, 'test@example.com');
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('1');
  });

  it('should detect slot as unavailable when already reserved', () => {
    const result = service.isSlotAvailable(
      reservations,
      'Club A',
      'Terrain 1',
      '2026-05-20',
      '18:00'
    );

    expect(result).toBe(false);
  });

  it('should compute organizer outstanding debt', () => {
    const result = service.getOrganizerOutstandingDebt(reservations, 'G300');
    expect(result).toBe(15);
  });

  it('should return reservations by site and date', () => {
    const result = service.listBySiteAndDate(reservations, 'Club A', '2026-05-20');
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('1');
  });
});

export type ReservationVisibility = 'PUBLIC' | 'PRIVATE';
export type ReservationStatus = 'CONFIRMED' | 'CANCELED';

/**
 * Alias de compatibilité avec l’ancien code.
 */
export type MatchVisibility = ReservationVisibility;

export interface ReservationPlayer {
  matricule?: string;
  email?: string;
  paid?: boolean;
  invited?: boolean;
  joinedAt?: string;
}

/**
 * Alias de compatibilité avec l’ancien code.
 */
export type MatchPlayer = ReservationPlayer;

export interface ReservationModel {
  id: string;
  createdAt: string;

  organizerMatricule: string;

  clubName: string;
  courtName: string;
  date: string;
  time: string;
  siteName?: string;

  total: number;

  visibility: ReservationVisibility;
  status: ReservationStatus;

  players?: ReservationPlayer[];

  invitedMatricules?: string[];
  invitedEmails?: string[];
  acceptedEmails?: string[];

  organizerDebtApplied?: boolean;
  organizerDebtAmount?: number;


  matchId?: string | null;


  backendMatchId?: number | null;
}

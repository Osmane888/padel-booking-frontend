import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface MemberDebtResponseDTO {
  id: number;
  memberId: number | null;
  memberMatricule: string | null;
  matchId: number | null;
  debtType: string | null;
  status: string | null;
  amountRemaining: number;
  createdAt: string | null;
  settledAt: string | null;
}

export interface PayDebtRequestDTO {
  memberMatricule: string;
}

@Injectable({
  providedIn: 'root',
})
export class DebtApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/debts';

  getDebtsByMember(matricule: string): Observable<MemberDebtResponseDTO[]> {
    const value = String(matricule || '').trim();
    if (!value) {
      return of([]);
    }

    return this.http.get<MemberDebtResponseDTO[]>(`${this.apiUrl}/member/${value}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement dettes ${value}`, error);
        return of([]);
      })
    );
  }

  payDebt(debtId: number, memberMatricule: string): Observable<MemberDebtResponseDTO | null> {
    const value = String(memberMatricule || '').trim();
    if (!debtId || !value) {
      return of(null);
    }

    const payload: PayDebtRequestDTO = {
      memberMatricule: value,
    };

    return this.http.post<MemberDebtResponseDTO>(`${this.apiUrl}/${debtId}/pay`, payload).pipe(
      catchError(error => {
        console.error(`Erreur paiement dette ${debtId}`, error);
        return of(null);
      })
    );
  }
}

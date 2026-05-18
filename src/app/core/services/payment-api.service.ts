import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface PaymentApiResponse {
  id: number;
  matchId: number;
  memberId: number;
  matchParticipantId: number;
  paymentType: string;
  paymentStatus: string;
  amount: number;
  paidAt: string | null;
  externalReference: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class PaymentApiService {
  private http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:8080/api/payments';

  createParticipationPayment(
    matchParticipantId: number,
    amount: number,
    externalReference: string
  ): Observable<PaymentApiResponse | null> {
    return this.http.post<PaymentApiResponse>(`${this.apiUrl}/participation`, {
      matchParticipantId,
      amount,
      externalReference,
    }).pipe(
      catchError(error => {
        console.error('Erreur création paiement participation', error);
        return of(null);
      })
    );
  }

  markPaymentAsPaid(
    paymentId: number,
    externalReference: string
  ): Observable<PaymentApiResponse | null> {
    return this.http.patch<PaymentApiResponse>(
      `${this.apiUrl}/${paymentId}/pay?externalReference=${encodeURIComponent(externalReference)}`,
      null
    ).pipe(
      catchError(error => {
        console.error(`Erreur validation paiement ${paymentId}`, error);
        return of(null);
      })
    );
  }
}

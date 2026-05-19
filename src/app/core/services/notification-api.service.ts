import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';

export interface NotificationResponseDTO {
  id: number;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  matchId: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationApiService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/notifications';

  getNotifications(matricule: string): Observable<NotificationResponseDTO[]> {
    const value = String(matricule || '').trim();
    if (!value) {
      return of([]);
    }

    return this.http.get<NotificationResponseDTO[]>(`${this.apiUrl}/member/${value}`).pipe(
      catchError(error => {
        console.error(`Erreur chargement notifications ${value}`, error);
        return of([]);
      })
    );
  }

  markAsRead(notificationId: number, matricule: string): Observable<NotificationResponseDTO | null> {
    const value = String(matricule || '').trim();
    if (!notificationId || !value) {
      return of(null);
    }

    return this.http.post<NotificationResponseDTO>(
      `${this.apiUrl}/${notificationId}/read`,
      null,
      { params: { matricule: value } }
    ).pipe(
      catchError(error => {
        console.error(`Erreur lecture notification ${notificationId}`, error);
        return of(null);
      })
    );
  }
}

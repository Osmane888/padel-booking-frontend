import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface AppToast {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  toast = signal<AppToast | null>(null);

  showToast(type: ToastType, title: string, message: string): void {
    const toast: AppToast = {
      id: this.generateId(),
      type,
      title,
      message,
      createdAt: new Date().toISOString(),
    };

    this.toast.set(toast);

    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = setTimeout(() => {
      this.toast.set(null);
      this.toastTimeout = null;
    }, 4000);
  }

  showSuccess(title: string, message: string): void {
    this.showToast('success', title, message);
  }

  showError(title: string, message: string): void {
    this.showToast('error', title, message);
  }

  showInfo(title: string, message: string): void {
    this.showToast('info', title, message);
  }

  showWarning(title: string, message: string): void {
    this.showToast('warning', title, message);
  }

  clearToast(): void {
    this.toast.set(null);

    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  }
}

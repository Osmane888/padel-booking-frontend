import { CommonModule } from '@angular/common';
import { Component, signal, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';
import { Menu } from './layout/menu/menu';
import { UserService } from './core/services/user-service';
import { NotificationService } from './core/services/notification-service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, Footer, Header, Menu],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  protected readonly title = signal('padel-booking');

  private userService = inject(UserService);
  private notificationService = inject(NotificationService);
  toast = this.notificationService.toast;

  closeToast() {
    this.notificationService.clearToast();
  }

  constructor() {
    this.userService.seedAdmins();
  }
}

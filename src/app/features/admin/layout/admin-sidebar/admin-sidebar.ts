import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface AdminNavItem {
  label: string;
  icon: string;
  route?: string;
}

interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

/** Navigation stays deliberately honest: unavailable feature destinations are disabled. */
@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css',
})
export class AdminSidebar {
  readonly collapsed = input(false);
  readonly mobileOpen = input(false);
  readonly mobileClosed = input(false);
  readonly navigate = output<void>();
  readonly requestClose = output<void>();
  readonly logoutRequest = output<void>();

  readonly groups: AdminNavGroup[] = [
    { label: 'Overview', items: [{ label: 'Dashboard', route: '/admin/dashboard', icon: 'M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z' }] },
    { label: 'Commerce', items: [
      { label: 'Products', route: '/admin/products', icon: 'M4 7h16v14H4z M8 7V5a4 4 0 0 1 8 0v2' },
      { label: 'Sagas', icon: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5' },
      { label: 'Orders', icon: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h4' },
    ] },
    { label: 'Management', items: [
      { label: 'Customers', icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M17 11h6' },
      { label: 'Coupons', icon: 'M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M9 7v2 M9 15v4' },
    ] },
    { label: 'Preferences', items: [{ label: 'Settings', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-2.6v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6.4v-2.6h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.1H15v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1V14h-.1a1.7 1.7 0 0 0-1.5 1z' }] },
  ];
}

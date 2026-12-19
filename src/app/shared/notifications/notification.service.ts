import { Injectable, signal } from '@angular/core';

export type NotificationType = 'success' | 'error' | 'warning' | 'information';

export interface NotificationMessage {
  id: number;
  type: NotificationType;
  message: string;
  leaving: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly messages = signal<NotificationMessage[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 1;
  readonly notifications = this.messages.asReadonly();

  show(type: NotificationType, message: string, duration = 4800): number {
    const existing = this.messages().find((item) => item.type === type && item.message === message && !item.leaving);
    if (existing) return existing.id;
    const id = this.nextId++;
    this.messages.update((items) => [...items, { id, type, message, leaving: false }]);
    this.timers.set(id, setTimeout(() => this.dismiss(id), duration));
    return id;
  }

  dismiss(id: number): void {
    if (!this.messages().some((item) => item.id === id && !item.leaving)) return;
    const timer = this.timers.get(id);
    if (timer) clearTimeout(timer);
    this.timers.delete(id);
    this.messages.update((items) => items.map((item) => item.id === id ? { ...item, leaving: true } : item));
    setTimeout(() => this.messages.update((items) => items.filter((item) => item.id !== id)), 220);
  }
}


import { Component, input, output } from '@angular/core';

export type ConfirmModalVariant = 'danger' | 'default';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  templateUrl: './confirm-modal.html',
  styleUrl: './confirm-modal.css',
})
export class ConfirmModal {
  readonly open = input(false);
  readonly title = input('Are you sure?');
  readonly message = input('');
  readonly confirmText = input('CONFIRM');
  readonly cancelText = input('CANCEL');
  readonly variant = input<ConfirmModalVariant>('danger');
  readonly details = input<string | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancelled.emit();
    }
  }
}

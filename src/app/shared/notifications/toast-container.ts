import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  QueryList,
  ViewChildren,
  inject,
} from '@angular/core';

import { gsap } from 'gsap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { NotificationService } from './notification.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  templateUrl: './toast-container.html',
  styleUrl: './toast-container.css',
})
export class ToastContainer implements AfterViewInit {
  readonly notificationService = inject(NotificationService);

  private readonly destroyRef = inject(DestroyRef);

  @ViewChildren('toastElement')
  toastElements!: QueryList<ElementRef<HTMLElement>>;

  ngAfterViewInit(): void {
    this.animateToasts();

    this.toastElements.changes
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.animateToasts();
      });
  }

  private animateToasts(): void {
    const elements = this.toastElements
      .toArray()
      .map((item) => item.nativeElement);

    if (!elements.length) return;

    gsap.killTweensOf(elements);

    gsap.fromTo(
      elements,
      {
        autoAlpha: 0,
        y: -12,
        scale: 0.97,
      },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.4,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform',
      },
    );
  }
}
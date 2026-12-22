import { Component, input } from '@angular/core';

/** Shared admin surface wrapper keeps hierarchy consistent without dashboard mock data. */
@Component({
  selector: 'app-admin-card',
  standalone: true,
  template: `
    <section class="admin-card h-full rounded-xl border border-admin-border bg-admin-surface p-5 transition-colors duration-150 hover:border-admin-accent/40" [attr.aria-labelledby]="titleId()">
      @if (eyebrow()) { <p class="m-0 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-admin-accent">{{ eyebrow() }}</p> }
      <div class="flex items-start justify-between gap-3">
        <h2 class="m-0 font-admin-heading text-sm font-semibold text-admin-text" [id]="titleId()">{{ title() }}</h2>
        @if (status()) { <span class="rounded-full border border-admin-border px-2 py-1 text-[9px] uppercase tracking-wide text-admin-muted">{{ status() }}</span> }
      </div>
      <div class="mt-4"><ng-content /></div>
    </section>
  `,
})
export class AdminCard {
  readonly title = input.required<string>();
  readonly eyebrow = input('');
  readonly status = input('');
  readonly titleId = input('');
}

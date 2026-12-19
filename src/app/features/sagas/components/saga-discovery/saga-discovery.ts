
import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SagasActions } from '../../state/sagas.actions';
import {
  selectAllSagas,
  selectSagasHasError,
  selectSagasLoading,
} from '../../state/sagas.selectors';

@Component({
  imports: [RouterLink],
  selector: 'app-saga-discovery',
  styleUrl: './saga-discovery.css',
  templateUrl: './saga-discovery.html',
})
export class SagaDiscovery implements OnInit, AfterViewInit, OnDestroy {
  private readonly store = inject(Store);

  @ViewChild('sagaSection', { static: true })
  private sagaSection!: ElementRef<HTMLElement>;

  @ViewChild('sagaHeading', { static: true })
  private sagaHeading!: ElementRef<HTMLElement>;

  readonly sagas = toSignal(this.store.select(selectAllSagas), {
    initialValue: [],
  });

  readonly showAll = input(false);

  // Pagination
  readonly pageSize = 8;
  readonly currentPage = signal(1);

  readonly totalPages = computed(() =>
    Math.ceil(this.sagas().length / this.pageSize),
  );

  readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, index) => index + 1),
  );

  readonly visibleSagas = computed(() => {
    const allSagas = this.sagas();

    if (!this.showAll()) {
      return allSagas.slice(0, 5);
    }

    const startIndex = (this.currentPage() - 1) * this.pageSize;

    return allSagas.slice(startIndex, startIndex + this.pageSize);
  });

  readonly loading = toSignal(this.store.select(selectSagasLoading), {
    initialValue: true,
  });

  readonly error = toSignal(this.store.select(selectSagasHasError), {
    initialValue: false,
  });

  // Reset to page 1 when the saga collection changes
  private readonly paginationEffect = effect(() => {
    this.sagas();
    this.currentPage.set(1);
  });

  private animationContext?: gsap.Context;
  private motionQuery?: gsap.MatchMedia;
  private viewInitialized = false;
  private animationsInitialized = false;
  private destroyed = false;
  private animationFrame: number | null = null;
  private refreshFrame: number | null = null;

  private readonly animationReadinessEffect = effect(() => {
    if (!this.loading()) this.scheduleAnimationInitialization();
  });

  ngOnInit(): void {
    this.loadSagas();
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.scheduleAnimationInitialization();
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
    }

    if (this.refreshFrame !== null) {
      cancelAnimationFrame(this.refreshFrame);
    }

    this.clearAnimations();
  }

  // Pagination methods
  goToPage(page: number): void {
    if (
      page < 1 ||
      page > this.totalPages() ||
      page === this.currentPage()
    ) {
      return;
    }

    this.currentPage.set(page);
    this.refreshGalleryLayout();
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  refreshGalleryLayout(): void {
    if (this.refreshFrame !== null) {
      cancelAnimationFrame(this.refreshFrame);
    }

    this.refreshFrame = requestAnimationFrame(() => {
      this.refreshFrame = null;

      if (!this.destroyed) {
        ScrollTrigger.refresh();
      }
    });
  }

  loadSagas(): void {
    this.clearAnimations();
    this.animationsInitialized = false;
    this.store.dispatch(SagasActions.loadSagas());
  }

  private scheduleAnimationInitialization(): void {
    if (
      !this.viewInitialized ||
      this.loading() ||
      this.animationsInitialized ||
      this.animationFrame !== null
    ) {
      return;
    }

    this.animationFrame = requestAnimationFrame(() => {
      this.animationFrame = null;
      this.initializeAnimations();
    });
  }

  private initializeAnimations(): void {
    if (
      this.destroyed ||
      !this.viewInitialized ||
      this.loading() ||
      this.animationsInitialized
    ) {
      return;
    }

    const section = this.sagaSection.nativeElement;
    const heading = this.sagaHeading.nativeElement;
    const cards = Array.from(
      section.querySelectorAll<HTMLElement>('.saga-card'),
    );

    gsap.registerPlugin(ScrollTrigger);

    this.animationContext = gsap.context(() => {
      this.motionQuery = gsap.matchMedia();

      this.motionQuery.add(
        '(prefers-reduced-motion: no-preference)',
        () => {
          gsap.from(heading, {
            opacity: 0,
            y: 12,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 82%',
              once: true,
            },
          });

          this.motionQuery?.add('(min-width: 769px)', () => {
            if (this.showAll()) {
              cards.forEach((card, index) => {
                gsap.from(card, {
                  autoAlpha: 0,
                  y: 10,
                  delay: (index % 4) * 0.045,
                  duration: 0.42,
                  ease: 'power2.out',
                  scrollTrigger: {
                    trigger: card,
                    start: 'top 92%',
                    once: true,
                  },
                });
              });

              return;
            }

            const viewport =
              section.querySelector<HTMLElement>('.saga-viewport');

            const track =
              section.querySelector<HTMLElement>('.saga-track');

            if (!viewport || !track) return;

            const travelDistance = (): number =>
              Math.max(0, track.scrollWidth - viewport.clientWidth);

            if (travelDistance() === 0) return;

            gsap.to(track, {
              x: () => -travelDistance(),
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                pin: section,
                pinSpacing: true,
                start: 'top top',
                end: () => `+=${travelDistance()}`,
                scrub: 0.9,
                invalidateOnRefresh: true,
                anticipatePin: 1,
              },
            });
          });

          this.motionQuery?.add('(max-width: 768px)', () => {
            cards.forEach((card, index) => {
              gsap.from(card, {
                autoAlpha: 0,
                y: 10,
                delay: (index % 2) * 0.04,
                duration: 0.42,
                ease: 'power2.out',
                scrollTrigger: {
                  trigger: card,
                  start: 'top 94%',
                  once: true,
                },
              });
            });
          });
        },
      );
    }, section);

    this.animationsInitialized = true;
    ScrollTrigger.refresh(true);
  }

  private clearAnimations(): void {
    this.motionQuery?.revert();
    this.animationContext?.revert();

    this.motionQuery = undefined;
    this.animationContext = undefined;
  }
}

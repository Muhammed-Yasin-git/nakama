import { AfterViewInit, Component, ElementRef, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { gsap } from 'gsap';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './not-found-page.html',
  styleUrl: './not-found-page.scss',
})
export class NotFoundPage implements AfterViewInit, OnDestroy {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  private animationContext?: gsap.Context;
  private mediaQuery?: gsap.MatchMedia;

  ngAfterViewInit(): void {
    const element = this.elementRef.nativeElement;

    this.animationContext = gsap.context(() => {
      this.mediaQuery = gsap.matchMedia();

      this.mediaQuery.add('(prefers-reduced-motion: no-preference)', () => {
        const timeline = gsap.timeline({
          defaults: {
            ease: 'power3.out',
          },
        });

        timeline
          .from('.not-found__brand', {
            y: -15,
            autoAlpha: 0,
            duration: 0.7,
          })
          .from(
            '.not-found__content > *',
            {
              y: 28,
              autoAlpha: 0,
              duration: 0.8,
              stagger: 0.12,
            },
            '-=0.35',
          )
          .from(
            '.not-found__artwork',
            {
              scale: 1.04,
              autoAlpha: 0,
              duration: 1.2,
            },
            0,
          );
      });
    }, element);
  }

  ngOnDestroy(): void {
    this.mediaQuery?.revert();
    this.animationContext?.revert();
  }
}

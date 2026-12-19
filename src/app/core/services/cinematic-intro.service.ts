import { Injectable } from '@angular/core';
import { ReplaySubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CinematicIntroService {
  private readonly completedSubject = new ReplaySubject<void>(1);
  readonly completed$ = this.completedSubject.asObservable();

  private hasStarted = false;
  private hasCompleted = false;

  startInitialIntro(): boolean {
    if (this.hasStarted || this.hasCompleted) return false;
    this.hasStarted = true;
    return true;
  }

  complete(): void {
    if (this.hasCompleted) return;

    this.hasStarted = true;
    this.hasCompleted = true;
    this.completedSubject.next();
    this.completedSubject.complete();
  }
}

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { Navbar } from './navbar';
import { authFeature } from '../../../features/auth/state/auth.reducer';
import { cartFeature } from '../../../features/cart/state/cart.reducer';
import { wishlistFeature } from '../../../features/wishlist/state/wishlist.reducer';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([]), provideStore(), provideState(authFeature), provideState(cartFeature), provideState(wishlistFeature)],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

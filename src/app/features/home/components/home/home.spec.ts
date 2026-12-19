import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideMockStore } from '@ngrx/store/testing';
import { selectAllProducts, selectProductsHasError, selectProductsLoading } from '../../../products/state/products.selectors';
import { selectAllSagas, selectSagasHasError, selectSagasLoading, selectSagasResolved } from '../../../sagas/state/sagas.selectors';
import { selectAllCartItems } from '../../../cart/state/cart.selectors';
import { selectAllWishlistProductIds } from '../../../wishlist/state/wishlist.selectors';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMockStore({ selectors: [
          { selector: selectAllProducts, value: [] },
          { selector: selectProductsHasError, value: false },
          { selector: selectProductsLoading, value: false },
          { selector: selectAllSagas, value: [] },
          { selector: selectSagasHasError, value: false },
          { selector: selectSagasLoading, value: false },
          { selector: selectSagasResolved, value: true },
          { selector: selectAllCartItems, value: [] },
          { selector: selectAllWishlistProductIds, value: [] },
        ] }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

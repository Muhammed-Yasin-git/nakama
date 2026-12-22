import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideMockStore } from '@ngrx/store/testing';
import { selectListedProducts, selectProductsHasError, selectProductsLoading } from '../../../products/state/products.selectors';
import { selectAllSagas, selectSagasResolved } from '../../../sagas/state/sagas.selectors';
import { selectAllCartItems } from '../../../cart/state/cart.selectors';
import { selectAllWishlistProductIds } from '../../../wishlist/state/wishlist.selectors';
import { NewArrivals } from './new-arrivals';

describe('NewArrivals', () => {
  let component: NewArrivals;
  let fixture: ComponentFixture<NewArrivals>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewArrivals],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMockStore({ selectors: [
          { selector: selectListedProducts, value: [] },
          { selector: selectProductsHasError, value: false },
          { selector: selectProductsLoading, value: false },
          { selector: selectAllSagas, value: [] },
          { selector: selectSagasResolved, value: true },
          { selector: selectAllCartItems, value: [] },
          { selector: selectAllWishlistProductIds, value: [] },
        ] }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NewArrivals);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

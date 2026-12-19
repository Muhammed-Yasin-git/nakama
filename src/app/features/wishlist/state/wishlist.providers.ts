import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { wishlistFeature } from './wishlist.reducer';
import { WishlistEffects } from './wishlist.effects';

export const wishlistStateProviders = [provideState(wishlistFeature), provideEffects(WishlistEffects)];

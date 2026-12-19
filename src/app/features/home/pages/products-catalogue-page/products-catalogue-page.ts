import { Component } from '@angular/core';
import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { NewArrivals } from '../../components/new-arrivals/new-arrivals';

@Component({
  selector: 'app-products-catalogue-page',
  standalone: true,
  imports: [Navbar, NewArrivals, Footer],
  template: '<app-navbar /><main><app-new-arrivals [catalogueMode]="true" /></main><app-footer />',
  styles: [':host{display:block;min-height:100vh;background:var(--color-background,#0b0b0c)}'],
})
export class ProductsCataloguePage {}

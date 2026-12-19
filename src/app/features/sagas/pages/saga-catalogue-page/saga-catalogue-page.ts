import { Component } from '@angular/core';
import { Footer } from '../../../../shared/components/footer/footer';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { SagaDiscovery } from '../../components/saga-discovery/saga-discovery';

@Component({
  selector: 'app-saga-catalogue-page',
  standalone: true,
  imports: [Navbar, SagaDiscovery, Footer],
  template: '<app-navbar /><main><app-saga-discovery [showAll]="true" /></main><app-footer />',
  styles: [':host{display:block;min-height:100vh;background:var(--color-background,#0b0b0c)}'],
})
export class SagaCataloguePage {}

import { Component } from '@angular/core';
import { Navbar } from '../../../../shared/components/navbar/navbar';
import { Hero } from '../hero/hero';
import { NewArrivals } from '../new-arrivals/new-arrivals';
import { SagaDiscovery } from '../../../sagas/components/saga-discovery/saga-discovery';
import { Footer } from '../../../../shared/components/footer/footer';

@Component({
  imports: [Navbar, Hero, SagaDiscovery, NewArrivals, Footer],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {}

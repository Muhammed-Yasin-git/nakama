import { Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  imports: [],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class Footer {
  readonly socialLinks = [
    { label: 'Instagram', href: null },
    { label: 'Facebook', href: null },
    { label: 'YouTube', href: null },
  ];
}

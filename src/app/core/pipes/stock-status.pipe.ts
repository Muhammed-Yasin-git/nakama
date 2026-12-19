import { Pipe, PipeTransform } from '@angular/core';

export type StockTone = 'healthy' | 'low' | 'empty';

export interface StockStatus {
  label: string;
  tone: StockTone;
}

@Pipe({ name: 'stockStatus', standalone: true })
export class StockStatusPipe implements PipeTransform {
  transform(stock: number): StockStatus {
    if (stock <= 0) return { label: 'OUT OF STOCK', tone: 'empty' };
    if (stock <= 10) return { label: `ONLY ${stock} LEFT`, tone: 'low' };
    return { label: 'IN STOCK', tone: 'healthy' };
  }
}

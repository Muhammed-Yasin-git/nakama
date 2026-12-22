import { Pipe, PipeTransform } from '@angular/core';
import { classifyStock } from '../utils/stock-classification';

export type StockTone = 'healthy' | 'low' | 'empty';

export interface StockStatus {
  label: string;
  tone: StockTone;
}

@Pipe({ name: 'stockStatus', standalone: true })
export class StockStatusPipe implements PipeTransform {
  transform(stock: number): StockStatus {
    const classification = classifyStock(stock);
    if (classification === 'out-of-stock') return { label: 'OUT OF STOCK', tone: 'empty' };
    if (classification === 'low-stock') return { label: `ONLY ${stock} LEFT`, tone: 'low' };
    return { label: 'IN STOCK', tone: 'healthy' };
  }
}

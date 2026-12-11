import { Pipe, PipeTransform } from '@angular/core';
import { formatUsd } from '../../core/utils/money';

@Pipe({
  name: 'money',
  standalone: true,
})
export class MoneyPipe implements PipeTransform {
  transform(cents: number | null | undefined): string {
    return formatUsd(cents ?? 0);
  }
}
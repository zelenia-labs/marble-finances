import { Pipe, PipeTransform } from '@angular/core';
import { formatSignedPercentage } from '../utils/financial-format.util';

/**
 * Formats a numeric percentage with an explicit '+' or '-' sign and fixed decimal precision (default: 2).
 * Returns '—' for null, undefined, or non-finite inputs.
 */
@Pipe({
  name: 'signedPercent',
  pure: true,
})
export class SignedPercentPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 2): string {
    return formatSignedPercentage(value, decimals);
  }
}

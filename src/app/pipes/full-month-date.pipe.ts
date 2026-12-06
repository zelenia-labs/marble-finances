import { Pipe, PipeTransform } from '@angular/core';
import { formatFullMonthDate } from '../utils/date-format.util';

@Pipe({
  name: 'fullMonthDate',
  pure: true,
})
export class FullMonthDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatFullMonthDate(value);
  }
}

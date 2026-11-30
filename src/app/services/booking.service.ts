import { Service } from '@angular/core';
import { environment } from '../../environments/environment';
import { Booking } from '../models/booking';
import { CrudService } from './crud-service';

@Service()
export class BookingService extends CrudService<Booking> {
  protected readonly url = `${environment.HOST}/v1/bookings`;
}

import { Service } from '@angular/core';
import { environment } from '../../environments/environment';
import { Tour } from '../models/tour';
import { CrudService } from './crud-service';

/** Los tours son públicos en el backend (GET /v1/tours no requiere token). */
@Service()
export class TourService extends CrudService<Tour> {
  protected readonly url = `${environment.HOST}/v1/tours`;
}

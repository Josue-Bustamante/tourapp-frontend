import { Place } from './place';

export interface Tour {
  idTour?: number;
  nameTour: string;
  description: string;
  basePrice: number;
  durationHours: number;
  places?: Place[];
}

import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Tour } from '../../models/tour';
import { Trip } from '../../models/trip';
import { AuthService } from '../../services/auth.service';
import { TourService } from '../../services/tour.service';
import { TripService } from '../../services/trip.service';
import { tourImage } from '../../tour-images';
import { TourCardComponent } from '../../shared/tour-card.component';
import { DuracionPipe, FechaPipe, HoraPipe, MoneyPipe } from '../../pipes';
import { apiErrorMessage } from '../../utils/api-error';
import { isUpcoming, tripDateTime } from '../../utils/dates';

const MAX_TRAVELERS = 10;

@Component({
  selector: 'app-tour-detail',
  imports: [
    RouterLink,
    MatIconModule,
    TourCardComponent,
    MoneyPipe,
    DuracionPipe,
    FechaPipe,
    HoraPipe,
  ],
  templateUrl: './tour-detail.component.html',
  styleUrl: './tour-detail.component.css',
})
export class TourDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tourService = inject(TourService);
  private readonly tripService = inject(TripService);
  private readonly auth = inject(AuthService);

  private readonly tourId = Number(this.route.snapshot.paramMap.get('id'));

  protected readonly loggedIn = this.auth.authenticated;

  protected readonly tour = signal<Tour | null>(null);
  protected readonly trips = signal<Trip[]>([]);
  protected readonly related = signal<Tour[]>([]);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal('');
  protected readonly tripsError = signal('');

  protected readonly selectedTripId = signal<number | null>(null);
  protected readonly travelers = signal(1);
  protected readonly maxTravelers = MAX_TRAVELERS;

  protected readonly image = computed(() => tourImage(this.tour()));
  protected readonly selectedTrip = computed(
    () => this.trips().find((trip) => trip.idTrip === this.selectedTripId()) ?? null,
  );
  protected readonly total = computed(() => Number(this.tour()?.basePrice ?? 0) * this.travelers());
  protected readonly included = [
    'Guía asignado durante toda la experiencia',
    'Transporte turístico con conductor profesional',
    'Visita a los lugares indicados en el itinerario',
  ];

  constructor() {
    if (!Number.isInteger(this.tourId) || this.tourId <= 0) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }

    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.notFound.set(false);

    this.tourService.findById(this.tourId).subscribe({
      next: (tour) => {
        this.tour.set(tour);
        this.loading.set(false);
        this.loadRelated(this.tourId);
        if (this.loggedIn()) this.loadTrips(this.tourId);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.notFound.set(true);
        } else {
          this.loadError.set(apiErrorMessage(error, 'No se pudo cargar el tour.'));
        }
        this.loading.set(false);
      },
    });
  }

  /** Los viajes requieren sesión en el backend, por eso solo se piden si hay usuario autenticado. */
  private loadTrips(idTour: number): void {
    this.tripsError.set('');

    this.tripService.findAll().subscribe({
      next: (trips) => {
        const upcoming = trips
          .filter((trip) => Number(trip.idTour) === idTour && isUpcoming(trip))
          .sort((a, b) => tripDateTime(a).localeCompare(tripDateTime(b)));

        this.trips.set(upcoming);
        this.selectedTripId.set(upcoming[0]?.idTrip ?? null);
      },
      error: (error: unknown) =>
        this.tripsError.set(apiErrorMessage(error, 'No se pudieron cargar las salidas.')),
    });
  }

  private loadRelated(idTour: number): void {
    this.tourService.findAll().subscribe({
      next: (tours) => this.related.set(tours.filter((tour) => tour.idTour !== idTour).slice(0, 3)),
      error: () => this.related.set([]),
    });
  }

  protected changeTravelers(delta: number): void {
    this.travelers.set(Math.min(MAX_TRAVELERS, Math.max(1, this.travelers() + delta)));
  }

  protected stopNumber(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  protected hasEntryFee(fee: number | string | null | undefined): boolean {
    return Number(fee ?? 0) > 0;
  }

  protected loginUrl(): string {
    return `/tours/${this.tourId}`;
  }

  protected reserve(): void {
    const tour = this.tour();
    const tripId = this.selectedTripId();
    if (!tour || !tripId) return;

    this.router.navigate(['/reservar', tour.idTour], {
      queryParams: { trip: tripId, travelers: this.travelers() },
    });
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { Tour } from '../../models/tour';
import { TourService } from '../../services/tour.service';
import { tourImage } from '../../tour-images';
import { TourCardComponent } from '../../shared/tour-card.component';
import { DuracionPipe, MoneyPipe } from '../../pipes';
import { apiErrorMessage } from '../../utils/api-error';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MatIconModule, TourCardComponent, MoneyPipe, DuracionPipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  private readonly tourService = inject(TourService);
  private readonly router = inject(Router);

  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly tours = signal<Tour[]>([]);
  protected readonly error = signal('');

  protected readonly heroTour = computed(() => this.tours()[0] ?? null);
  protected readonly featuredTours = computed(() => this.tours().slice(0, 3));

  /** Cifras reales calculadas con los tours publicados. */
  protected readonly stats = computed(() => {
    const tours = this.tours();
    const places = new Set<string>();
    for (const tour of tours) {
      for (const place of tour.places ?? []) places.add(place.namePlace.trim().toLowerCase());
    }

    const prices = tours.map((tour) => Number(tour.basePrice));
    const hours = tours.map((tour) => Number(tour.durationHours));

    return {
      tours: tours.length,
      places: places.size,
      minPrice: prices.length ? Math.min(...prices) : 0,
      avgHours: hours.length ? hours.reduce((sum, value) => sum + value, 0) / hours.length : 0,
    };
  });

  protected readonly quickSearches = ['Machu Picchu', 'Valle Sagrado', 'Amazonas', 'Titicaca'];

  protected readonly destinations = [
    {
      name: 'Cusco & Machu Picchu',
      tag: 'Historia viva',
      image: 'img/machu-picchu.jpg',
      query: 'Machu Picchu',
      featured: true,
    },
    {
      name: 'Amazonía',
      tag: 'Naturaleza',
      image: 'img/amazon.jpg',
      query: 'Amazonas',
    },
    {
      name: 'Costa y desierto',
      tag: 'Aire libre',
      image: 'img/coast.jpg',
      query: 'Paracas',
    },
    {
      name: 'Andes y lagos',
      tag: 'Altura',
      image: 'img/lake.jpg',
      query: 'Titicaca',
    },
  ];

  protected readonly benefits = [
    {
      icon: 'verified',
      title: 'Guías con credencial',
      text: 'Cada salida tiene un guía asignado que cuenta con su carné de MINCETUR.',
    },
    {
      icon: 'directions_bus',
      title: 'Transporte y conductor',
      text: 'Cada viaje se programa con su propio bus y conductor, definidos antes de la salida.',
    },
    {
      icon: 'event_available',
      title: 'Salidas con fecha y hora',
      text: 'Reservas sobre viajes programados, con precio por persona claro desde el inicio.',
    },
  ];

  protected readonly steps = [
    {
      number: '01',
      icon: 'travel_explore',
      title: 'Elige tu experiencia',
      text: 'Explora tours por duración, precio o lugar. Cada ruta está pensada para vivirse sin prisa.',
    },
    {
      number: '02',
      icon: 'event_available',
      title: 'Reserva tu salida',
      text: 'Elige una de las salidas programadas, registra al titular y confirma la reserva.',
    },
    {
      number: '03',
      icon: 'landscape',
      title: 'Vive el viaje',
      text: 'Nosotros nos encargamos del transporte, el guía y los detalles. Tú solo lleva curiosidad.',
    },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.tourService.findAll().subscribe({
      next: (tours) => {
        this.tours.set([...tours].sort((a, b) => Number(a.idTour) - Number(b.idTour)));
        this.loading.set(false);
      },
      error: (error) => {
        this.error.set(apiErrorMessage(error, 'No se pudieron cargar los tours.'));
        this.loading.set(false);
      },
    });
  }

  protected imageFor(tour: Tour): string {
    return tourImage(tour);
  }

  protected searchTours(): void {
    const q = this.search().trim();
    this.router.navigate(['/tours'], { queryParams: q ? { q } : {} });
  }

  protected searchFor(term: string): void {
    this.router.navigate(['/tours'], { queryParams: { q: term } });
  }
}

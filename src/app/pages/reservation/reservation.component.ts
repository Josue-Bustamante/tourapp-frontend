import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, finalize, forkJoin, of, switchMap, tap, throwError } from 'rxjs';
import { Client } from '../../models/client';
import { Tour } from '../../models/tour';
import { Trip } from '../../models/trip';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { ClientService } from '../../services/client.service';
import { TourService } from '../../services/tour.service';
import { TripService } from '../../services/trip.service';
import { tourImage } from '../../tour-images';
import { DuracionPipe, FechaPipe, HoraPipe, MoneyPipe } from '../../pipes';
import { apiErrorMessage } from '../../utils/api-error';
import { isUpcoming, nowLocalISO, tripDateTime } from '../../utils/dates';

const MAX_TRAVELERS = 10;
const MAX_CLIENT_OPTIONS = 50;

interface Confirmation {
  code: string;
  tourName: string;
  date: string;
  time: string;
  travelers: number;
  total: number;
  clientName: string;
}

type ClientMode = 'existing' | 'new';

@Component({
  selector: 'app-reservation',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    RouterLink,
    MoneyPipe,
    FechaPipe,
    HoraPipe,
    DuracionPipe,
  ],
  templateUrl: './reservation.component.html',
  styleUrl: './reservation.component.css',
})
export class ReservationComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly tourService = inject(TourService);
  private readonly tripService = inject(TripService);
  private readonly clientService = inject(ClientService);
  private readonly bookingService = inject(BookingService);
  private readonly snackBar = inject(MatSnackBar);

  private readonly tourId = Number(this.route.snapshot.paramMap.get('idTour'));
  private readonly tripParam = Number(this.route.snapshot.queryParamMap.get('trip'));
  private readonly travelersParam = Number(this.route.snapshot.queryParamMap.get('travelers'));

  protected readonly tour = signal<Tour | null>(null);
  protected readonly trips = signal<Trip[]>([]);
  protected readonly clients = signal<Client[]>([]);
  /** Usuario con sesión iniciada: la reserva se registra a su nombre. */
  protected readonly userId = signal<number | null>(null);
  protected readonly username = this.auth.username;

  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal('');
  protected readonly confirmation = signal<Confirmation | null>(null);
  protected readonly clientQuery = signal('');
  protected readonly maxTravelers = MAX_TRAVELERS;

  /** Se activa cuando en este intento se creó la ficha del cliente (para avisar si la reserva falla). */
  private clientCreatedInAttempt = false;

  protected readonly form = new FormGroup({
    idTrip: new FormControl<number | null>(null, Validators.required),
    travelers: new FormControl<number>(1, [
      Validators.required,
      Validators.min(1),
      Validators.max(MAX_TRAVELERS),
    ]),
    mode: new FormControl<ClientMode>('new', { nonNullable: true }),
    idClient: new FormControl<number | null>(null),
    firstName: new FormControl<string>(''),
    lastName: new FormControl<string>(''),
    dni: new FormControl<string>(''),
    email: new FormControl<string>(''),
    phoneNumberClient: new FormControl<string>(''),
    address: new FormControl<string>(''),
  });

  // Los controles de un formulario reactivo no son signals: se enlazan para que los
  // computed (resumen, total, cliente elegido) se actualicen cuando el usuario cambia algo.
  private readonly tripIdValue = toSignal(this.form.controls.idTrip.valueChanges, {
    initialValue: this.form.controls.idTrip.value,
  });
  private readonly travelersValue = toSignal(this.form.controls.travelers.valueChanges, {
    initialValue: this.form.controls.travelers.value,
  });
  private readonly clientIdValue = toSignal(this.form.controls.idClient.valueChanges, {
    initialValue: this.form.controls.idClient.value,
  });
  protected readonly mode = toSignal(this.form.controls.mode.valueChanges, {
    initialValue: this.form.controls.mode.value,
  });

  protected readonly image = computed(() => tourImage(this.tour()));
  protected readonly selectedTrip = computed(
    () => this.trips().find((trip) => trip.idTrip === this.tripIdValue()) ?? null,
  );
  protected readonly selectedClient = computed(
    () => this.clients().find((client) => client.idClient === this.clientIdValue()) ?? null,
  );
  protected readonly unitPrice = computed(() => Number(this.tour()?.basePrice ?? 0));
  protected readonly travelers = computed(() => Number(this.travelersValue() ?? 1));
  protected readonly total = computed(
    () => Math.round(this.unitPrice() * this.travelers() * 100) / 100,
  );
  protected readonly hasTrips = computed(() => this.trips().length > 0);
  protected readonly canSubmit = computed(
    () => this.hasTrips() && this.userId() !== null && !this.submitting(),
  );

  /** Clientes que coinciden con la búsqueda (máximo 50 para no saturar la lista). */
  protected readonly filteredClients = computed(() => {
    const query = this.clientQuery().trim().toLowerCase();
    const selected = this.selectedClient();

    const matches = query
      ? this.clients().filter((client) =>
          `${client.firstName} ${client.lastName} ${client.dni} ${client.email}`
            .toLowerCase()
            .includes(query),
        )
      : this.clients();

    const limited = matches.slice(0, MAX_CLIENT_OPTIONS);
    const selectedMissing = selected && !limited.some((c) => c.idClient === selected.idClient);
    return selectedMissing ? [selected, ...limited] : limited;
  });

  constructor() {
    this.modeChanged('new');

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

    this.tourService
      .findById(this.tourId)
      .pipe(
        switchMap((tour) =>
          forkJoin({
            tour: of(tour),
            trips: this.tripService.findAll(),
            clients: this.clientService.findAll(),
            userId: this.auth.currentUserId(),
          }),
        ),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ tour, trips, clients, userId }) => {
          const upcoming = trips
            .filter((trip) => Number(trip.idTour) === Number(tour.idTour) && isUpcoming(trip))
            .sort((a, b) => tripDateTime(a).localeCompare(tripDateTime(b)));

          this.tour.set(tour);
          this.trips.set(upcoming);
          this.clients.set(
            [...clients].sort((a, b) =>
              `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'es'),
            ),
          );
          this.userId.set(userId);

          const fromQuery = upcoming.find((trip) => trip.idTrip === this.tripParam);
          const selectedTrip = fromQuery ?? upcoming[0] ?? null;
          const mode: ClientMode = clients.length ? 'existing' : 'new';

          this.form.patchValue({
            idTrip: selectedTrip?.idTrip ?? null,
            travelers: this.initialTravelers(),
            idClient: null,
          });
          this.modeChanged(mode);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notFound.set(true);
          } else {
            this.loadError.set(apiErrorMessage(error, 'No se pudo preparar la reserva.'));
          }
        },
      });
  }

  private initialTravelers(): number {
    const value = Math.floor(this.travelersParam);
    return Number.isFinite(value) && value >= 1 ? Math.min(MAX_TRAVELERS, value) : 1;
  }

  protected modeChanged(mode: ClientMode): void {
    this.form.controls.mode.setValue(mode);

    const clientFields: Array<[string, ValidatorFn[]]> = [
      ['firstName', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      ['lastName', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      [
        'dni',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(15),
          Validators.pattern('^[0-9A-Za-z-]+$'),
        ],
      ],
      ['email', [Validators.required, Validators.email, Validators.maxLength(150)]],
      ['phoneNumberClient', [Validators.maxLength(15)]],
      ['address', [Validators.maxLength(200)]],
    ];

    for (const [key, validators] of clientFields) {
      const control = this.form.get(key);
      control?.clearValidators();
      if (mode === 'new') control?.setValidators(validators);
      control?.updateValueAndValidity();
    }

    const clientControl = this.form.controls.idClient;
    clientControl.clearValidators();
    if (mode === 'existing') clientControl.setValidators(Validators.required);
    clientControl.updateValueAndValidity();
  }

  protected setClientQuery(value: string): void {
    this.clientQuery.set(value);
  }

  protected changeTravelers(delta: number): void {
    this.form.controls.travelers.setValue(
      Math.min(MAX_TRAVELERS, Math.max(1, this.travelers() + delta)),
    );
  }

  private clientName(): string {
    if (this.form.controls.mode.value === 'existing') {
      const client = this.selectedClient();
      return client ? `${client.firstName} ${client.lastName}` : 'Cliente';
    }

    const { firstName, lastName } = this.form.value;
    return [firstName, lastName].filter(Boolean).join(' ') || 'Cliente';
  }

  protected submit(): void {
    if (this.submitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify('Revisa los datos marcados antes de continuar.');
      return;
    }

    const tour = this.tour();
    const trip = this.selectedTrip();
    const userId = this.userId();
    if (!tour || !trip?.idTrip || userId === null) return;

    if (this.form.controls.mode.value === 'new' && this.findClientByDni()) {
      this.notify('Ya existe un cliente con ese documento. Búscalo en “Cliente registrado”.');
      return;
    }

    const clientName = this.clientName();
    const travelers = this.travelers();
    const total = this.total();
    const idTrip = trip.idTrip;

    this.submitting.set(true);
    this.clientCreatedInAttempt = false;

    this.resolveClientId()
      .pipe(
        switchMap((idClient) =>
          this.bookingService.saveAndGetId({
            // Fecha y hora en que se registra la reserva (no la de la salida).
            dateTime: nowLocalISO(),
            totalPrice: total,
            idClient,
            idUser: userId,
            idTrip,
          }),
        ),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (idBooking) => {
          this.confirmation.set({
            code: `TRP-${String(idBooking).padStart(4, '0')}`,
            tourName: tour.nameTour,
            date: trip.tripDate,
            time: trip.departureTime,
            travelers,
            total,
            clientName,
          });
          this.notify('¡Reserva registrada con éxito!', 'OK', 3600);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        error: (error: unknown) => this.handleError(error),
      });
  }

  private findClientByDni(): Client | undefined {
    const dni = (this.form.controls.dni.value ?? '').trim().toLowerCase();
    return dni ? this.clients().find((client) => client.dni.trim().toLowerCase() === dni) : undefined;
  }

  /** Cliente registrado: usa su id. Cliente nuevo: crea la ficha y usa el id que devuelve el backend. */
  private resolveClientId(): Observable<number> {
    if (this.form.controls.mode.value === 'existing') {
      const id = this.form.controls.idClient.value;
      return id ? of(id) : throwError(() => new Error('Selecciona un cliente.'));
    }

    const value = this.form.getRawValue();
    const client: Client = {
      firstName: (value.firstName ?? '').trim(),
      lastName: (value.lastName ?? '').trim(),
      dni: (value.dni ?? '').trim(),
      email: (value.email ?? '').trim(),
      phoneNumberClient: value.phoneNumberClient?.trim() || undefined,
      address: value.address?.trim() || undefined,
    };

    return this.clientService.saveAndGetId(client).pipe(
      // Si luego falla la reserva, el reintento reutiliza esta ficha en lugar de duplicarla.
      tap((idClient) => this.adoptClient({ ...client, idClient })),
    );
  }

  private adoptClient(client: Client): void {
    this.clientCreatedInAttempt = true;
    this.clients.set([client, ...this.clients()]);
    this.clientQuery.set('');
    this.form.controls.idClient.setValue(client.idClient ?? null);
    this.modeChanged('existing');
  }

  private handleError(error: unknown): void {
    const message = apiErrorMessage(error, 'No se pudo completar la reserva.');

    this.notify(
      this.clientCreatedInAttempt
        ? `${message} La ficha del cliente ya se guardó; puedes reintentar la reserva.`
        : message,
      'Cerrar',
      6500,
    );
  }

  private notify(message: string, action = 'Cerrar', duration = 4200): void {
    this.snackBar.open(message, action, {
      duration,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }

  protected showError(controlName: string): string | null {
    const control = this.form.get(controlName);
    if (!control || !control.errors || !control.touched) return null;

    if (control.errors['required']) return 'Este campo es obligatorio';
    if (control.errors['email']) return 'Ingresa un correo válido';
    if (control.errors['minlength']) {
      return `Mínimo ${control.errors['minlength'].requiredLength} caracteres`;
    }
    if (control.errors['maxlength']) {
      return `Máximo ${control.errors['maxlength'].requiredLength} caracteres`;
    }
    if (control.errors['pattern']) return 'Solo se permiten letras, números y guiones';

    return 'Revisa este campo';
  }
}

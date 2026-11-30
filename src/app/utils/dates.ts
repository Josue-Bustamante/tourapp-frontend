const pad = (value: number): string => String(value).padStart(2, '0');

/** Fecha local de hoy en formato yyyy-MM-dd (toISOString usaría UTC y se adelanta un día de noche en Perú). */
export function todayISO(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Fecha y hora local sin zona horaria (yyyy-MM-ddTHH:mm:ss), el formato que espera LocalDateTime. */
export function nowLocalISO(date: Date = new Date()): string {
  return `${todayISO(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Normaliza una hora a HH:mm:ss. */
export function normalizeTime(time: string | null | undefined): string {
  const value = (time ?? '00:00').trim();
  return value.length === 5 ? `${value}:00` : value;
}

/** Fecha y hora de salida de un viaje como texto ordenable (yyyy-MM-ddTHH:mm:ss). */
export function tripDateTime(trip: { tripDate: string; departureTime: string }): string {
  return `${trip.tripDate}T${normalizeTime(trip.departureTime)}`;
}

/** Indica si la salida de un viaje todavía no ocurrió. */
export function isUpcoming(trip: { tripDate: string; departureTime: string }): boolean {
  return tripDateTime(trip) >= nowLocalISO();
}

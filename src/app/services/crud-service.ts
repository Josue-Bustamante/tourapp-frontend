import { inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

/** Extrae el id de una URL como http://localhost:9494/v1/clients/12 → 12. */
function idFromLocation(location: string | null): number {
  const id = Number(location?.split('/').filter(Boolean).pop());
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('El servidor no devolvió el identificador del registro creado.');
  }
  return id;
}

/**
 * Servicio base para los CRUD del backend TourApp.
 * Mantiene una copia reactiva (signals) de la última lista consultada,
 * siguiendo el patrón usado en el curso (services + signals + HttpClient).
 */
export abstract class CrudService<T> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly url: string;

  private readonly _items = signal<T[]>([]);
  private readonly _message = signal('');

  readonly $itemsChange = this._items.asReadonly();
  readonly $messageChange = this._message.asReadonly();

  findAll(): Observable<T[]> {
    return this.http.get<T[]>(this.url).pipe(tap((data) => this._items.set(data)));
  }

  findById(id: number): Observable<T> {
    return this.http.get<T>(`${this.url}/${id}`);
  }

  save(item: T): Observable<unknown> {
    return this.http.post(this.url, item);
  }

  /**
   * Igual que save(), pero devuelve el id del registro creado.
   * El backend responde 201 sin cuerpo y envía el id en la cabecera Location.
   */
  saveAndGetId(item: T): Observable<number> {
    return this.http
      .post(this.url, item, { observe: 'response' })
      .pipe(map((response) => idFromLocation(response.headers.get('Location'))));
  }

  update(id: number, item: T): Observable<unknown> {
    return this.http.put(`${this.url}/${id}`, item);
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/${id}`);
  }

  setItemsChange(data: T[]): void {
    this._items.set(data);
  }

  setMessageChange(message: string): void {
    this._message.set(message);
  }
}

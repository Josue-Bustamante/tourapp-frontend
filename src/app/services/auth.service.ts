import { computed, inject, Service, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, of, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { UserData } from '../models/user-data';

interface LoginResponse {
  access_token: string;
}

interface TokenClaims {
  sub?: string;
  role?: string;
  exp?: number;
}

const TOKEN_KEY = 'tourapp_token';

/**
 * Maneja la sesión del usuario: login contra el backend (POST /login),
 * guarda el JWT en sessionStorage (se borra al cerrar la pestaña) y expone
 * el usuario autenticado.
 */
@Service()
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly url = `${environment.HOST}/login`;

  private readonly _token = signal<string | null>(this.loadToken());
  private readonly _userId = signal<number | null>(null);

  /** Hay un token guardado (la vigencia se revisa en getValidToken / guard). */
  readonly authenticated = computed(() => this._token() !== null);

  /** Nombre del usuario autenticado (claim "sub" del JWT). */
  readonly username = computed(() => this.decode(this._token())?.sub ?? '');

  /** Roles del usuario (claim "role": nombres separados por coma). */
  readonly roles = computed(() =>
    (this.decode(this._token())?.role ?? '')
      .split(',')
      .map((role) => role.trim())
      .filter(Boolean),
  );

  /** Iniciales para el avatar, p. ej. "admin" → "AD". */
  readonly initials = computed(() => this.username().slice(0, 2).toUpperCase() || '?');

  login(username: string, password: string): Observable<void> {
    return this.http.post<LoginResponse>(this.url, { username, password }).pipe(
      tap((response) => this.saveToken(response.access_token)),
      map(() => undefined),
    );
  }

  /**
   * Cierra la sesión y manda al usuario a otra ruta.
   * Con keepReturnUrl se recuerda la página actual para volver tras iniciar sesión de nuevo.
   */
  logout(keepReturnUrl = false, redirectTo = '/ingresar'): void {
    const currentUrl = this.router.url;
    this.clearToken();

    const canReturn = keepReturnUrl && !currentUrl.startsWith('/ingresar');
    this.router.navigate([redirectTo], {
      queryParams: canReturn ? { returnUrl: currentUrl } : undefined,
    });
  }

  /** Devuelve el token solo si existe y no ha vencido; si venció, limpia la sesión. */
  getValidToken(): string | null {
    const token = this._token();
    if (!token) return null;
    if (this.isExpired(token)) {
      this.clearToken();
      return null;
    }
    return token;
  }

  isLoggedIn(): boolean {
    return this.getValidToken() !== null;
  }

  /**
   * Id (idUser) del usuario con sesión iniciada. El token solo trae el nombre,
   * así que se busca en /v1/userdata; las reservas se registran a nombre de este usuario.
   */
  currentUserId(): Observable<number> {
    const cached = this._userId();
    if (cached !== null) return of(cached);

    const username = this.username();
    return this.http.get<UserData[]>(`${environment.HOST}/v1/userdata`).pipe(
      map((users) => {
        const me = users.find((user) => user.nameUser === username);
        if (!me?.idUser) {
          throw new Error('No se encontró tu usuario en el sistema. Contacta al administrador.');
        }
        this._userId.set(me.idUser);
        return me.idUser;
      }),
    );
  }

  private loadToken(): string | null {
    try {
      const token = sessionStorage.getItem(TOKEN_KEY);
      return token && !this.isExpired(token) ? token : null;
    } catch {
      return null;
    }
  }

  private saveToken(token: string): void {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Si el navegador bloquea el almacenamiento, la sesión dura mientras no se recargue.
    }
    this._userId.set(null);
    this._token.set(token);
  }

  private clearToken(): void {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Sin acción: no hay nada que borrar.
    }
    this._userId.set(null);
    this._token.set(null);
  }

  private isExpired(token: string): boolean {
    const exp = this.decode(token)?.exp;
    return !exp || exp * 1000 <= Date.now();
  }

  private decode(token: string | null): TokenClaims | null {
    if (!token) return null;
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes)) as TokenClaims;
    } catch {
      return null;
    }
  }
}

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

/**
 * Agrega el token JWT a las peticiones al API y, si el backend responde 401
 * (token vencido o inválido), cierra la sesión y manda al login recordando la página.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isApi = req.url.startsWith(`${environment.HOST}/v1`);
  const token = isApi ? auth.getValidToken() : null;

  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (isApi && error.status === 401) {
        auth.logout(true);
      }
      return throwError(() => error);
    }),
  );
};

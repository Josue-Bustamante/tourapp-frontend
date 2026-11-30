import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte cualquier error en un mensaje legible para el usuario.
 * El backend responde con { datetime, message, details }; para los errores 400, 404 y 409
 * ese "message" ya viene redactado en español, así que se muestra tal cual.
 */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Ocurrió un error inesperado. Inténtalo de nuevo.',
): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.';
  }

  const body = error.error as { message?: unknown } | string | null;
  const serverMessage =
    body && typeof body === 'object' && typeof body.message === 'string' && body.message.trim()
      ? body.message.trim()
      : null;

  switch (error.status) {
    case 400:
      return serverMessage ?? 'Los datos enviados no son válidos.';
    case 401:
      return 'Tu sesión venció. Inicia sesión nuevamente.';
    case 403:
      return 'No tienes permisos para realizar esta operación.';
    case 404:
      return serverMessage ?? 'No se encontró el registro solicitado.';
    case 409:
      return (
        serverMessage ?? 'La operación no es válida: el registro está duplicado o está en uso.'
      );
    default:
      return error.status >= 500
        ? 'El servidor tuvo un problema. Inténtalo nuevamente en unos minutos.'
        : (serverMessage ?? fallback);
  }
}

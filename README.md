# TourApp Frontend

Aplicación web para la gestión y reserva de tours, construida con **Angular 22** (standalone), **Angular Material 3**, **signals** y una interfaz en español. Consume el backend `tourapp-backend` (Spring Boot + JWT).

No hay datos de demostración: todo lo que se muestra viene de la API.

## Cómo funciona

| Zona | Acceso | Qué hace |
| --- | --- | --- |
| Sitio público (`/`, `/tours`, `/tours/:id`) | Libre | Catálogo e itinerarios (el backend expone `/v1/tours` sin token). |
| Login (`/ingresar`) | Libre | `POST /login`, guarda el JWT en `sessionStorage`. |
| Reserva (`/reservar/:idTour`) | Con sesión | Elige salida, cliente (existente o nuevo) y crea la reserva a nombre del usuario con sesión. |
| Panel (`/admin/**`) | Con sesión | Dashboard y CRUD de tours, lugares, viajes, reservas, clientes, guías, conductores y buses. Usuarios en solo lectura. |

Las salidas (`/v1/trips`), clientes y reservas están protegidos en el backend, por eso el detalle del tour solo muestra fechas a quien inició sesión. Si el token vence, el interceptor cierra la sesión y manda al login.

## Requisitos y ejecución

- Node.js 20+ y npm 10+
- Backend en `http://localhost:9494` y un usuario creado (ver README del backend: variable `ADMIN_PASSWORD`).

```bash
npm install
npm start      # http://localhost:4200
npm run build  # dist/tourapp-frontend/browser
```

`proxy.conf.json` redirige `/v1` y `/login` al backend en desarrollo. En producción, si el API está en otro dominio, cambia `HOST` en `src/environments/environment.ts`.

## Datos que debes completar

Los datos de contacto del sitio son de ejemplo. Reemplázalos por los reales:

```bash
grep -rn "hola@tourapp.pe\|51 84 123 4567\|Cusco" src
```

## Estructura

```text
src/app/
├── guards/        authGuard (protege /admin y /reservar)
├── interceptors/  JWT + cierre de sesión en 401
├── layout/        shells público y administrativo
├── models/        interfaces según los DTO del backend
├── pages/         home, tours, tour-detail, reservation, login, admin/*
├── services/      HTTP (CrudService base + AuthService)
├── shared/        TourCard, EntityCrud, FormDialog
└── utils/         api-error (mensajes del backend), dates (fechas locales)
```

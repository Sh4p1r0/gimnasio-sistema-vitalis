import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

// Agrega el token a cada solicitud y cierra la sesión si el servidor responde 401
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(peticion).pipe(
    catchError((e) => {
      if (e.status === 401 && !req.url.endsWith('/auth/login') && !req.url.startsWith('/api/portal-clases')) auth.logout();
      return throwError(() => e);
    }),
  );
};

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Rol } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.usuario() && auth.token() ? true : inject(Router).createUrlTree(['/login']);
};

export const rolGuard = (...roles: Rol[]): CanActivateFn => () =>
  inject(AuthService).tieneRol(...roles) ? true : inject(Router).createUrlTree(['/']);

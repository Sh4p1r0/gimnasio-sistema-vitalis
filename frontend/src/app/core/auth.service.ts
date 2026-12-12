import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Rol, Usuario } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly usuario = signal<Usuario | null>(JSON.parse(localStorage.getItem('usuario') || 'null'));

  token() { return localStorage.getItem('token'); }

  login(email: string, password: string) {
    return this.http.post<{ token: string; usuario: Usuario }>('/api/auth/login', { email, password }).pipe(
      tap((r) => {
        localStorage.setItem('token', r.token);
        localStorage.setItem('usuario', JSON.stringify(r.usuario));
        this.usuario.set(r.usuario);
      }),
    );
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    this.usuario.set(null);
    this.router.navigate(['/login']);
  }

  tieneRol(...roles: Rol[]) { const u = this.usuario(); return !!u && roles.includes(u.rol); }
}

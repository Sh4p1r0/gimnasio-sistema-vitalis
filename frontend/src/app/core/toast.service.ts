import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; texto: string; tipo: 'ok' | 'error'; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private n = 0;

  ok(texto: string) { this.mostrar(texto, 'ok'); }
  error(e: unknown) {
    const msg = typeof e === "string" ? e : (e as { error?: { error?: string } })?.error?.error;
    this.mostrar(msg ?? 'No se pudo conectar con el servidor. Verifica que la API esté encendida.', 'error');
  }
  private mostrar(texto: string, tipo: 'ok' | 'error') {
    const id = ++this.n;
    this.toasts.update((t) => [...t, { id, texto, tipo }]);
    setTimeout(() => this.toasts.update((t) => t.filter((x) => x.id !== id)), 4500);
  }
}

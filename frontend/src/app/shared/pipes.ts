import { Pipe, PipeTransform } from '@angular/core';
import { METODOS } from './utils';

@Pipe({ name: 'soles' })
export class SolesPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    return v === null || v === undefined ? '' : 'S/ ' + Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
}

// Convierte AAAA-MM-DD (o AAAA-MM-DD HH:MM:SS) a DD/MM/AAAA sin problemas de zona horaria
@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    if (!v) return '—';
    const [y, m, d] = v.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
}

@Pipe({ name: 'metodo' })
export class MetodoPipe implements PipeTransform {
  transform(v: string): string { return METODOS[v] ?? v; }
}

import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { mensajeError, Pedido, pesos, Tienda } from './tienda';

@Component({
  imports: [DatePipe],
  template: `
    <h1>{{ admin() ? 'Pedidos' : 'Mis pedidos' }}</h1>
    @if (error()) { <p role="alert" class="alert alert-danger">{{ error() }}</p> }
    @if (cargando()) {
      <p role="status">Cargando pedidos…</p>
    } @else if (!cargado()) {
      <button class="btn btn-outline-primary" type="button" (click)="cargar()">Reintentar</button>
    } @else if (!pedidos().length) {
      <p>Todavía no hay pedidos.</p>
    }
    @for (pedido of pedidos(); track pedido.id) {
      <article class="panel mb-3">
        <h2>Pedido {{ pedido.id }}</h2>
        <p>{{ pedido.fecha | date:'dd/MM/yyyy HH:mm' }} · {{ pedido.estado === 'CONFIRMADO' ? 'Confirmado' : 'Cancelado' }}</p>
        @if (admin()) { <p>Cliente {{ pedido.clienteId }}</p> }
        <ul>
          @for (linea of pedido.lineas; track linea.productoId) {
            <li>{{ linea.cantidad }} × {{ linea.nombre }} · {{ pesos(linea.precioUnitario) }} por unidad</li>
          }
        </ul>
        <p class="precio mb-2">{{ pesos(pedido.total) }}</p>
        @if (pedido.estado === 'CONFIRMADO') {
          <button class="btn btn-outline-primary" type="button" [disabled]="ocupado()"
            (click)="cancelar(pedido.id)">Cancelar pedido {{ pedido.id }}</button>
        } @else if (admin() && porEliminar() === pedido.id) {
          <p>¿Eliminar el pedido {{ pedido.id }}?</p>
          <button class="btn btn-danger me-2" type="button" [disabled]="ocupado()" (click)="eliminar(pedido.id)">Confirmar eliminación</button>
          <button class="btn btn-link" type="button" (click)="porEliminar.set(null)">Volver</button>
        } @else if (admin()) {
          <button class="btn btn-outline-danger" type="button" [disabled]="ocupado()"
            (click)="porEliminar.set(pedido.id)">Eliminar pedido {{ pedido.id }}</button>
        }
      </article>
    }
  `
})
export class Pedidos implements OnInit {
  private readonly tienda = inject(Tienda);
  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(false);
  readonly cargado = signal(false);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly porEliminar = signal<number | null>(null);
  readonly pesos = pesos;

  ngOnInit() { void this.cargar(); }

  admin() { return this.tienda.sesion.usuario()?.rol === 'ADMINISTRADOR'; }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.pedidos.set(await this.tienda.pedidos());
      this.cargado.set(true);
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  async cancelar(id: number) {
    await this.ejecutar(async () => {
      const actualizado = await this.tienda.cancelarPedido(id);
      this.pedidos.update(lista => lista.map(pedido => pedido.id === id ? actualizado : pedido));
    });
  }

  async eliminar(id: number) {
    await this.ejecutar(async () => {
      await this.tienda.eliminarPedido(id);
      this.pedidos.update(lista => lista.filter(pedido => pedido.id !== id));
      this.porEliminar.set(null);
    });
  }

  private async ejecutar(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    try {
      await accion();
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}

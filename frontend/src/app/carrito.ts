import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { mensajeError, Pedido, pesos, Tienda } from './tienda';

@Component({
  imports: [RouterLink],
  template: `
    <h1>Carrito</h1>
    @if (confirmado(); as pedido) {
      <p role="status" class="alert alert-success">
        Compra simulada confirmada. Pedido {{ pedido.id }} por {{ pesos(pedido.total) }}.
        <a routerLink="/pedidos">Ver mis pedidos</a>
      </p>
    }
    @if (tienda.carrito().length === 0) {
      <p>Tu carrito está vacío.</p>
      <a class="btn btn-primary" routerLink="/">Ver catálogo</a>
    } @else {
      <ul class="list-group mb-3">
        @for (item of tienda.carrito(); track item.producto.id) {
          <li class="list-group-item py-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div><strong>{{ item.producto.nombre }}</strong><br>{{ pesos(item.producto.precio) }} por unidad</div>
            <div class="d-flex align-items-center gap-2">
              <button class="btn btn-outline-primary" type="button" [disabled]="ocupado() || item.cantidad === 1"
                [attr.aria-label]="'Restar una unidad de ' + item.producto.nombre"
                (click)="tienda.cambiarCantidad(item.producto, item.cantidad - 1)">−</button>
              <span aria-label="Cantidad">{{ item.cantidad }}</span>
              <button class="btn btn-outline-primary" type="button" [disabled]="ocupado() || item.cantidad >= item.producto.stock"
                [attr.aria-label]="'Sumar una unidad de ' + item.producto.nombre"
                (click)="tienda.cambiarCantidad(item.producto, item.cantidad + 1)">+</button>
              <button class="btn btn-link" type="button" [disabled]="ocupado()"
                [attr.aria-label]="'Quitar ' + item.producto.nombre"
                (click)="tienda.cambiarCantidad(item.producto, 0)">Quitar</button>
            </div>
          </li>
        }
      </ul>
      <p class="precio">Total {{ pesos(tienda.total()) }}</p>
      @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      @if (tienda.sesion.usuario()?.rol === 'CLIENTE') {
        <button class="btn btn-primary" type="button" [disabled]="ocupado()" (click)="comprar()">Simular compra</button>
        @if (ocupado()) { <p class="mt-2" role="status">Verificando disponibilidad…</p> }
      } @else if (!tienda.sesion.usuario()) {
        <a class="btn btn-primary" routerLink="/ingresar" [queryParams]="{ volver: '/carrito' }">Iniciar sesión para continuar</a>
      } @else {
        <p>La compra simulada está disponible para cuentas de cliente.</p>
      }
    }
  `
})
export class Carrito {
  readonly tienda = inject(Tienda);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly confirmado = signal<Pedido | null>(null);
  readonly pesos = pesos;

  async comprar() {
    this.error.set('');
    this.ocupado.set(true);
    try {
      this.confirmado.set(await this.tienda.simularCompra());
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}

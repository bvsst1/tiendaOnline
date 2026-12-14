import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { mensajeError, pesos, Producto, Tienda } from './tienda';

@Component({
  imports: [RouterLink],
  template: `
    <h1>Accesorios de computación</h1>
    <p class="intro">Encuentra periféricos y accesorios para tu computador.</p>
    @if (tienda.sesion.usuario()) {
      <form class="d-flex gap-2 align-items-end mb-3" role="search" novalidate
        (submit)="$event.preventDefault(); cargar(busqueda.value)">
        <div>
          <label for="busqueda-producto" class="form-label">Buscar producto por nombre</label>
          <input #busqueda id="busqueda-producto" class="form-control" type="search" maxlength="100">
        </div>
        <button class="btn btn-primary" type="submit" [disabled]="cargando()">Buscar</button>
      </form>
    }
    <p class="visually-hidden" aria-live="polite">{{ aviso() }}</p>
    @if (!tienda.sesion.usuario()) {
      <p>Inicia sesión para consultar los productos y el stock disponible.</p>
      <a class="btn btn-primary" routerLink="/ingresar">Ver catálogo</a>
    } @else if (cargando()) {
      <p role="status">Cargando catálogo…</p>
    } @else if (error()) {
      <p class="alert alert-danger" role="alert">{{ error() }}</p>
      <button class="btn btn-outline-primary" type="button" (click)="cargar()">Reintentar</button>
    } @else if (productos().length === 0) {
      <p>El catálogo está vacío.</p>
    } @else {
      <div class="row g-3 g-lg-4">
        @for (producto of productos(); track producto.id) {
          <div class="col-12 col-sm-6 col-lg-4">
            <article class="producto h-100">
              <div class="foto" [class]="'foto-' + (producto.id <= 5 ? producto.id : 6)" aria-hidden="true"></div>
              <div class="producto-datos">
                <span class="text-body-secondary">{{ producto.categoria }}</span>
                <h2>{{ producto.nombre }}</h2>
                <p class="descripcion">{{ producto.descripcion }}</p>
                <p class="precio">{{ pesos(producto.precio) }}</p>
                <p class="mb-2">{{ producto.stock ? 'Stock: ' + producto.stock + ' unidades' : 'Agotado' }}</p>
                @if (tienda.sesion.usuario()?.rol !== 'ADMINISTRADOR') {
                  <button class="btn btn-primary" type="button" [disabled]="producto.stock <= cantidad(producto.id)"
                    [attr.aria-label]="'Agregar ' + producto.nombre + ' al carrito'" (click)="agregar(producto)">
                    {{ producto.stock > 0 && producto.stock === cantidad(producto.id) ? 'Stock en el carrito' : 'Agregar al carrito' }}
                  </button>
                }
              </div>
            </article>
          </div>
        }
      </div>
    }
  `
})
export class Catalogo implements OnInit {
  readonly tienda = inject(Tienda);
  readonly productos = signal<Producto[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly pesos = pesos;

  ngOnInit() {
    if (this.tienda.sesion.usuario()) void this.cargar();
  }

  private nombreBuscado = '';

  async cargar(nombre = this.nombreBuscado) {
    this.nombreBuscado = nombre.trim();
    this.error.set('');
    this.cargando.set(true);
    try {
      this.productos.set(await this.tienda.productos(this.nombreBuscado));
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  cantidad(id: number) {
    return this.tienda.carrito().find(item => item.producto.id === id)?.cantidad ?? 0;
  }

  agregar(producto: Producto) {
    this.tienda.agregar(producto);
    this.aviso.set(producto.nombre + ' en el carrito: ' + this.cantidad(producto.id));
  }
}

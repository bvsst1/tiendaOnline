import { Component, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Tienda } from './tienda';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <header class="barra">
      <nav class="container-xl d-flex flex-wrap align-items-center justify-content-between gap-2 py-2" aria-label="Navegación principal">
        <a class="marca" routerLink="/">
          <span class="marca-icono" aria-hidden="true"></span> Tienda en línea
        </a>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <a class="btn btn-link" routerLink="/" routerLinkActive="actual" [routerLinkActiveOptions]="{exact:true}">Catálogo</a>
          @if (tienda.sesion.usuario()?.rol !== 'ADMINISTRADOR') {
            <a class="btn btn-link" routerLink="/carrito">Carrito ({{ tienda.cantidad() }})</a>
          }
          @if (tienda.sesion.usuario(); as usuario) {
            <a class="btn btn-link" routerLink="/pedidos">{{ usuario.rol === 'ADMINISTRADOR' ? 'Pedidos' : 'Mis pedidos' }}</a>
            @if (usuario.rol === 'ADMINISTRADOR') {
              <a class="btn btn-link" routerLink="/administracion">Administración</a>
            }
            <a class="btn btn-outline-primary" routerLink="/perfil">Mi perfil</a>
            <button type="button" class="btn btn-link" (click)="salir()">Cerrar sesión</button>
          } @else {
            <a class="btn btn-outline-primary" routerLink="/ingresar">Ingresar</a>
            <a class="btn btn-primary" routerLink="/registro">Crear cuenta</a>
          }
        </div>
      </nav>
    </header>
    <main class="container-xl py-4 py-lg-5" id="contenido"><router-outlet /></main>
  `
})
export class App {
  readonly tienda = inject(Tienda);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      const usuario = this.tienda.sesion.usuario();
      if (!usuario && ['/perfil', '/administracion', '/pedidos'].includes(this.router.url)) {
        void this.router.navigateByUrl('/ingresar');
      }
    });
  }

  salir() {
    this.tienda.cerrarSesion();
    void this.router.navigateByUrl('/');
  }
}

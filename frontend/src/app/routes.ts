import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Cuenta } from './cuenta';
import { Catalogo } from './catalogo';
import { Carrito } from './carrito';
import { Admin } from './admin';
import { Pedidos } from './pedidos';
import { Rol, SesionTienda } from './tienda';

const sesionRequerida = (rol?: Rol): CanActivateFn => (_, estado) => {
  const usuario = inject(SesionTienda).usuario();
  const router = inject(Router);
  if (!usuario) return router.createUrlTree(['/ingresar'], { queryParams: { volver: estado.url } });
  return !rol || usuario.rol === rol || router.createUrlTree(['/']);
};

export const routes: Routes = [
  { path: '', component: Catalogo, title: 'Catálogo | Tienda en línea' },
  { path: 'ingresar', component: Cuenta, data: { modo: 'ingresar' }, title: 'Iniciar sesión | Tienda en línea' },
  { path: 'registro', component: Cuenta, data: { modo: 'registro' }, title: 'Crear cuenta | Tienda en línea' },
  { path: 'recuperar', component: Cuenta, data: { modo: 'recuperar' }, title: 'Recuperar contraseña | Tienda en línea' },
  { path: 'perfil', component: Cuenta, canActivate: [sesionRequerida()], data: { modo: 'perfil' }, title: 'Mi perfil | Tienda en línea' },
  { path: 'carrito', component: Carrito, title: 'Carrito | Tienda en línea' },
  { path: 'pedidos', component: Pedidos, canActivate: [sesionRequerida()], title: 'Pedidos | Tienda en línea' },
  { path: 'administracion', component: Admin, canActivate: [sesionRequerida('ADMINISTRADOR')], title: 'Administración | Tienda en línea' },
  { path: '**', redirectTo: '' }
];

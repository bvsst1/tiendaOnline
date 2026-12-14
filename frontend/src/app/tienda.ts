import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type Rol = 'ADMINISTRADOR' | 'CLIENTE';
export interface Usuario { id: number; nombre: string; email: string; rol: Rol; }
export interface DatosProducto {
  nombre: string;
  descripcion: string | null;
  categoria: string;
  precio: number;
  stock: number;
}
export interface Producto extends DatosProducto { id: number; }
export interface ItemCarrito { producto: Producto; cantidad: number; }
export interface Pedido {
  id: number;
  clienteId: number;
  fecha: string;
  estado: 'CONFIRMADO' | 'CANCELADO';
  total: number;
  lineas: { productoId: number; nombre: string; cantidad: number; precioUnitario: number }[];
}
interface LoginResponse { token: string; expiraEnSegundos: number; usuario: Usuario; }
interface Sesion { token: string; usuario: Usuario; }

@Injectable({ providedIn: 'root' })
export class SesionTienda {
  private readonly valor = signal<Sesion | null>(null);
  private vencimiento?: ReturnType<typeof setTimeout>;
  readonly usuario = computed(() => this.valor()?.usuario ?? null);
  readonly token = computed(() => this.valor()?.token ?? null);

  iniciar(resultado: LoginResponse) {
    clearTimeout(this.vencimiento);
    const duracion = resultado.expiraEnSegundos * 1000;
    this.valor.set({ token: resultado.token, usuario: resultado.usuario });
    this.vencimiento = setTimeout(() => this.cerrar(), duracion);
  }

  actualizar(usuario: Usuario) {
    this.valor.update(sesion => sesion && { ...sesion, usuario });
  }

  cerrar() {
    clearTimeout(this.vencimiento);
    this.valor.set(null);
  }
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(SesionTienda).token();
  return next(token && request.url.startsWith('/api/') && !request.url.startsWith('/api/auth/')
    ? request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })
    : request);
};

// Fachada: las pantallas usan operaciones de la tienda sin gestionar HTTP ni la sesión.
@Injectable({ providedIn: 'root' })
export class Tienda {
  private readonly http = inject(HttpClient);
  readonly sesion = inject(SesionTienda);
  private readonly items = signal<ItemCarrito[]>([]);
  readonly carrito = this.items.asReadonly();
  readonly cantidad = computed(() => this.items().reduce((total, item) => total + item.cantidad, 0));
  readonly total = computed(() => this.items().reduce((total, item) => total + item.cantidad * item.producto.precio, 0));

  productos(nombre = '') {
    return firstValueFrom(this.http.get<Producto[]>('/api/catalogo', { params: nombre ? { nombre } : {} }));
  }
  productosAdmin() { return firstValueFrom(this.http.get<Producto[]>('/api/productos')); }
  guardarProducto(datos: DatosProducto, id?: number) {
    return firstValueFrom(id
      ? this.http.put<Producto>('/api/productos/' + id, datos)
      : this.http.post<Producto>('/api/productos', datos));
  }
  eliminarProducto(id: number) { return firstValueFrom(this.http.delete('/api/productos/' + id)); }
  usuarios() { return firstValueFrom(this.http.get<Usuario[]>('/api/usuarios')); }
  codigo(id: number) {
    return firstValueFrom(this.http.post<{ codigo: string; expira: string }>('/api/usuarios/' + id + '/recuperacion', {}));
  }
  async ingresar(datos: { email: string; password: string }) {
    this.sesion.iniciar(await firstValueFrom(this.http.post<LoginResponse>('/api/auth/login', datos)));
  }
  registrar(datos: { nombre: string; email: string; password: string }) {
    return firstValueFrom(this.http.post<Usuario>('/api/auth/registro', datos));
  }
  recuperar(datos: { email: string; codigo: string; password: string }) {
    return firstValueFrom(this.http.post('/api/auth/recuperar', datos));
  }
  perfil() { return firstValueFrom(this.http.get<Usuario>('/api/usuarios/me')); }
  async guardarPerfil(datos: { nombre: string; email: string; passwordActual: string }) {
    this.sesion.actualizar(await firstValueFrom(this.http.put<Usuario>('/api/usuarios/me', datos)));
  }
  cerrarSesion() {
    this.sesion.cerrar();
    this.items.set([]);
  }
  agregar(producto: Producto) {
    const cantidad = this.items().find(item => item.producto.id === producto.id)?.cantidad ?? 0;
    this.cambiarCantidad(producto, cantidad + 1);
  }
  cambiarCantidad(producto: Producto, cantidad: number) {
    if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > producto.stock) return;
    const restantes = this.items().filter(item => item.producto.id !== producto.id);
    this.items.update(items => cantidad === 0 ? restantes
      : items.some(item => item.producto.id === producto.id)
        ? items.map(item => item.producto.id === producto.id ? { producto, cantidad } : item)
        : [...items, { producto, cantidad }]);
  }
  async simularCompra() {
    if (this.sesion.usuario()?.rol !== 'CLIENTE' || this.items().length === 0) {
      throw new Error('Inicia sesión como cliente y agrega un producto.');
    }
    const lineas = this.items().map(({ producto, cantidad }) => ({
      productoId: producto.id, cantidad, precio: producto.precio
    }));
    const pedido = await firstValueFrom(this.http.post<Pedido>('/api/pedidos', { lineas }));
    this.items.set([]);
    return pedido;
  }
  pedidos() { return firstValueFrom(this.http.get<Pedido[]>('/api/pedidos')); }
  cancelarPedido(id: number) {
    return firstValueFrom(this.http.put<Pedido>('/api/pedidos/' + id + '/cancelar', {}));
  }
  eliminarPedido(id: number) { return firstValueFrom(this.http.delete('/api/pedidos/' + id)); }
}

export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status >= 500) return 'No se pudo conectar con el servicio. Intenta nuevamente.';
    const detalles = error.error?.errores;
    return (detalles && Object.values(detalles).join('. ')) || error.error?.mensaje || 'No se pudo completar la operación.';
  }
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}

export const pesos = (valor: number) => new Intl.NumberFormat('es-CL', {
  style: 'currency', currency: 'CLP', minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(valor);

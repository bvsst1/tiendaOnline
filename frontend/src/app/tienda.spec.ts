import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor, mensajeError, Pedido, pesos, Producto, Tienda, Usuario } from './tienda';

export const cliente: Usuario = { id: 2, nombre: 'Cliente', email: 'cliente@tienda.cl', rol: 'CLIENTE' };
export const admin: Usuario = { id: 1, nombre: 'Admin', email: 'admin@tienda.cl', rol: 'ADMINISTRADOR' };
export const mouse: Producto = { id: 1, nombre: 'Mouse USB', categoria: 'Accesorios', descripcion: null, precio: 9990, stock: 3 };
export const pedido: Pedido = { id: 12, clienteId: 2, fecha: '2026-12-14T15:00:00Z', total: 9990, estado: 'CONFIRMADO',
  lineas: [{ productoId: mouse.id, nombre: mouse.nombre, cantidad: 1, precioUnitario: mouse.precio }] };

describe('Fachada de la tienda', () => {
  let tienda: Tienda;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()
    ] });
    tienda = TestBed.inject(Tienda);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    tienda.cerrarSesion();
    http.verify();
  });

  it('inicia y cierra sesión, y envía el token solo a las API privadas', async () => {
    expect(tienda.sesion.usuario()).toBeNull();
    const entrar = tienda.ingresar({ email: cliente.email, password: 'Prueba2026!' });
    const login = http.expectOne('/api/auth/login');
    expect(login.request.method).toBe('POST');
    expect(login.request.headers.has('Authorization')).toBeFalse();
    login.flush({ token: 'token-prueba', usuario: cliente, expiraEnSegundos: 300 });
    await entrar;

    const consulta = tienda.perfil();
    const perfil = http.expectOne('/api/usuarios/me');
    expect(perfil.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    perfil.flush(cliente);
    expect(await consulta).toEqual(cliente);

    tienda.cerrarSesion();
    expect(tienda.sesion.token()).toBeNull();
    expect(tienda.sesion.usuario()).toBeNull();
  });

  it('mantiene el perfil actualizado y permite registrar y recuperar una contraseña', async () => {
    tienda.sesion.iniciar({ token: 'token-prueba', usuario: cliente, expiraEnSegundos: 300 });
    const perfil = { ...cliente, nombre: 'Cliente Nuevo' };
    const editar = tienda.guardarPerfil({ nombre: perfil.nombre, email: perfil.email, passwordActual: 'Prueba2026!' });
    const solicitud = http.expectOne('/api/usuarios/me');
    expect(solicitud.request.method).toBe('PUT');
    solicitud.flush(perfil);
    await editar;
    expect(tienda.sesion.usuario()).toEqual(perfil);

    const registrar = tienda.registrar({ nombre: perfil.nombre, email: perfil.email, password: 'Prueba2026!' });
    http.expectOne('/api/auth/registro').flush(perfil);
    expect(await registrar).toEqual(perfil);
    const recuperar = tienda.recuperar({ email: perfil.email, codigo: 'A'.repeat(32), password: 'Nueva2026!' });
    http.expectOne('/api/auth/recuperar').flush(null, { status: 204, statusText: 'No Content' });
    await recuperar;
  });

  it('consulta el catálogo comercial y ocupa la API de administración para el CRUD', async () => {
    const catalogo = tienda.productos();
    http.expectOne('/api/catalogo').flush([mouse]);
    expect(await catalogo).toEqual([mouse]);
    const buscar = tienda.productos('mouse');
    http.expectOne('/api/catalogo?nombre=mouse').flush([mouse]);
    expect(await buscar).toEqual([mouse]);

    const productosAdmin = tienda.productosAdmin();
    http.expectOne('/api/productos').flush([mouse]);
    expect(await productosAdmin).toEqual([mouse]);

    const crear = tienda.guardarProducto(mouse);
    const post = http.expectOne('/api/productos');
    expect(post.request.method).toBe('POST');
    post.flush(mouse);
    await crear;

    const guardar = tienda.guardarProducto(mouse, mouse.id);
    const put = http.expectOne('/api/productos/1');
    expect(put.request.method).toBe('PUT');
    put.flush(mouse);
    await guardar;

    const quitar = tienda.eliminarProducto(mouse.id);
    const borrar = http.expectOne('/api/productos/1');
    expect(borrar.request.method).toBe('DELETE');
    borrar.flush(null, { status: 204, statusText: 'No Content' });
    await quitar;
  });

  it('lista usuarios y pide el código de recuperación al backend', async () => {
    const lista = tienda.usuarios();
    http.expectOne('/api/usuarios').flush([cliente]);
    expect(await lista).toEqual([cliente]);
    const respuesta = tienda.codigo(cliente.id);
    http.expectOne('/api/usuarios/2/recuperacion').flush({ codigo: 'A'.repeat(32), expira: pedido.fecha });
    expect((await respuesta).codigo).toHaveSize(32);
  });

  it('suma cantidades, calcula el total y no supera el stock', () => {
    tienda.agregar(mouse);
    tienda.agregar(mouse);
    tienda.cambiarCantidad(mouse, 3);
    expect(tienda.cantidad()).toBe(3);
    expect(tienda.total()).toBe(29970);
    tienda.agregar(mouse);
    tienda.cambiarCantidad(mouse, -1);
    tienda.cambiarCantidad(mouse, 1.5);
    expect(tienda.cantidad()).toBe(3);
    tienda.cambiarCantidad(mouse, 0);
    expect(tienda.carrito()).toEqual([]);
  });

  it('registra la compra, devuelve el pedido y limpia el carrito', async () => {
    tienda.sesion.iniciar({ token: 'prueba', usuario: cliente, expiraEnSegundos: 300 });
    tienda.agregar(mouse);
    const compra = tienda.simularCompra();
    const solicitud = http.expectOne('/api/pedidos');
    expect(solicitud.request.body).toEqual({ lineas: [{ productoId: 1, cantidad: 1, precio: 9990 }] });
    solicitud.flush(pedido);
    expect(await compra).toEqual(pedido);
    expect(tienda.cantidad()).toBe(0);
  });

  it('exige sesión de cliente y mantiene el carrito si el servidor rechaza el pedido', async () => {
    await expectAsync(tienda.simularCompra()).toBeRejected();
    tienda.sesion.iniciar({ token: 'prueba', usuario: cliente, expiraEnSegundos: 300 });
    await expectAsync(tienda.simularCompra()).toBeRejected();
    tienda.agregar(mouse);
    const compra = tienda.simularCompra();
    http.expectOne('/api/pedidos').flush({ mensaje: 'El stock cambió' }, { status: 409, statusText: 'Conflict' });
    await expectAsync(compra).toBeRejected();
    expect(tienda.cantidad()).toBe(1);
  });

  it('consulta, cancela y elimina pedidos mediante la API', async () => {
    const lista = tienda.pedidos();
    http.expectOne('/api/pedidos').flush([pedido]);
    expect(await lista).toEqual([pedido]);
    const cancelar = tienda.cancelarPedido(pedido.id);
    http.expectOne('/api/pedidos/12/cancelar').flush({ ...pedido, estado: 'CANCELADO' });
    expect((await cancelar).estado).toBe('CANCELADO');
    const borrar = tienda.eliminarPedido(pedido.id);
    const solicitud = http.expectOne('/api/pedidos/12');
    expect(solicitud.request.method).toBe('DELETE');
    solicitud.flush(null, { status: 204, statusText: 'No Content' });
    await borrar;
  });

  it('formatea pesos y distingue los mensajes del servidor de los errores de conexión', () => {
    expect(pesos(9990)).toContain('9.990');
    expect(mensajeError(new Error('Sin stock'))).toBe('Sin stock');
    expect(mensajeError(null)).toBe('No se pudo completar la operación.');
    expect(mensajeError(new HttpErrorResponse({ status: 503 }))).toContain('conectar');
    expect(mensajeError(new HttpErrorResponse({ status: 400, error: { mensaje: 'Revisa' } }))).toBe('Revisa');
    const errores = { nombre: 'Revisa el nombre', email: 'Revisa el correo' };
    expect(mensajeError(new HttpErrorResponse({ status: 400, error: { errores } }))).toBe('Revisa el nombre. Revisa el correo');
    expect(mensajeError(new HttpErrorResponse({ status: 400 }))).toBe('No se pudo completar la operación.');
  });
});

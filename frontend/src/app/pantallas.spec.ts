import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, CanActivateFn, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Admin } from './admin';
import { App } from './app';
import { Carrito } from './carrito';
import { Catalogo } from './catalogo';
import { Cuenta } from './cuenta';
import { Pedidos } from './pedidos';
import { routes } from './routes';
import { ItemCarrito, Pedido, Producto, SesionTienda, Tienda, Usuario } from './tienda';

const cliente: Usuario = { id: 2, nombre: 'Cliente', email: 'cliente@tienda.cl', rol: 'CLIENTE' };
const administrador: Usuario = { id: 1, nombre: 'Admin', email: 'admin@tienda.cl', rol: 'ADMINISTRADOR' };
const mouse: Producto = { id: 1, nombre: 'Mouse USB', categoria: 'Accesorios', descripcion: null, precio: 9990, stock: 3 };
const pedido: Pedido = { id: 12, clienteId: 2, fecha: '2026-12-14T15:00:00Z', total: 9990, estado: 'CONFIRMADO',
  lineas: [{ productoId: 1, nombre: mouse.nombre, cantidad: 1, precioUnitario: 9990 }] };

describe('Pantallas de la tienda', () => {
  let tienda: jasmine.SpyObj<Tienda>;
  let usuario: ReturnType<typeof signal<Usuario | null>>;
  let carrito: ReturnType<typeof signal<ItemCarrito[]>>;
  let ruta: { snapshot: { data: { modo: string }; queryParamMap: ReturnType<typeof convertToParamMap> } };

  beforeEach(() => {
    usuario = signal<Usuario | null>(cliente);
    carrito = signal<ItemCarrito[]>([]);
    ruta = { snapshot: { data: { modo: 'ingresar' }, queryParamMap: convertToParamMap({}) } };
    const sesion = jasmine.createSpyObj<SesionTienda>('Sesión', ['iniciar', 'actualizar', 'cerrar'], { usuario, token: signal(null) });
    tienda = jasmine.createSpyObj<Tienda>('Tienda', [
      'productos', 'productosAdmin', 'guardarProducto', 'eliminarProducto', 'usuarios', 'codigo', 'ingresar',
      'registrar', 'recuperar', 'perfil', 'guardarPerfil', 'cerrarSesion', 'agregar', 'cambiarCantidad',
      'simularCompra', 'pedidos', 'cancelarPedido', 'eliminarPedido'
    ], { sesion, carrito, cantidad: signal(0), total: signal(0) });
    tienda.productos.and.resolveTo([mouse]);
    tienda.productosAdmin.and.resolveTo([mouse]);
    tienda.usuarios.and.resolveTo([cliente]);
    tienda.perfil.and.resolveTo(cliente);
    tienda.pedidos.and.resolveTo([pedido]);
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: Tienda, useValue: tienda },
      { provide: SesionTienda, useValue: { usuario } }, { provide: ActivatedRoute, useValue: ruta }
    ] });
  });

  it('carga el catálogo, agrega el producto y busca por nombre', async () => {
    const vista = TestBed.createComponent(Catalogo);
    await vista.whenStable();
    expect(vista.nativeElement.textContent).toContain('Mouse USB');
    vista.componentInstance.agregar(mouse);
    expect(tienda.agregar).toHaveBeenCalledWith(mouse);
    expect(vista.componentInstance.cantidad(1)).toBe(0);
    await vista.componentInstance.cargar(' teclado ');
    expect(tienda.productos).toHaveBeenCalledWith('teclado');
    tienda.productos.and.rejectWith(new Error('Catálogo no disponible'));
    await vista.componentInstance.cargar();
    expect(vista.componentInstance.error()).toBe('Catálogo no disponible');
  });

  it('pide iniciar sesión antes de consultar el catálogo', async () => {
    usuario.set(null);
    const vista = TestBed.createComponent(Catalogo);
    await vista.whenStable();
    expect(vista.nativeElement.textContent).toContain('Inicia sesión');
    expect(tienda.productos).not.toHaveBeenCalled();
  });

  it('muestra el pedido confirmado o el error de la compra', async () => {
    const vista = TestBed.createComponent(Carrito);
    tienda.simularCompra.and.resolveTo(pedido);
    await vista.componentInstance.comprar();
    await vista.whenStable();
    expect(vista.nativeElement.textContent).toContain('Pedido 12');
    tienda.simularCompra.and.rejectWith(new Error('El stock cambió'));
    await vista.componentInstance.comprar();
    expect(vista.componentInstance.error()).toBe('El stock cambió');
    expect(vista.componentInstance.ocupado()).toBeFalse();
  });

  it('permite cambiar cantidades del carrito y pide sesión al visitante', async () => {
    carrito.set([{ producto: mouse, cantidad: 2 }]);
    const vista = TestBed.createComponent(Carrito);
    await vista.whenStable();
    const elemento: HTMLElement = vista.nativeElement;
    elemento.querySelector<HTMLButtonElement>('[aria-label="Restar una unidad de Mouse USB"]')?.click();
    expect(tienda.cambiarCantidad).toHaveBeenCalledWith(mouse, 1);
    elemento.querySelector<HTMLButtonElement>('[aria-label="Sumar una unidad de Mouse USB"]')?.click();
    expect(tienda.cambiarCantidad).toHaveBeenCalledWith(mouse, 3);
    elemento.querySelector<HTMLButtonElement>('[aria-label="Quitar Mouse USB"]')?.click();
    expect(tienda.cambiarCantidad).toHaveBeenCalledWith(mouse, 0);

    tienda.simularCompra.and.rejectWith(new Error('El stock cambió'));
    const boton = Array.from(elemento.querySelectorAll('button')).find(b => b.textContent?.includes('Simular compra'));
    expect(boton).toBeDefined();
    boton?.click();
    await vista.whenStable();
    expect(elemento.textContent).toContain('El stock cambió');
    usuario.set(null);
    await vista.whenStable();
    expect(elemento.textContent).toContain('Iniciar sesión para continuar');
    usuario.set(administrador);
    await vista.whenStable();
    expect(elemento.textContent).toContain('cuentas de cliente');
  });

  it('lista pedidos y actualiza la vista al cancelar o eliminar', async () => {
    usuario.set(administrador);
    const vista = TestBed.createComponent(Pedidos);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    expect(vista.nativeElement.textContent).toContain('Cliente 2');
    tienda.cancelarPedido.and.resolveTo({ ...pedido, estado: 'CANCELADO' });
    await pantalla.cancelar(12);
    expect(pantalla.pedidos()[0].estado).toBe('CANCELADO');
    tienda.eliminarPedido.and.resolveTo();
    await pantalla.eliminar(12);
    expect(pantalla.pedidos()).toEqual([]);
  });

  it('muestra fallos de carga y de cancelación de pedidos', async () => {
    tienda.pedidos.and.rejectWith(new Error('No hay conexión'));
    tienda.cancelarPedido.and.rejectWith(new Error('No se pudo cancelar'));
    const vista = TestBed.createComponent(Pedidos);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    expect(pantalla.cargado()).toBeFalse();
    expect(pantalla.error()).toBe('No hay conexión');
    await pantalla.cancelar(12);
    expect(pantalla.error()).toBe('No se pudo cancelar');
  });

  it('valida el registro antes de enviarlo y confirma una cuenta válida', async () => {
    ruta.snapshot.data.modo = 'registro';
    const vista = TestBed.createComponent(Cuenta);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    const formulario = vista.nativeElement.querySelector('form');
    const mostrar = vista.nativeElement.querySelector('button[aria-label="Mostrar contraseña"]');
    mostrar.click();
    await vista.whenStable();
    expect(vista.nativeElement.querySelector('#password').type).toBe('text');
    pantalla.form.patchValue({ nombre: 'Cliente', email: 'correo-malo', password: 'simple' });
    await pantalla.enviar(formulario);
    expect(pantalla.invalido('email')).toBeTrue();
    expect(pantalla.invalido('password')).toBeTrue();
    expect(tienda.registrar).not.toHaveBeenCalled();

    pantalla.form.patchValue({ email: cliente.email, password: 'Buena2026!' });
    tienda.registrar.and.resolveTo(cliente);
    await pantalla.enviar(formulario);
    expect(tienda.registrar).toHaveBeenCalledWith({ nombre: 'Cliente', email: cliente.email, password: 'Buena2026!' });
    expect(pantalla.exito()).toContain('Cuenta creada');
  });

  it('recupera la contraseña con el código completo', async () => {
    ruta.snapshot.data.modo = 'recuperar';
    const vista = TestBed.createComponent(Cuenta);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    pantalla.form.patchValue({ email: cliente.email, password: 'Nueva2026!', codigo: 'A'.repeat(32) });
    tienda.recuperar.and.resolveTo();
    await pantalla.enviar(vista.nativeElement.querySelector('form'));
    expect(tienda.recuperar).toHaveBeenCalledWith({ email: cliente.email, codigo: 'A'.repeat(32), password: 'Nueva2026!' });
    expect(pantalla.exito()).toContain('Contraseña actualizada');
  });

  it('carga y guarda el perfil con la contraseña actual', async () => {
    ruta.snapshot.data.modo = 'perfil';
    const vista = TestBed.createComponent(Cuenta);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    expect(pantalla.form.getRawValue().email).toBe(cliente.email);
    pantalla.form.patchValue({ nombre: 'Nuevo nombre', password: 'Actual2026!' });
    tienda.guardarPerfil.and.resolveTo();
    await pantalla.enviar(vista.nativeElement.querySelector('form'));
    expect(tienda.guardarPerfil).toHaveBeenCalledWith({ nombre: 'Nuevo nombre', email: cliente.email, passwordActual: 'Actual2026!' });
    expect(pantalla.exito()).toBe('Perfil actualizado.');
    tienda.perfil.and.rejectWith(new Error('No se pudo cargar'));
    await pantalla.cargarPerfil();
    expect(pantalla.error()).toBe('No se pudo cargar');
  });

  it('redirige después de iniciar sesión y muestra el error si falla', async () => {
    ruta.snapshot.queryParamMap = convertToParamMap({ volver: '/pedidos' });
    const navegar = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const vista = TestBed.createComponent(Cuenta);
    await vista.whenStable();
    vista.componentInstance.form.patchValue({ email: cliente.email, password: 'Actual2026!' });
    tienda.ingresar.and.resolveTo();
    const formulario = vista.nativeElement.querySelector('form');
    await vista.componentInstance.enviar(formulario);
    expect(navegar).toHaveBeenCalledWith('/pedidos');

    tienda.ingresar.and.rejectWith(new Error('Contraseña incorrecta'));
    await vista.componentInstance.enviar(formulario);
    expect(vista.componentInstance.error()).toBe('Contraseña incorrecta');
  });

  it('administra productos y emite un código de recuperación', async () => {
    usuario.set(administrador);
    const vista = TestBed.createComponent(Admin);
    const pantalla = vista.componentInstance;
    await vista.whenStable();
    expect(pantalla.usuarios()).toEqual([cliente]);
    expect(pantalla.productos()).toEqual([mouse]);
    vista.detectChanges();

    const formulario = vista.nativeElement.querySelector('form');
    await pantalla.guardar(formulario);
    expect(pantalla.invalido('nombre')).toBeTrue();
    expect(tienda.guardarProducto).not.toHaveBeenCalled();

    const teclado = { ...mouse, id: 2, nombre: 'Teclado' };
    pantalla.form.patchValue({ ...teclado, descripcion: '' });
    tienda.guardarProducto.and.resolveTo(teclado);
    await pantalla.guardar(formulario);
    expect(pantalla.productos()).toEqual([mouse, teclado]);
    vista.detectChanges();

    pantalla.editar(mouse, vista.nativeElement.querySelector('#producto-nombre'));
    const editado = { ...mouse, stock: 5 };
    pantalla.form.controls.stock.setValue(5);
    tienda.guardarProducto.and.resolveTo(editado);
    await pantalla.guardar(formulario);
    expect(pantalla.productos()[0].stock).toBe(5);

    tienda.eliminarProducto.and.resolveTo();
    pantalla.confirmarEliminar(teclado);
    await pantalla.eliminar();
    expect(pantalla.productos()).toEqual([editado]);

    tienda.codigo.and.resolveTo({ codigo: 'A'.repeat(32), expira: pedido.fecha });
    await pantalla.emitir(cliente);
    expect(pantalla.codigo()?.valor).toHaveSize(32);
    tienda.codigo.and.rejectWith(new Error('Falló la emisión'));
    await pantalla.emitir(cliente);
    expect(pantalla.error()).toBe('Falló la emisión');
  });

  it('cierra sesión desde el menú', async () => {
    const navegar = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const vista = TestBed.createComponent(App);
    await vista.whenStable();
    vista.componentInstance.salir();
    expect(tienda.cerrarSesion).toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('restringe el acceso a pedidos y administración según la sesión', () => {
    const router = TestBed.inject(Router);
    const crearUrl = spyOn(router, 'createUrlTree').and.callThrough();
    const probar = (path: string) => {
      const guard = routes.find(r => r.path === path)?.canActivate?.[0];
      if (typeof guard !== 'function') throw new Error('La ruta no está protegida');
      return TestBed.runInInjectionContext(() => (guard as CanActivateFn)({} as never, { url: '/' + path } as never));
    };
    expect(probar('pedidos')).toBeTrue();
    probar('administracion');
    expect(crearUrl).toHaveBeenCalledWith(['/']);
    usuario.set(null);
    probar('pedidos');
    expect(crearUrl).toHaveBeenCalledWith(['/ingresar'], { queryParams: { volver: '/pedidos' } });
    usuario.set(administrador);
    expect(probar('administracion')).toBeTrue();
  });
});

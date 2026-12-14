import { Component, inject, OnInit, signal, viewChild, ElementRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatosProducto, mensajeError, pesos, Producto, Tienda, Usuario } from './tienda';

@Component({
  imports: [ReactiveFormsModule],
  templateUrl: './admin.html'
})
export class Admin implements OnInit {
  readonly tienda = inject(Tienda);
  private readonly fb = inject(FormBuilder);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('confirmacion');
  readonly productos = signal<Producto[]>([]);
  readonly usuarios = signal<Usuario[]>([]);
  readonly editando = signal<number | null>(null);
  readonly candidato = signal<Producto | null>(null);
  readonly codigo = signal<{ usuario: Usuario; valor: string; expira: string } | null>(null);
  readonly ocupado = signal(false);
  readonly cargando = signal(true);
  readonly datosDisponibles = signal(false);
  readonly error = signal('');
  readonly exito = signal('');
  readonly enviado = signal(false);
  readonly pesos = pesos;
  readonly form = this.fb.group({
    nombre: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]),
    descripcion: this.fb.nonNullable.control('', Validators.maxLength(500)),
    categoria: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]),
    precio: this.fb.control<number | null>(null, [
      Validators.required, Validators.min(0.01), Validators.max(9999999999.99), Validators.pattern(/^\d+(\.\d{1,2})?$/)
    ]),
    stock: this.fb.control<number | null>(null, [
      Validators.required, Validators.min(0), Validators.max(2147483647), Validators.pattern(/^\d+$/)
    ])
  });

  ngOnInit() { void this.cargar(); }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      const [productos, usuarios] = await Promise.all([this.tienda.productosAdmin(), this.tienda.usuarios()]);
      this.productos.set(productos);
      this.usuarios.set(usuarios);
      this.datosDisponibles.set(true);
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  invalido(campo: keyof Admin['form']['controls']) {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || this.enviado());
  }

  editar(producto: Producto, campoNombre: HTMLInputElement) {
    this.form.reset({ ...producto, descripcion: producto.descripcion ?? '' });
    this.editando.set(producto.id);
    this.enviado.set(false);
    this.error.set('');
    this.exito.set('');
    campoNombre.focus();
  }

  limpiar() {
    this.form.reset();
    this.editando.set(null);
    this.enviado.set(false);
  }

  async guardar(formulario: HTMLFormElement) {
    this.enviado.set(true);
    const { nombre, categoria, descripcion, precio, stock } = this.form.getRawValue();
    if (this.form.invalid || precio === null || stock === null) {
      setTimeout(() => formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const datos: DatosProducto = { nombre: nombre.trim(), categoria: categoria.trim(), descripcion: descripcion.trim() || null, precio, stock };
    await this.operar(async () => {
      const id = this.editando() ?? undefined;
      const producto = await this.tienda.guardarProducto(datos, id);
      this.productos.update(lista => id ? lista.map(item => item.id === id ? producto : item) : [...lista, producto]);
      this.limpiar();
      this.exito.set(id ? 'Producto actualizado.' : 'Producto creado.');
    });
  }

  confirmarEliminar(producto: Producto) {
    this.candidato.set(producto);
    this.dialogo().nativeElement.showModal();
  }

  async eliminar() {
    const producto = this.candidato();
    if (!producto) return;
    this.dialogo().nativeElement.close();
    await this.operar(async () => {
      await this.tienda.eliminarProducto(producto.id);
      this.productos.update(lista => lista.filter(item => item.id !== producto.id));
      if (this.editando() === producto.id) this.limpiar();
      this.exito.set('Producto eliminado.');
    });
  }

  async emitir(usuario: Usuario) {
    this.codigo.set(null);
    await this.operar(async () => {
      const respuesta = await this.tienda.codigo(usuario.id);
      this.codigo.set({
        usuario,
        valor: respuesta.codigo,
        expira: new Date(respuesta.expira).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
      });
    });
  }

  private async operar(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.error.set('');
    this.exito.set('');
    this.ocupado.set(true);
    try {
      await accion();
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}

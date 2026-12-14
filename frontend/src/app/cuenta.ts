import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeError, Tienda } from './tienda';

type Modo = 'ingresar' | 'registro' | 'recuperar' | 'perfil';
const titulo: Record<Modo, string> = {
  ingresar: 'Iniciar sesión', registro: 'Crear cuenta', recuperar: 'Recuperar contraseña', perfil: 'Mi perfil'
};
export const reglasClave = 'Usa de 8 a 64 caracteres sin espacios, con mayúscula, minúscula, número y símbolo.';
const claveNueva = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])[!-~]{8,64}$/;

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cuenta.html'
})
export class Cuenta implements OnInit {
  private readonly tienda = inject(Tienda);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly modo: Modo = this.ruta.snapshot.data['modo'];
  readonly titulo = titulo[this.modo];
  readonly reglasClave = reglasClave;
  readonly error = signal('');
  readonly exito = signal('');
  readonly ocupado = signal(false);
  readonly cargandoPerfil = signal(false);
  readonly perfilDisponible = signal(this.modo !== 'perfil');
  readonly verClave = signal(false);
  readonly enviada = signal(false);
  readonly form = this.fb.group({
    nombre: ['', [Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.maxLength(64)]],
    codigo: ['', [Validators.pattern(/^[A-Za-z0-9_-]{32}$/)]]
  });

  ngOnInit() {
    if (this.modo === 'registro' || this.modo === 'perfil') {
      this.form.controls.nombre.addValidators(Validators.required);
    }
    if (this.modo === 'recuperar' || this.modo === 'registro') {
      this.form.controls.password.addValidators(Validators.pattern(claveNueva));
    }
    if (this.modo === 'recuperar') {
      this.form.controls.codigo.addValidators(Validators.required);
    }
    this.form.updateValueAndValidity();
    if (this.modo === 'perfil') void this.cargarPerfil();
  }

  async cargarPerfil() {
    this.error.set('');
    this.cargandoPerfil.set(true);
    try {
      const perfil = await this.tienda.perfil();
      this.form.patchValue({ nombre: perfil.nombre, email: perfil.email });
      this.perfilDisponible.set(true);
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.cargandoPerfil.set(false);
    }
  }

  invalido(campo: keyof Cuenta['form']['controls']) {
    const control = this.form.controls[campo];
    return control.invalid && (this.enviada() || control.touched);
  }

  async enviar(formulario: HTMLFormElement) {
    this.enviada.set(true);
    this.error.set('');
    this.exito.set('');
    if (this.form.invalid) {
      setTimeout(() => formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    this.ocupado.set(true);
    const { nombre, email, password, codigo } = this.form.getRawValue();
    try {
      switch (this.modo) {
        case 'ingresar': {
          await this.tienda.ingresar({ email, password });
          const destino = this.ruta.snapshot.queryParamMap.get('volver');
          const destinos = ['/carrito', '/perfil', '/administracion', '/pedidos'];
          await this.router.navigateByUrl(destino && destinos.includes(destino) ? destino : '/');
          break;
        }
        case 'registro':
          await this.tienda.registrar({ nombre, email, password });
          this.exito.set('Cuenta creada. Ya puedes iniciar sesión.');
          this.form.reset();
          break;
        case 'recuperar':
          await this.tienda.recuperar({ email, codigo, password });
          this.exito.set('Contraseña actualizada. Ya puedes iniciar sesión.');
          this.form.reset();
          break;
        case 'perfil':
          await this.tienda.guardarPerfil({ nombre, email, passwordActual: password });
          this.form.controls.password.reset();
          this.exito.set('Perfil actualizado.');
          break;
      }
      this.enviada.set(false);
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}

package cl.duoc.tienda.usuarios.controller;

import java.util.List;
import cl.duoc.tienda.usuarios.dto.*;
import cl.duoc.tienda.usuarios.service.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {
    private final UsuarioService service;

    public UsuarioController(UsuarioService service) {
        this.service = service;
    }

    @GetMapping("/me")
    public UsuarioResponse perfil(@AuthenticationPrincipal Jwt jwt) {
        return service.obtener(Long.valueOf(jwt.getSubject()));
    }

    @PutMapping("/me")
    public UsuarioResponse modificarPerfil(@AuthenticationPrincipal Jwt jwt,
                                          @Valid @RequestBody PerfilRequest solicitud) {
        return service.modificarPerfil(Long.valueOf(jwt.getSubject()), solicitud);
    }

    @PostMapping("/{id}/recuperacion")
    public ResponseEntity<CodigoRecuperacionResponse> emitirCodigo(@PathVariable Long id,
                                                                    @AuthenticationPrincipal Jwt jwt) {
        return service.emitirCodigo(id, Long.valueOf(jwt.getSubject()))
                .map(codigo -> ResponseEntity.ok()
                        .cacheControl(org.springframework.http.CacheControl.noStore()).body(codigo))
                .orElseGet(() -> ResponseEntity.status(403).build());
    }

    @GetMapping
    public List<UsuarioResponse> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public UsuarioResponse obtener(@PathVariable Long id) {
        return service.obtener(id);
    }

    @PostMapping
    public ResponseEntity<UsuarioResponse> crear(@Valid @RequestBody RegistroRequest solicitud) {
        UsuarioResponse usuario = service.registrar(solicitud);
        return ResponseEntity.created(java.net.URI.create("/api/usuarios/" + usuario.id())).body(usuario);
    }

    @PutMapping("/{id}")
    public UsuarioResponse actualizar(@PathVariable Long id, @Valid @RequestBody UsuarioUpdateRequest solicitud) {
        return service.actualizar(id, solicitud);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

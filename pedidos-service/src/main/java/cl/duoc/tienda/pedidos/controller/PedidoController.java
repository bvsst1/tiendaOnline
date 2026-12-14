package cl.duoc.tienda.pedidos.controller;

import cl.duoc.tienda.pedidos.dto.PedidoRequest;
import cl.duoc.tienda.pedidos.dto.PedidoResponse;
import cl.duoc.tienda.pedidos.service.PedidoService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {
    private final PedidoService servicio;

    public PedidoController(PedidoService servicio) {
        this.servicio = servicio;
    }

    @PostMapping
    public ResponseEntity<PedidoResponse> confirmar(@AuthenticationPrincipal Jwt usuario,
                                                     @Valid @RequestBody PedidoRequest solicitud) {
        var pedido = servicio.confirmar(idUsuario(usuario), usuario.getTokenValue(), solicitud);
        return ResponseEntity.created(URI.create("/api/pedidos/" + pedido.id())).body(pedido);
    }

    @GetMapping
    public List<PedidoResponse> listar(@AuthenticationPrincipal Jwt usuario) {
        return servicio.listar(idUsuario(usuario), administrador(usuario));
    }

    @GetMapping("/{id}")
    public PedidoResponse obtener(@PathVariable Long id, @AuthenticationPrincipal Jwt usuario) {
        return servicio.obtener(id, idUsuario(usuario), administrador(usuario));
    }

    @PutMapping("/{id}/cancelar")
    public PedidoResponse cancelar(@PathVariable Long id, @AuthenticationPrincipal Jwt usuario) {
        return servicio.cancelar(id, idUsuario(usuario), administrador(usuario));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        servicio.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    private Long idUsuario(Jwt usuario) { return Long.valueOf(usuario.getSubject()); }

    private boolean administrador(Jwt usuario) {
        return "ADMINISTRADOR".equals(usuario.getClaimAsString("rol"));
    }
}

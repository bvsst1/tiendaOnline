package cl.duoc.tienda.pedidos.controller;

import cl.duoc.tienda.pedidos.service.PedidoService;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/catalogo")
public class CatalogoController {
    private final PedidoService servicio;

    public CatalogoController(PedidoService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public List<PedidoService.Producto> listar(@AuthenticationPrincipal Jwt usuario,
                                               @RequestParam(required = false) String nombre) {
        return servicio.catalogo(usuario.getTokenValue(), nombre);
    }
}

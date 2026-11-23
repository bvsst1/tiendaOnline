package cl.duoc.tienda.demo.controller;

import cl.duoc.tienda.demo.service.EstadoService;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class EstadoController {
    private final EstadoService servicio;

    public EstadoController(EstadoService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/api/estado")
    public Map<String, String> obtenerEstado() {
        return servicio.consultar();
    }
}

package cl.duoc.tienda.demo.service;

import java.util.Map;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

@Service
public class EstadoService {
    private final String nombre;

    public EstadoService(Environment entorno) {
        this.nombre = entorno.getRequiredProperty("spring.application.name");
    }

    public Map<String, String> consultar() {
        return Map.of("servicio", nombre, "estado", "activo");
    }
}

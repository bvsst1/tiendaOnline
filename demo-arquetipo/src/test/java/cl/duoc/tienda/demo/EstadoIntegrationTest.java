package cl.duoc.tienda.demo;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class EstadoIntegrationTest {
    @Autowired
    private TestRestTemplate cliente;

    @Test
    void entregaElEstadoDelProyectoGenerado() {
        var respuesta = cliente.getForEntity("/api/estado", Map.class);
        assertThat(respuesta.getStatusCode().value()).isEqualTo(200);
        assertThat((Map<?, ?>) respuesta.getBody()).isEqualTo(
                Map.of("servicio", "demo-arquetipo", "estado", "activo"));
    }
}

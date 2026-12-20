package cl.duoc.tienda.pedidos.service;

import cl.duoc.tienda.pedidos.dto.PedidoRequest;
import cl.duoc.tienda.pedidos.model.Pedido;
import cl.duoc.tienda.pedidos.repository.PedidoRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class PedidoServiceTest {
    private static final String API = "http://productos.test/api/productos";
    private static final String TOKEN = "token-prueba";
    private static final String CATALOGO = """
            [{"id":1,"nombre":"Mouse","precio":1000,"stock":3},
             {"id":2,"nombre":"Teclado","precio":2000,"stock":2}]
            """;

    private PedidoRepository pedidos;
    private MockRestServiceServer catalogo;
    private PedidoService servicio;

    @BeforeEach
    void preparar() {
        pedidos = mock(PedidoRepository.class);
        var cliente = RestClient.builder().baseUrl("http://productos.test");
        catalogo = MockRestServiceServer.bindTo(cliente).build();
        servicio = new PedidoService(pedidos, cliente.build());
    }

    @AfterEach
    void verificarConsulta() {
        catalogo.verify();
    }

    @Test
    void calculaElTotalConLosPreciosDelCatalogo() {
        responderCatalogo();
        when(pedidos.save(any(Pedido.class))).thenAnswer(invocacion -> invocacion.getArgument(0));
        var resultado = servicio.confirmar(7L, TOKEN, new PedidoRequest(List.of(
                linea(1L, 3, "1000.00"), linea(2L, 1, "2000")
        )));

        assertThat(resultado.clienteId()).isEqualTo(7L);
        assertThat(resultado.total()).isEqualByComparingTo("5000");
        assertThat(resultado.lineas()).hasSize(2);
        assertThat(resultado.lineas().get(0).getNombre()).isEqualTo("Mouse");
        assertThat(resultado.lineas().get(0).getCantidad()).isEqualTo(3);
    }

    @ParameterizedTest
    @CsvSource({
            "1, 4, 1000, El stock cambió",
            "99, 1, 1000, El stock cambió",
            "1, 1, 900, El precio cambió"
    })
    void noGuardaPedidosConStockOPrecioIncorrecto(long id, int cantidad, String precio, String mensaje) {
        responderCatalogo();

        assertThatExceptionOfType(ResponseStatusException.class)
                .isThrownBy(() -> servicio.confirmar(7L, TOKEN, new PedidoRequest(List.of(linea(id, cantidad, precio)))))
                .satisfies(error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.CONFLICT))
                .withMessageContaining(mensaje);
        verifyNoInteractions(pedidos);
    }

    @Test
    void rechazaUnProductoRepetido() {
        responderCatalogo();
        var item = linea(1L, 1, "1000");

        assertThatExceptionOfType(ResponseStatusException.class)
                .isThrownBy(() -> servicio.confirmar(7L, TOKEN, new PedidoRequest(List.of(item, item))))
                .satisfies(error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(pedidos);
    }

    @ParameterizedTest
    @CsvSource({"503", "204"})
    void devuelveErrorSiElCatalogoNoRespondeConProductos(int codigo) {
        catalogo.expect(requestTo(API)).andRespond(withStatus(HttpStatus.valueOf(codigo)));

        assertThatExceptionOfType(ResponseStatusException.class)
                .isThrownBy(() -> servicio.catalogo(TOKEN, null))
                .satisfies(error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void enviaElFiltroYElTokenAlCatalogo() {
        catalogo.expect(requestTo(API + "?nombre=Mouse%20USB"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + TOKEN))
                .andRespond(withSuccess(CATALOGO, MediaType.APPLICATION_JSON));

        assertThat(servicio.catalogo(TOKEN, "Mouse USB")).extracting(PedidoService.Producto::nombre)
                .containsExactly("Mouse", "Teclado");
    }

    private void responderCatalogo() {
        catalogo.expect(requestTo(API)).andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + TOKEN))
                .andRespond(withSuccess(CATALOGO, MediaType.APPLICATION_JSON));
    }

    private PedidoRequest.Item linea(long id, int cantidad, String precio) {
        return new PedidoRequest.Item(id, cantidad, new BigDecimal(precio));
    }
}

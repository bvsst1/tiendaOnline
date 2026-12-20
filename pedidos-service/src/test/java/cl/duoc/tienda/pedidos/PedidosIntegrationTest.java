package cl.duoc.tienda.pedidos;

import cl.duoc.tienda.pedidos.model.EstadoPedido;
import cl.duoc.tienda.pedidos.repository.PedidoRepository;
import cl.duoc.tienda.pedidos.service.PedidoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PedidosIntegrationTest {
    private static final String PEDIDOS = "/api/pedidos";
    private static final String COMPRA = """
            {"lineas":[{"productoId":1,"cantidad":2,"precio":9990}]}
            """;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired PedidoRepository repositorio;
    @Autowired SecretKey claveDePruebas;
    @MockitoSpyBean PedidoService servicio;

    private String cliente;
    private String otroCliente;
    private String administrador;

    @BeforeEach
    void preparar() {
        repositorio.deleteAll();
        cliente = token("CLIENTE", "11", "tienda-api");
        otroCliente = token("CLIENTE", "22", "tienda-api");
        administrador = token("ADMINISTRADOR", "1", "tienda-api");
        var mouse = new PedidoService.Producto(1L, "Mouse USB", "Mouse óptico", "Accesorios",
                new BigDecimal("9990"), 10);
        doReturn(List.of(mouse)).when(servicio).catalogo(anyString(), nullable(String.class));
    }

    @Test
    void creaConsultaCancelaYEliminaUnPedido() throws Exception {
        long id = confirmarPedido(cliente);
        String pedido = PEDIDOS + "/" + id;
        assertThat(repositorio.findById(id).orElseThrow().getTotal()).isEqualByComparingTo("19980");

        mvc.perform(get(pedido).header("Authorization", cliente))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lineas[0].nombre").value("Mouse USB"))
                .andExpect(jsonPath("$.lineas[0].cantidad").value(2));
        mvc.perform(delete(pedido).header("Authorization", administrador))
                .andExpect(status().isConflict());
        mvc.perform(put(pedido + "/cancelar").header("Authorization", cliente))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("CANCELADO"));
        assertThat(repositorio.findById(id).orElseThrow().getEstado()).isEqualTo(EstadoPedido.CANCELADO);
        mvc.perform(delete(pedido).header("Authorization", administrador))
                .andExpect(status().isNoContent());
        mvc.perform(get(pedido).header("Authorization", cliente)).andExpect(status().isNotFound());
    }

    @Test
    void cadaClienteVeSusPedidosYElAdministradorVeTodos() throws Exception {
        long id = confirmarPedido(cliente);
        confirmarPedido(otroCliente);

        mvc.perform(get(PEDIDOS).header("Authorization", cliente))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].clienteId").value(11));
        mvc.perform(get(PEDIDOS).header("Authorization", administrador))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get(PEDIDOS + "/" + id).header("Authorization", otroCliente))
                .andExpect(status().isNotFound());
        mvc.perform(put(PEDIDOS + "/" + id + "/cancelar").header("Authorization", otroCliente))
                .andExpect(status().isNotFound());
        mvc.perform(delete(PEDIDOS + "/" + id).header("Authorization", cliente))
                .andExpect(status().isForbidden());
    }

    @Test
    void protegeElCatalogoYValidaLasLineasDelPedido() throws Exception {
        mvc.perform(get("/api/catalogo")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/catalogo").header("Authorization", token("CLIENTE", "11", "otra-api")))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/catalogo").param("nombre", "Mouse").header("Authorization", cliente))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].nombre").value("Mouse USB"));
        mvc.perform(post(PEDIDOS).header("Authorization", administrador)
                        .contentType(MediaType.APPLICATION_JSON).content(COMPRA))
                .andExpect(status().isForbidden());
        mvc.perform(post(PEDIDOS).header("Authorization", cliente)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"lineas\":[]}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.mensaje").exists());
        assertThat(repositorio.count()).isZero();
    }

    private long confirmarPedido(String autorizacion) throws Exception {
        var respuesta = mvc.perform(post(PEDIDOS).header("Authorization", autorizacion)
                        .contentType(MediaType.APPLICATION_JSON).content(COMPRA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("CONFIRMADO"))
                .andReturn().getResponse();
        long id = mapper.readTree(respuesta.getContentAsString()).get("id").asLong();
        assertThat(respuesta.getHeader("Location")).isEqualTo(PEDIDOS + "/" + id);
        return id;
    }

    private String token(String rol, String usuario, String audiencia) {
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(claveDePruebas));
        var ahora = Instant.now();
        var claims = JwtClaimsSet.builder().issuer("tienda-usuarios").audience(List.of(audiencia))
                .subject(usuario).issuedAt(ahora).expiresAt(ahora.plusSeconds(300)).claim("rol", rol).build();
        var cabecera = JwsHeader.with(MacAlgorithm.HS256).build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(cabecera, claims)).getTokenValue();
    }
}

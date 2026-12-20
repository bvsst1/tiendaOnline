package cl.duoc.tienda.pedidos.service;

import cl.duoc.tienda.pedidos.dto.PedidoRequest;
import cl.duoc.tienda.pedidos.dto.PedidoResponse;
import cl.duoc.tienda.pedidos.model.EstadoPedido;
import cl.duoc.tienda.pedidos.model.LineaPedido;
import cl.duoc.tienda.pedidos.model.Pedido;
import cl.duoc.tienda.pedidos.repository.PedidoRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PedidoService {
    private final PedidoRepository pedidos;
    private final RestClient productos;

    @Autowired
    public PedidoService(PedidoRepository pedidos, @Value("${tienda.productos.url}") String url) {
        this(pedidos, clienteDeProductos(url));
    }

    PedidoService(PedidoRepository pedidos, RestClient productos) {
        this.pedidos = pedidos;
        this.productos = productos;
    }

    private static RestClient clienteDeProductos(String url) {
        var conexion = new SimpleClientHttpRequestFactory();
        conexion.setConnectTimeout(Duration.ofSeconds(3));
        conexion.setReadTimeout(Duration.ofSeconds(5));
        return RestClient.builder().baseUrl(url).requestFactory(conexion).build();
    }

    public PedidoResponse confirmar(Long cliente, String token, PedidoRequest solicitud) {
        var catalogo = catalogo(token, null).stream().collect(Collectors.toMap(Producto::id, Function.identity()));
        var identificadores = new HashSet<Long>();
        var lineas = new ArrayList<LineaPedido>();
        BigDecimal total = BigDecimal.ZERO;
        for (var item : solicitud.lineas()) {
            if (!identificadores.add(item.productoId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El pedido tiene un producto repetido");
            }
            var producto = catalogo.get(item.productoId());
            if (producto == null || producto.stock() < item.cantidad()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "El stock cambió. Revisa tu carrito");
            }
            if (producto.precio().compareTo(item.precio()) != 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "El precio cambió. Vuelve a agregar el producto al carrito");
            }
            lineas.add(new LineaPedido(producto.id(), producto.nombre(), item.cantidad(), producto.precio()));
            total = total.add(producto.precio().multiply(BigDecimal.valueOf(item.cantidad())));
        }
        return PedidoResponse.desde(pedidos.save(new Pedido(cliente, lineas, total)));
    }

    @Transactional(readOnly = true)
    public List<PedidoResponse> listar(Long cliente, boolean admin) {
        var lista = admin ? pedidos.findAll(Sort.by(Sort.Direction.DESC, "id"))
                : pedidos.findAllByClienteIdOrderByIdDesc(cliente);
        return lista.stream().map(PedidoResponse::desde).toList();
    }

    @Transactional(readOnly = true)
    public PedidoResponse obtener(Long id, Long cliente, boolean admin) {
        var pedido = pedidos.findById(id).orElseThrow(this::noExiste);
        comprobarAcceso(pedido, cliente, admin);
        return PedidoResponse.desde(pedido);
    }

    @Transactional
    public PedidoResponse cancelar(Long id, Long cliente, boolean admin) {
        var pedido = pedidos.buscarParaEditar(id).orElseThrow(this::noExiste);
        comprobarAcceso(pedido, cliente, admin);
        pedido.cancelar();
        return PedidoResponse.desde(pedido);
    }

    @Transactional
    public void eliminar(Long id) {
        var pedido = pedidos.buscarParaEditar(id).orElseThrow(this::noExiste);
        if (pedido.getEstado() != EstadoPedido.CANCELADO) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Primero cancela el pedido");
        }
        pedidos.delete(pedido);
    }

    public List<Producto> catalogo(String token, String nombre) {
        try {
            var respuesta = productos.get().uri(builder -> builder.path("/api/productos")
                            .queryParamIfPresent("nombre", Optional.ofNullable(nombre)).build())
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve().body(Producto[].class);
            if (respuesta != null) return List.of(respuesta);
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo consultar el catálogo", ex);
        }
        throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo consultar el catálogo");
    }

    private void comprobarAcceso(Pedido pedido, Long cliente, boolean admin) {
        if (!admin && !pedido.getClienteId().equals(cliente)) throw noExiste();
    }

    private ResponseStatusException noExiste() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "El pedido no existe");
    }

    public record Producto(Long id, String nombre, String descripcion, String categoria, BigDecimal precio, int stock) {}
}

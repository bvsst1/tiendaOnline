package cl.duoc.tienda.pedidos.dto;

import cl.duoc.tienda.pedidos.model.EstadoPedido;
import cl.duoc.tienda.pedidos.model.LineaPedido;
import cl.duoc.tienda.pedidos.model.Pedido;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record PedidoResponse(Long id, Long clienteId, Instant fecha, EstadoPedido estado,
                             BigDecimal total, List<LineaPedido> lineas) {
    public static PedidoResponse desde(Pedido pedido) {
        return new PedidoResponse(pedido.getId(), pedido.getClienteId(), pedido.getFecha(),
                pedido.getEstado(), pedido.getTotal(), List.copyOf(pedido.getLineas()));
    }
}

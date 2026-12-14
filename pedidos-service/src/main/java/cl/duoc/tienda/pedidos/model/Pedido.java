package cl.duoc.tienda.pedidos.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pedidos")
public class Pedido {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "pedido_seq")
    @SequenceGenerator(name = "pedido_seq", sequenceName = "pedidos_seq", allocationSize = 1)
    private Long id;
    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;
    @Column(nullable = false)
    private Instant fecha;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoPedido estado;
    @Column(nullable = false, precision = 24, scale = 2)
    private BigDecimal total;

    @ElementCollection
    @CollectionTable(name = "pedido_lineas", joinColumns = @JoinColumn(name = "pedido_id"))
    @OrderColumn(name = "posicion")
    private List<LineaPedido> lineas = new ArrayList<>();

    protected Pedido() {}

    public Pedido(Long clienteId, List<LineaPedido> lineas, BigDecimal total) {
        this.clienteId = clienteId;
        this.lineas.addAll(lineas);
        this.total = total;
        this.fecha = Instant.now();
        this.estado = EstadoPedido.CONFIRMADO;
    }

    public Long getId() { return id; }
    public Long getClienteId() { return clienteId; }
    public Instant getFecha() { return fecha; }
    public EstadoPedido getEstado() { return estado; }
    public BigDecimal getTotal() { return total; }
    public List<LineaPedido> getLineas() { return lineas; }

    public void cancelar() { estado = EstadoPedido.CANCELADO; }
}

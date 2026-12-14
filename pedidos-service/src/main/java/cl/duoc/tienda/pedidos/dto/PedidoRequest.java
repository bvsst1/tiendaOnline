package cl.duoc.tienda.pedidos.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record PedidoRequest(@NotEmpty @Size(max = 50) List<@NotNull @Valid Item> lineas) {
    public record Item(
            @NotNull @Positive Long productoId,
            @NotNull @Positive Integer cantidad,
            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal precio
    ) {}
}

package cl.duoc.tienda.usuarios.dto;

import java.time.Instant;

public record CodigoRecuperacionResponse(String codigo, Instant expira) {}

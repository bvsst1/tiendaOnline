package cl.duoc.tienda.usuarios.dto;

import jakarta.validation.constraints.*;

public record PerfilRequest(
        @NotBlank @Size(max = 100) String nombre,
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Size(max = 64) String passwordActual
) {}

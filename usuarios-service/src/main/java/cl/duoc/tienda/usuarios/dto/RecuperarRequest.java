package cl.duoc.tienda.usuarios.dto;

import jakarta.validation.constraints.*;

public record RecuperarRequest(
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{32}") String codigo,
        @ClaveNueva String password
) {}

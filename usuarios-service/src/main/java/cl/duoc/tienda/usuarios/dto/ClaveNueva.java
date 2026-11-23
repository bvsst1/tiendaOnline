package cl.duoc.tienda.usuarios.dto;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.lang.annotation.*;

@Documented
@Constraint(validatedBy = {})
@NotBlank
@Pattern(regexp = "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])[\\x21-\\x7E]{8,64}")
@jakarta.validation.ReportAsSingleViolation
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface ClaveNueva {
    String message() default "Usa de 8 a 64 caracteres sin espacios, con mayúscula, minúscula, número y símbolo";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}

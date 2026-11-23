package cl.duoc.tienda.usuarios.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "usuarios")
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "usuarios_seq_gen")
    @SequenceGenerator(name = "usuarios_seq_gen", sequenceName = "usuarios_seq", allocationSize = 1)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Rol rol;

    @Column(name = "recuperacion_hash", length = 64)
    private String recuperacionHash;

    @Column(name = "recuperacion_expira")
    private Instant recuperacionExpira;

    public void prepararRecuperacion(String hash, Instant expira) {
        recuperacionHash = hash;
        recuperacionExpira = expira;
    }

    public String getRecuperacionHash() { return recuperacionHash; }
    public Instant getRecuperacionExpira() { return recuperacionExpira; }

    public void invalidarRecuperacion() {
        recuperacionHash = null;
        recuperacionExpira = null;
    }

    public Long getId() { return id; }
    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public Rol getRol() { return rol; }
    public void setRol(Rol rol) { this.rol = rol; }
}

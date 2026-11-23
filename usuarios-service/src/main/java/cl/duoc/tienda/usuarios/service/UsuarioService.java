package cl.duoc.tienda.usuarios.service;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.HexFormat;
import java.util.Base64;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import cl.duoc.tienda.usuarios.dto.*;
import cl.duoc.tienda.usuarios.exception.*;
import cl.duoc.tienda.usuarios.model.*;
import cl.duoc.tienda.usuarios.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class UsuarioService {
    private static final Logger log = LoggerFactory.getLogger(UsuarioService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private final UsuarioRepository repository;
    private final PasswordEncoder encoder;

    public UsuarioService(UsuarioRepository repository, PasswordEncoder encoder) {
        this.repository = repository;
        this.encoder = encoder;
    }

    public UsuarioResponse registrar(RegistroRequest solicitud) {
        String email = normalizarEmail(solicitud.email());
        if (repository.existsByEmail(email)) {
            throw new ConflictoException("El correo ya está registrado");
        }
        Usuario usuario = new Usuario();
        usuario.setNombre(solicitud.nombre().strip());
        usuario.setEmail(email);
        usuario.setPasswordHash(encoder.encode(solicitud.password()));
        // El registro público no permite elegir privilegios de administración.
        usuario.setRol(Rol.CLIENTE);
        repository.saveAndFlush(usuario);
        log.info("Usuario creado id={}", usuario.getId());
        return UsuarioResponse.desde(usuario);
    }

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        return repository.findAll(org.springframework.data.domain.Sort.by("id"))
                .stream().map(UsuarioResponse::desde).toList();
    }

    @Transactional(readOnly = true)
    public UsuarioResponse obtener(Long id) {
        return UsuarioResponse.desde(buscar(id));
    }

    public UsuarioResponse actualizar(Long id, UsuarioUpdateRequest solicitud) {
        Usuario usuario = bloquear(id);
        actualizarDatos(usuario, solicitud.nombre(), solicitud.email());
        usuario.setRol(solicitud.rol());
        if (solicitud.password() != null) {
            usuario.setPasswordHash(encoder.encode(solicitud.password()));
        }
        usuario.invalidarRecuperacion();
        repository.saveAndFlush(usuario);
        log.info("Usuario actualizado id={}", id);
        return UsuarioResponse.desde(usuario);
    }

    public UsuarioResponse modificarPerfil(Long id, PerfilRequest solicitud) {
        Usuario usuario = bloquear(id);
        if (!encoder.matches(solicitud.passwordActual(), usuario.getPasswordHash())) {
            throw new CredencialesInvalidasException();
        }
        actualizarDatos(usuario, solicitud.nombre(), solicitud.email());
        usuario.invalidarRecuperacion();
        repository.saveAndFlush(usuario);
        return UsuarioResponse.desde(usuario);
    }

    public Optional<CodigoRecuperacionResponse> emitirCodigo(Long id, Long emisorId) {
        Usuario usuario = bloquear(id);
        if (usuario.getRol() == Rol.ADMINISTRADOR && !id.equals(emisorId)) {
            return Optional.empty();
        }
        byte[] secreto = new byte[24];
        RANDOM.nextBytes(secreto);
        String codigo = Base64.getUrlEncoder().withoutPadding().encodeToString(secreto);
        Instant expira = Instant.now().plus(15, ChronoUnit.MINUTES);
        usuario.prepararRecuperacion(hashCodigo(codigo), expira);
        return Optional.of(new CodigoRecuperacionResponse(codigo, expira));
    }

    public void recuperar(RecuperarRequest solicitud) {
        Usuario usuario = repository.bloquearPorEmail(normalizarEmail(solicitud.email()))
                .orElseThrow(RecuperacionInvalidaException::new);
        if (usuario.getRecuperacionHash() == null || !Instant.now().isBefore(usuario.getRecuperacionExpira())
                || !MessageDigest.isEqual(usuario.getRecuperacionHash().getBytes(StandardCharsets.US_ASCII),
                        hashCodigo(solicitud.codigo()).getBytes(StandardCharsets.US_ASCII))) {
            throw new RecuperacionInvalidaException();
        }
        usuario.setPasswordHash(encoder.encode(solicitud.password()));
        usuario.invalidarRecuperacion();
    }

    private void actualizarDatos(Usuario usuario, String nombre, String correo) {
        String email = normalizarEmail(correo);
        if (repository.existsByEmailAndIdNot(email, usuario.getId())) {
            throw new ConflictoException("El correo ya está registrado");
        }
        usuario.setNombre(nombre.strip());
        usuario.setEmail(email);
    }

    private static String hashCodigo(String codigo) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(codigo.getBytes(StandardCharsets.US_ASCII)));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 no está disponible", ex);
        }
    }

    public void eliminar(Long id) {
        repository.delete(buscar(id));
        log.info("Usuario eliminado id={}", id);
    }

    @Transactional(readOnly = true)
    public Usuario autenticar(LoginRequest solicitud) {
        Usuario usuario = repository.findByEmail(normalizarEmail(solicitud.email()))
                .orElseThrow(CredencialesInvalidasException::new);
        if (!encoder.matches(solicitud.password(), usuario.getPasswordHash())) {
            throw new CredencialesInvalidasException();
        }
        return usuario;
    }

    private Usuario buscar(Long id) {
        return repository.findById(id).orElseThrow(
                () -> new RecursoNoEncontradoException("No existe el usuario con ID " + id));
    }

    private Usuario bloquear(Long id) {
        return repository.bloquearPorId(id).orElseThrow(
                () -> new RecursoNoEncontradoException("No existe el usuario con ID " + id));
    }

    private String normalizarEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}

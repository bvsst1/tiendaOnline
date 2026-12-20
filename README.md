# Tienda en línea de accesorios de computación

Evaluación Final Transversal de Desarrollo Full Stack III. La tienda integra Angular, tres servicios Spring Boot y Oracle Free local. Se ejecuta con Docker Compose en el equipo, siguiendo la indicación del profesor para la EFT.

## Ejecutar con Docker Desktop

1. Abre Docker Desktop con contenedores Linux.
2. Desde la raíz del repositorio, ejecuta estos comandos en PowerShell.

```powershell
.\scripts\Inicializar-Oracle.ps1
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

El primer comando prepara `.env`, inicia Oracle, verifica que `FREEPDB1` esté disponible y prepara los tres esquemas. Conserva `.env` y el volumen para seguir usando las mismas claves y los mismos datos.

| Componente | Acceso local |
| --- | --- |
| Angular | http://127.0.0.1:8080 |
| API de usuarios | http://127.0.0.1:8081 |
| API de productos | http://127.0.0.1:8082 |
| API comercial | http://127.0.0.1:8083 |
| Oracle | localhost:1521/FREEPDB1 |

Nginx entrega Angular y enruta `/api/auth` y `/api/usuarios` a usuarios, `/api/productos` a administración de productos, y `/api/catalogo` y `/api/pedidos` al servicio comercial. Spring Boot usa la red de Compose para llegar a Oracle. Para diagnosticar el arranque, usa `docker compose logs --tail=100`. Para detener la tienda y conservar sus datos, usa `docker compose stop`.

## Flujos de la tienda

- **Cliente**. Se registra e inicia sesión para consultar el catálogo, modificar su perfil con la contraseña actual y confirmar una compra simulada. El servicio comercial verifica el stock y el precio actuales, guarda el pedido en Oracle y devuelve su número y total. El cliente puede consultar y cancelar sus pedidos.
- **Administrador**. Crea, edita y elimina productos. También emite códigos de recuperación desde **Administración → Recuperación de cuentas**.
- **Recuperación**. El administrador entrega el código a la persona que acreditó la cuenta. En **Olvidé mi contraseña**, la persona ingresa su correo, el código y la nueva contraseña. El código vence en 15 minutos y se consume al cambiar la contraseña.
- **Angular**. La cuadrícula Bootstrap ocupa 12, 6 o 4 columnas por tarjeta según el ancho. El servicio `Tienda` implementa el patrón Fachada. Encapsula HTTP, sesión y operaciones de catálogo, carrito y cuenta para que los componentes se ocupen de la interacción. Los productos, usuarios y artículos del carrito se manejan con listas en Angular. Los dos primeros se cargan desde las API.
- **Contraseñas nuevas**. Entre 8 y 64 caracteres, una mayúscula, una minúscula, un número y un símbolo. Angular y Spring Boot validan la política en registro y recuperación.

## Demostrar el arquetipo Maven

Con Java 17 o compatible configurado, instala el arquetipo con el wrapper y genera un segundo proyecto en una carpeta sin POM propio.

```powershell
.\mvnw.cmd -f arquetipo-spring/pom.xml install
$wrapperTienda = Join-Path (Get-Location) 'mvnw.cmd'
$carpetaDemo = Join-Path (Get-Location) 'arquetipo-spring/target/generacion'
New-Item -ItemType Directory -Force -Path $carpetaDemo | Out-Null
Push-Location $carpetaDemo
try {
    & $wrapperTienda org.apache.maven.plugins:maven-archetype-plugin:3.4.0:generate '-DarchetypeCatalog=local' '-DarchetypeGroupId=cl.duoc.tienda' '-DarchetypeArtifactId=microservicio-archetype' '-DarchetypeVersion=1.0.0' '-DgroupId=cl.duoc.tienda' '-DartifactId=demo-s5' '-Dversion=1.0.0' '-Dpackage=cl.duoc.tienda.demo' '-DinteractiveMode=false'
    & $wrapperTienda -f demo-s5/pom.xml verify
} finally {
    Pop-Location
}
```

El código generado incluye `controller` y `service`, un endpoint de estado y una prueba de integración. La entrega contiene una copia generada en `demo-arquetipo/`. Para mostrarla en vivo, ejecuta `.\mvnw.cmd -f demo-arquetipo/pom.xml spring-boot:run '-Dspring-boot.run.arguments=--server.port=8084'` y consulta `GET http://127.0.0.1:8084/api/estado`. `pedidos-service` se generó con este arquetipo y se amplió con el catálogo y la compra simulada. Los servicios de usuarios y de administración de productos conservan las capas que veníamos usando. Si quieres ejecutar el proyecto de muestra mientras Docker está activo, usa otro puerto.

## Pruebas y cobertura con SonarQube

Desde la carpeta `frontend`, ejecuta las pruebas de Angular con Chrome local.

```powershell
npm ci
npm test
```

Karma deja `coverage/index.html` y `coverage/lcov.info`. Inicia SonarQube local en `http://localhost:9000` y usa un token con permiso para analizar el proyecto `tienda-semana-9-frontend`. Ejecuta lo siguiente en la misma carpeta.

```powershell
$env:SONAR_HOST_URL = 'http://localhost:9000'
$env:SONAR_TOKEN = Read-Host 'Token de SonarQube' -MaskInput
npm run sonar
Remove-Item Env:SONAR_TOKEN
```

Abre **Tienda Semana 9 - Angular** y revisa **Overall Code → Coverage**. SonarQube importa el LCOV generado por Karma.

Si el scanner no puede iniciar su Java descargado en Windows, indica el Java 21 o 25 instalado con `npm run sonar -- '-Dsonar.scanner.skipJreProvisioning=true' '-Dsonar.scanner.javaExePath=C:\ruta\a\java.exe'`.

Para el backend, usa Java 21 o 25 y ejecuta desde la raíz. JaCoCo genera `target/site/jacoco/jacoco.xml` y un informe HTML en cada microservicio. Las pruebas Java usan H2 y respuestas simuladas de las dependencias. Oracle se usa al ejecutar la tienda con Docker.

```powershell
.\mvnw.cmd clean verify -Pcobertura
$env:SONAR_HOST_URL = 'http://localhost:9000'
$env:SONAR_TOKEN = Read-Host 'Token de SonarQube para el backend' -MaskInput
.\mvnw.cmd -Pcobertura verify org.sonarsource.scanner.maven:sonar-maven-plugin:5.5.0.6356:sonar '-Dsonar.projectKey=tienda-semana-9-backend' '-Dsonar.scanner.skipJreProvisioning=true'
Remove-Item Env:SONAR_TOKEN
```

En **Tienda Semana 9 - Backend**, revisa la cobertura general de los tres módulos. La EFT pide al menos **80 % en Angular y 80 % en el backend**. El ZIP incluye ambos resultados en `evidencias`.

## Presentación en Kaltura

Graba un video de **10 a 15 minutos** y muestra estos pasos con la tienda en marcha.

1. Muestra la rama Git, el patrón Fachada en `tienda.ts` y el arquetipo Maven. Explica qué API atiende cada servicio.
2. Muestra `docker compose ps` y el catálogo en tres tamaños de pantalla. Como cliente, busca un producto, simula la compra y abre **Mis pedidos**. Muestra las pantallas de registro, recuperación y perfil.
3. Como administrador, crea o edita un producto, verifica el cambio desde el catálogo y muestra los permisos. En Postman puedes usar las colecciones de Semana 2, 5 y 8. El pedido confirmado queda en Oracle y se puede consultar de nuevo tras reiniciar el servicio comercial.
4. Muestra la ejecución de `npm test` y `.\mvnw.cmd verify -Pcobertura`. Abre **Overall Code → Coverage** en los dos proyectos de SonarQube. Adjunta en el AVA el ZIP, el enlace de la rama Git y la grabación.

## Ejecución alternativa de los backends

### Organización

- `usuarios-service`: usuarios, contraseñas y emisión de tokens. Puerto 8081.
- `productos-service`: administración de productos. Puerto 8082.
- `pedidos-service`: catálogo, búsqueda, compra simulada y pedidos. Puerto 8083.
- `database`: creación de esquemas, tablas, secuencias y datos iniciales.
- `postman`: colecciones para el CRUD de Semana 2 y los flujos de Semana 5.
- `scripts`: preparación de Oracle y ejecución.

Cada servicio tiene sus propias capas Controller, Service, Repository, Entity y DTO. Cada uno tiene su propio esquema Oracle. El servicio de productos comprueba la firma del token emitido por usuarios; no consulta las tablas de usuarios.

El proyecto padre permite compilar los tres servicios con un comando. Cada uno se ejecuta desde su propio archivo JAR.

## Herramientas

- Java 17 o posterior compatible con Spring Boot 3.5.7. La compilación genera bytecode Java 17.
- VS Code con Extension Pack for Java y, opcionalmente, Spring Boot Extension Pack.
- Maven Wrapper incluido; la primera ejecución necesita internet.
- Docker Desktop con contenedores Linux para la instalación local de Oracle Free.
- SQL Developer para consultar Oracle y Postman para probar las API.

## Preparar Oracle local

Abre esta carpeta en VS Code y ejecuta en PowerShell:

```powershell
.\scripts\Inicializar-Oracle.ps1
```

Docker Desktop debe estar iniciado. La primera vez se descarga la imagen oficial de Oracle Free 23ai Lite, versión 23.9.0.0. Puede tardar varios minutos; el script espera hasta quince minutos. Genera claves aleatorias en `.env`, levanta Oracle, crea el espacio USERS si falta y prepara dos esquemas con datos iniciales. No borra tablas al ejecutarlo nuevamente.

Oracle queda accesible solo desde el equipo en `localhost:1521/FREEPDB1`. Los datos persisten en un volumen Docker. Para detenerlo:

```powershell
docker compose stop oracle
```

Para volver a iniciarlo:

```powershell
docker compose start oracle
```

No elimines el volumen si quieres conservar los datos. No borres `.env`: contiene las claves de los esquemas ya creados. Cambiar el archivo no cambia automáticamente las contraseñas en Oracle.

Si ya tienes otra instancia Oracle, usa `.env.example` como referencia. Para crear los esquemas, ejecuta `00_crear_esquemas.sql` con SYSTEM dentro de la base conectable. En esquemas nuevos, ejecuta `01_usuarios.sql` con TIENDA_USUARIOS y `02_productos.sql` con TIENDA_PRODUCTOS. Aplica `04_recuperacion.sql` con TIENDA_USUARIOS, `05_catalogo_utf8.sql` con TIENDA_PRODUCTOS y `06_pedidos.sql` con TIENDA_PEDIDOS.

## Conectar SQL Developer

Crea estas dos conexiones de tipo Básico:

| Campo | Usuarios | Productos |
|---|---|---|
| Nombre de conexión | Tienda Usuarios | Tienda Productos |
| Usuario | TIENDA_USUARIOS | TIENDA_PRODUCTOS |
| Contraseña | Valor de USUARIOS_DB_PASSWORD en .env | Valor de PRODUCTOS_DB_PASSWORD en .env |
| Host | localhost | localhost |
| Puerto | 1521 | 1521 |
| Nombre de servicio | FREEPDB1 | FREEPDB1 |

Selecciona **Nombre del servicio**, no SID. Pulsa Probar y luego Conectar. Las contraseñas Oracle son diferentes de las contraseñas de las cuentas de la aplicación.

## Compilar y ejecutar

Configura JAVA_HOME con la carpeta de tu JDK. Si usas el Java encontrado en este equipo:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
.\mvnw.cmd clean verify
```

Las pruebas automáticas usan H2 en modo Oracle, únicamente en el classpath de pruebas. No reemplazan la verificación contra Oracle. La ejecución normal requiere Oracle y valida las tablas existentes; Hibernate no crea ni borra el esquema.

En una terminal:

```powershell
.\scripts\Iniciar-Servicio.ps1 -Servicio usuarios
```

En una segunda terminal:

```powershell
.\scripts\Iniciar-Servicio.ps1 -Servicio productos
```

Los scripts cargan las variables de `.env` en su proceso. Spring Boot no lee ese archivo automáticamente si se inicia desde otro comando.

## Cuentas de demostración

| Correo | Rol |
|---|---|
| admin@tienda.cl | ADMINISTRADOR |
| cliente@tienda.cl | CLIENTE |
| diego@tienda.cl | CLIENTE |

Las tres cuentas ficticias usan `DemoTienda2026!`. La base guarda hashes BCrypt, no contraseñas en texto plano. Son datos públicos de demostración local.

El registro público siempre crea un CLIENTE. Solo un administrador puede cambiar roles mediante la actualización de usuarios. El primer administrador proviene del script SQL.

## Autenticación y permisos

1. Envía correo y contraseña a `POST /api/auth/login`.
2. Copia el campo `token` de la respuesta.
3. En Postman selecciona Authorization, Bearer Token y pega el token.
4. Usa el mismo token en los dos servicios.

Los tokens duran 15 minutos. Si cambias un rol o eliminas una cuenta, un token ya emitido puede seguir siendo válido hasta que expire. Para esta entrega se utiliza autenticación sin sesiones y no se implementó revocación inmediata. Las pruebas de permisos deben usar tokens nuevos después de cambiar roles.

La clave de firma tiene que ser la misma en ambas aplicaciones y debe quedar fuera de Git. Este proyecto está preparado para demostración local; si se publica en una red debe utilizar HTTPS.

## Endpoints

| Servicio | Método y ruta | Permiso |
|---|---|---|
| Usuarios | POST /api/auth/registro | Público, crea cliente |
| Usuarios | POST /api/auth/login | Público |
| Usuarios | GET /api/usuarios/me | Cuenta autenticada |
| Usuarios | GET /api/usuarios | Administrador |
| Usuarios | GET /api/usuarios/{id} | Administrador |
| Usuarios | POST /api/usuarios | Administrador, crea cliente |
| Usuarios | PUT /api/usuarios/{id} | Administrador |
| Usuarios | DELETE /api/usuarios/{id} | Administrador |
| Productos | GET /api/productos | Cliente o administrador |
| Productos | GET /api/productos?nombre=mouse | Cliente o administrador |
| Productos | GET /api/productos/{id} | Cliente o administrador |
| Productos | POST /api/productos | Administrador |
| Productos | PUT /api/productos/{id} | Administrador |
| Productos | DELETE /api/productos/{id} | Administrador |

PUT reemplaza los campos editables del recurso. En usuarios, la contraseña es opcional: si se omite, se conserva la actual. Para crear cuentas se aceptan contraseñas de 8 a 64 caracteres ASCII imprimibles sin espacios.

Los precios se expresan en pesos chilenos, con hasta dos decimales. El precio debe ser mayor que cero y el stock no puede ser negativo. Las categorías son un atributo del producto; no hay una tabla adicional de categorías.

Se responde 200 en consultas y actualizaciones, 201 al crear y 204 al eliminar sin cuerpo. Los errores previstos usan 400, 401, 403, 404 o 409 según la situación. Un 204 no devuelve JSON.

## Probar con Postman

Importa `postman/Tienda-Semana2.postman_collection.json`. Ejecuta la colección en orden con Collection Runner, usando los datos iniciales y ambos servicios encendidos. El login almacena automáticamente los tokens en variables de colección.

La colección comprueba operaciones exitosas, datos inválidos, correo duplicado, credenciales incorrectas, permisos y registros inexistentes. Crea registros temporales y los elimina al final. Si se interrumpe, pueden quedar esos registros; revisa Oracle antes de grabar. No exportes una colección con tokens reales almacenados.

Para demostrar persistencia, ejecuta las consultas de `database/03_verificar.sql` en la conexión correspondiente. Durante el video detente después de crear, actualizar y eliminar para mostrar los cambios en Oracle.

## Entrega

Ejecuta `scripts/Crear-Zip.ps1` para generar el comprimido con código, scripts SQL, Maven Wrapper y colección de Postman. El script excluye `.env`, tokens de configuración, cachés y carpetas target.

El repositorio es [bvsst1/tiendaOnline](https://github.com/bvsst1/tiendaOnline). Usa Git durante las modificaciones y mantén esa versión actualizada. El enlace Git y la grabación Kaltura deben adjuntarse en el AVA.

## Documentación consultada

- [Spring Boot 3.5 y requisitos de Java](https://docs.spring.io/spring-boot/3.5/system-requirements.html).
- [Validación de JWT con Spring Security](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html).
- [Oracle Free local en contenedores](https://docs.oracle.com/en/database/oracle/agent-memory/26.8/guide/run-locally.html).

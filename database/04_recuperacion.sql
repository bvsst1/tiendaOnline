-- Ejecutar conectado como TIENDA_USUARIOS después de 01_usuarios.sql.
WHENEVER SQLERROR EXIT SQL.SQLCODE
DECLARE
    cantidad NUMBER;
BEGIN
    SELECT COUNT(*) INTO cantidad FROM user_tab_columns
        WHERE table_name = 'USUARIOS' AND column_name = 'RECUPERACION_HASH';
    IF cantidad = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuarios ADD recuperacion_hash VARCHAR2(64 CHAR)';
    END IF;

    SELECT COUNT(*) INTO cantidad FROM user_tab_columns
        WHERE table_name = 'USUARIOS' AND column_name = 'RECUPERACION_EXPIRA';
    IF cantidad = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuarios ADD recuperacion_expira TIMESTAMP WITH TIME ZONE';
    END IF;
END;
/

-- Ejecutar en el esquema TIENDA_PEDIDOS.
WHENEVER SQLERROR EXIT SQL.SQLCODE
DECLARE
    cantidad NUMBER;
BEGIN
    SELECT COUNT(*) INTO cantidad FROM user_sequences WHERE sequence_name = 'PEDIDOS_SEQ';
    IF cantidad = 0 THEN
        EXECUTE IMMEDIATE 'CREATE SEQUENCE pedidos_seq START WITH 1 INCREMENT BY 1 NOCACHE';
    END IF;

    SELECT COUNT(*) INTO cantidad FROM user_tables WHERE table_name = 'PEDIDOS';
    IF cantidad = 0 THEN
        EXECUTE IMMEDIATE 'CREATE TABLE pedidos (
            id NUMBER(19,0) PRIMARY KEY,
            cliente_id NUMBER(19,0) NOT NULL,
            fecha TIMESTAMP WITH TIME ZONE NOT NULL,
            estado VARCHAR2(20 CHAR) NOT NULL CHECK (estado IN (''CONFIRMADO'', ''CANCELADO'')),
            total NUMBER(24,2) NOT NULL CHECK (total > 0)
        )';
    END IF;

    SELECT COUNT(*) INTO cantidad FROM user_tables WHERE table_name = 'PEDIDO_LINEAS';
    IF cantidad = 0 THEN
        EXECUTE IMMEDIATE 'CREATE TABLE pedido_lineas (
            pedido_id NUMBER(19,0) NOT NULL REFERENCES pedidos(id),
            posicion NUMBER(10,0) NOT NULL,
            producto_id NUMBER(19,0) NOT NULL,
            nombre VARCHAR2(100 CHAR) NOT NULL,
            cantidad NUMBER(10,0) NOT NULL CHECK (cantidad > 0),
            precio_unitario NUMBER(12,2) NOT NULL CHECK (precio_unitario > 0),
            PRIMARY KEY (pedido_id, posicion)
        )';
    END IF;
END;
/

-- Corrige solo valores iniciales importados con caracteres de reemplazo.
WHENEVER SQLERROR EXIT SQL.SQLCODE
UPDATE productos
SET descripcion = UNISTR('Mouse \00F3ptico con cable')
WHERE id = 1 AND descripcion = UNISTR('Mouse \FFFD\FFFDptico con cable');

UPDATE productos
SET descripcion = UNISTR('Teclado en espa\00F1ol')
WHERE id = 2 AND descripcion = UNISTR('Teclado en espa\FFFD\FFFDol');

UPDATE productos
SET nombre = UNISTR('Aud\00EDfonos')
WHERE id = 3 AND nombre = UNISTR('Aud\FFFD\FFFDfonos');

UPDATE productos
SET descripcion = UNISTR('Aud\00EDfonos con micr\00F3fono')
WHERE id = 3 AND descripcion = UNISTR('Aud\FFFD\FFFDfonos con micr\FFFD\FFFDfono');

COMMIT;

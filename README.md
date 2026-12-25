# Control de asistencia Trixo

App web para llevar las marcas, visitas y el reporte mensual de las deliasesoras. Se usa en laptop y celular.

## Uso

- **Marcas:** clic en la entrada o salida y escribir la hora (`1007` = 10:07). Enter guarda. Las letras `A`, `I`, `L` y `V` ponen ausencia, incapacidad, libre o vacaciones.
- **Buscar + Enter:** escribir el nombre, Enter, la hora, Enter. El cursor vuelve al buscador.
- **Fotos:** el botón de la cámara sube una o muchas fotos del reloj con el gafete. La app lee nombre, día y hora, y avisa cuáles revisar; ahí se amplía la foto y se completa a mano. Al guardar sale el resumen: tardías, salidas antes de hora, sin entrada y sin salida. Las fotos no salen del dispositivo ni se guardan.
- **Faltas:** entrada con más de 5 minutos de atraso, salida antes de hora o sin marcar salen en rojo y en el Excel de marcas. "No marcó" cuenta cuando ya se cargó al menos la mitad del día. Si hubo permiso, se corrige la hora o se quita la falta con un toque.
- **Visitas:** el mes completo; se toca el día para marcar o quitar la visita.
- **Nombre o punto:** al tocarlos salen mover, editar y baja o eliminar.
- **Descargar** baja tres Excel de una vez: marcas de la semana, asistencia del mes y visitas del mes.
- **Reporte** es la vista previa de los tres Excel: se toca cualquier celda, renglón o nombre para corregir, y así mismo se descarga.
- **Punto por día:** al tocar una celda se puede cambiar el punto de solo ese día, sea fija o backup.
- **+** verde agrega, **basurero** rojo elimina, **calendario** amarillo marca feriados y **flecha** azul descarga. Todo se puede deshacer.

## Código

| Archivo | Qué hace |
|---|---|
| `lib/cliente/datos.ts` | Datos y reglas: personas, puntos, horarios, marcas |
| `lib/cliente/guardado.ts` | Guardar y juntar cambios de varios dispositivos |
| `lib/cliente/vistas.ts` | Pantallas |
| `lib/cliente/previa.ts` | Vista previa editable de los Excel (Reporte) |
| `lib/cliente/hojas.ts` | Ventanas de mover, editar, agregar, eliminar |
| `lib/cliente/lista.ts` | Lista con buscador para elegir persona o punto |
| `lib/cliente/app.ts` | Clics, teclado y arranque |
| `lib/cliente/exportar.ts` | Datos de cada Excel |
| `lib/cliente/fotos.ts` | Subir, revisar y guardar marcas desde fotos |
| `lib/cliente/almacen.ts` | Copia de las fotos en el dispositivo hasta guardar su marca; detecta copias exactas |
| `lib/lectura` | Lector de texto en el navegador (PP-OCRv6 con ONNX Runtime) y cómo se interpreta |
| `lib/excel.ts` | Formato de los Excel |
| `app/api` | Guardado en Vercel Blob y generación de Excel |

## Desarrollo

`npm install` y `npm run dev`. En local los datos quedan en `.datos/estado.json`. En Vercel hace falta `BLOB_READ_WRITE_TOKEN`.

## Lector de fotos

`public/ocr` tiene los modelos PP-OCRv6 small de PaddleOCR (Baidu, licencia Apache 2.0), tomados del paquete `rapidocr` 3.10.1. Cambios: el de lectura se redujo a letras latinas, números y signos, y los dos guardan sus pesos en 16 bits para pesar menos.

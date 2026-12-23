# Control de asistencia Trixo

App web para llevar las marcas, visitas y el reporte mensual de las deliasesoras. Se usa en laptop y celular.

## Uso

- **Marcas:** clic en la entrada o salida y escribir la hora (`1007` = 10:07). Enter guarda. Las letras `A`, `I`, `L` y `V` ponen ausencia, incapacidad, libre o vacaciones.
- **Buscar + Enter:** escribir el nombre, Enter, la hora, Enter. El cursor vuelve al buscador.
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
| `lib/cliente/app.ts` | Clics, teclado y arranque |
| `lib/cliente/exportar.ts` | Datos de cada Excel |
| `lib/excel.ts` | Formato de los Excel |
| `app/api` | Guardado en Vercel Blob y generación de Excel |

## Desarrollo

`npm install` y `npm run dev`. En local los datos quedan en `.datos/estado.json`. En Vercel hace falta `BLOB_READ_WRITE_TOKEN`.

# Trazo

Cuadernos para escribir a mano y dibujar en tablet, celular o computador. Sin cuenta, sin suscripción y sin conexión.

## Qué tiene

- **Diez herramientas:** pluma, bolígrafo, lápiz, pincel, acuarela, resaltador, goma, formas, texto y lazo. La pluma, el lápiz y el pincel responden a la presión.
- **Gestos:** dos dedos acercan y mueven la hoja, un toque con dos dedos deshace y con tres rehace. Cuando usas un lápiz, el dedo deja de dibujar y solo mueve la hoja.
- **Figuras:** dibuja una línea, óvalo, rectángulo o triángulo y deja la punta quieta: se endereza sola.
- **Cuadernos:** portadas y colores para elegir, diez plantillas de papel, cuatro colores de hoja y stickers.
- **Tus archivos son tuyos:** exporta una página en PNG, un cuaderno en PDF o una copia completa para pasarla a otro dispositivo.

Los cuadernos se guardan en el navegador del dispositivo donde los haces. No se sincronizan: guarda una copia de vez en cuando desde el menú de la biblioteca. Si borras los datos del sitio, se borran los cuadernos.

## Instalar

Abre la app en el navegador de la tablet y, en su menú, elige **Agregar a la pantalla de inicio** o **Instalar**. Si el navegador no tiene esa opción, la app funciona igual desde la pestaña, con pantalla completa en el menú del cuaderno.

## Desarrollo

Requiere Node 22.

```
npm install
npm run dev      # servidor local
npm test         # pruebas
npm run build    # versión final en dist/
```

| Carpeta | Contenido |
| --- | --- |
| `src/lib/engine.ts` | Lienzo: lápiz, dedo, zoom, selección e historia |
| `src/lib/ink.ts` | Cómo se ve cada pincel |
| `src/lib/geometry.ts` | Goma, lazo y reconocimiento de figuras |
| `src/lib/db.ts`, `library.ts` | Guardado y copias |
| `src/ui/` | Pantallas |

Cada cambio en `main` se publica con GitHub Pages.

Licencia MIT.

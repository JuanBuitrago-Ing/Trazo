# Trazo

Cuadernos para escribir a mano y dibujar en tablet, celular o computador. Sin cuenta, sin suscripción y sin conexión.

## Qué tiene

- **Once herramientas:** pluma, bolígrafo, lápiz, pincel, acuarela, resaltador, balde de pintura, goma, formas, texto y lazo. La pluma, el lápiz y el pincel responden a la presión.
- **Gestos:** dos dedos acercan y mueven la hoja, un toque con dos dedos deshace y con tres rehace. Cuando usas un lápiz, el dedo deja de dibujar y solo mueve la hoja.
- **Figuras:** dibuja una línea, óvalo, rectángulo o triángulo y deja la punta quieta: se endereza sola.
- **Letra a texto:** con el botón de la barra encendido, tu letra cambia a texto cuando haces una pausa. También puedes convertir lo que encierres con el lazo. Ver abajo.
- **Notas y Dibujo por separado:** cada sección con sus herramientas y su propia estantería.
- **Animar:** cuadro por cuadro, con el cuadro anterior tenue y un fondo fijo. O escoge un personaje, o algo que dibujaste, y se mueve solo: salta, pasea, sigue el camino que le dibujes. Se guarda en video.
- **Candado:** deja la hoja quieta para apoyar la mano sin que se mueva ni cambie de tamaño.
- **Mis personajes:** comprime 15 o 20 cuadros en uno solo que se sigue moviendo, guárdalo y úsalo en otras animaciones. Si lo corriges, puedes actualizarlo donde lo usaste.
- **Colorear:** 27 láminas de Colombia, sencillas o con detalle, o una foto tuya convertida en dibujo. Tocas un espacio y se pinta; el gotero copia cualquier color de la hoja.
- **Calcar:** elige una foto y dibuja encima. Puedes ver solo sus líneas, moverla o esconderla, y al terminar queda solo tu dibujo.
- **Mandala, regla y perspectiva:** ayudas que se ven mientras dibujas y no quedan en la hoja.
- **Video de tu dibujo:** se hace solo, trazo por trazo, y se guarda para compartir.
- **PDF:** abre un documento como cuaderno, o agrégalo a uno que ya tengas, y escribe encima.
- **Capas:** hasta ocho por página, con opacidad. La goma y el lazo solo tocan la capa elegida.
- **Hoja infinita:** para mapas mentales y dibujos sin borde.
- **Audio:** graba mientras escribes. Al escuchar, lo que aún no habías escrito se ve tenue, y desde el lazo puedes saltar al momento en que anotaste algo.
- **Enderezar letra:** encierra tus renglones con el lazo y quedan rectos y parejos.
- **Estudio:** encierra una pregunta y su respuesta y tendrás una tarjeta. Las que te cuestan vuelven más seguido, y con tres o más puedes hacer un quiz.
- **Cuadernos:** portadas ilustradas de diecisiete lugares de Colombia, estampados y colores para elegir, diez plantillas de papel, cuatro colores de hoja y stickers.
- **Tus archivos son tuyos:** exporta una página en PNG, un cuaderno en PDF o una copia completa para pasarla a otro dispositivo.

Los cuadernos se guardan en el navegador del dispositivo donde los haces. No se sincronizan: guarda una copia de vez en cuando desde el menú de la biblioteca. Si borras los datos del sitio, se borran los cuadernos.

## Instalar

**Android:** descarga [Trazo.apk](https://juanbuitrago-ing.github.io/Trazo/Trazo.apk) y ábrelo. Android te pedirá permitir la instalación desde el navegador. Necesita Android 8 o posterior. Las versiones nuevas se instalan encima y conservan los cuadernos.

**Computador, u otros dispositivos:** abre [juanbuitrago-ing.github.io/Trazo](https://juanbuitrago-ing.github.io/Trazo/) y elige **Instalar** o **Agregar a la pantalla de inicio** en el menú del navegador.

## Letra a texto

La lectura la hace [MyScript](https://developer.myscript.com), en español de Colombia. Cada persona usa su propia cuenta: la app pide las dos claves (application key y HMAC key) la primera vez y las guarda solo en ese dispositivo. No van en las copias ni en este repositorio.

Los trazos que se convierten se envían a MyScript por internet. Sin conexión, o si el servicio falla, la letra se queda como estaba.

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
| `src/lib/fill.ts`, `guides.ts`, `lines.ts` | Balde, ayudas para dibujar y líneas de una foto |
| `src/lib/timelapse.ts` | Video del dibujo |
| `src/lib/film.ts`, `motion.ts`, `personajes.ts` | Animaciones: cuadros, movimientos y personajes listos |
| `src/lib/reel.ts`, `clock.ts`, `src/ui/Casting.tsx` | Personajes propios: comprimir, guardar y a qué ritmo se mueven |
| `src/lib/layers.ts`, `pdf.ts` | Capas y lectura de PDF |
| `src/lib/db.ts`, `library.ts` | Guardado y copias |
| `src/ui/` | Pantallas |
| `android/`, `scripts/apk.sh` | App de Android: muestra lo mismo que la web, desde el propio APK |
| `scripts/portadas.mjs` | Deja pintadas las portadas y las miniaturas de las láminas; correrlo al cambiar un SVG de `src/ui/lugares/` o `src/ui/laminas/` |
| `scripts/novedad.sh`, `public/novedad/` | Versiones nuevas firmadas que la app de Android baja sola, sin instalar otro APK |
| `scripts/*.mjs` | Dibujan las portadas y las láminas |

Cada cambio en `main` se publica con GitHub Pages.

Licencia MIT.

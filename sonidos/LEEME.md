# Sonidos del Tablero Encantado

Origen: pistas largas que aportó Arthur (zip «efectos de sonido», 24-oct-2026). Se anotó que eran de NCS, pero la revisión del 13-dic-2026 muestra que son de SoundDino (ver «Licencias y procedencia», al final).

- `piezas/<tipo>.mp3`: un recorte por tipo de pieza (p peón, n caballo, b alfil, r torre, q dama, k rey, a arzobispo, c canciller, f ferz, m maharajá). Mismas duraciones siempre (0,5–0,7 s) para que el oído no delate la distancia. Entrada de 6 ms y salida con coseno de 140 ms; volumen común (-21 dBFS RMS).
- `capturas/nuevoN.mp3`: los tres golpes separados de `capturas.mp3`; se suman a las 11 capturas originales.
- `reserva/batalla.mp3`: pista de batalla completa (33 s). `entrada/batalla.mp3` es su recorte de los primeros 15 s (112 kbps), que suena en la entrada a la batalla (2.136): sube con el humo, se sostiene y se apaga al disiparse.
- Sin integrar todavía: `enroques.mp3` (178 s), `santuario.mp3` (distinta de la que ya está incrustada).

Origen de cada recorte (segundo de la pista original; opción elegida por Arthur): peón 18,75 (op.1) · caballo 2,17 (1) · alfil 79,23 (1) · torre 4,25 (2) · dama 3,00 (1) · rey 8,38 (1) · ferz 24,50 (1) · arzobispo 79,80 (3) · canciller 6,58 (3) · maharajá 8,05 (1, sin confirmar).

Por variante: en Seirawan el halcón (a) y el elefante (c), y en Shatranj el fil (l), conservan los gritos que ya traía el tablero (muestras `halcon` y `elefante`). La «m» es la amazona en Amazonas y el maharajá en Maharajá (ver abajo sus sonidos).

Desde la 2.414 el Maharajá usa `piezas/maharaja.mp3` (clave `pz_maharaja`, 0,75 s): una pisada tomada del segundo 33,62 de «The sound of monster footsteps», mp3 que aportó Arthur (29-nov-2026; origen y licencia no indicados), con medios realzados para bocinas de celular. La Amazona usa `m.mp3`.

Desde la 2.415 `piezas/m.mp3` (Amazona, 0,85 s) es el segundo tipo de paso de «Heavy monster steps rattling floor», mp3 que aportó Arthur (29-nov-2026; origen y licencia no indicados): la repetición del segundo 2,63, con graves bajo 60 Hz filtrados, medios realzados y 2 dB menos para que no supere al Maharajá.

Para cambiar un sonido: reemplaza el mp3 y corre `python3 tools/build-sfx.py` (los incrusta en index.html).

## Enroques (2.128)
- `enroques/corto.mp3` (0,96 s, 2 golpes de tambor) y `enroques/largo.mp3` (1,81 s, 3 golpes): recortes de la pista `enroques.mp3` de Arthur, desde el segundo 0,24 (los tres primeros golpes, separados medio segundo; el corto es el largo sin su tercer golpe). Pico a −3 dB y fundido de salida para que no corten en seco.
- Se usan en TODAS las variantes: enroque corto (`K`) = 2 golpes, largo (`Q`) = 3. Sin las muestras, el juego vuelve a los golpes de piedra de antes. En un enroque no suena el paso del rey: lo sustituyen los tambores.
- Origen de la pista original: SoundDino («The sound of the war drum, the melody before the attack»).

## Banda sonora (2.218)
- `musica/*.mp3`: siete pistas que aportó Arthur (`banda_sonora.zip` y «The Iron Toll Remains», 4-nov-2026; creadas por él con IA, sin licencias de terceros), de ≈2 min y ≈2,9 MB cada una (192 kbps). Con «La Niebla» (generativa, sin archivo) son las ocho pistas que suenan en orden aleatorio en TODAS las variantes y en el Tablero libre. Se quitaron «La Marcha» y «La Crónica».
- Títulos: Steel Against the Sky · Beneath The Siege Wall · Before the Shield Wall · Iron Beneath the Shield · Before the Siege · Where Steel Meets Mud · The Iron Toll Remains.
- Nivelación: las pistas vienen a ≈ −12 LUFS y La Niebla sale a ≈ −21; en `index.html` (`MUS_ARCH`) cada una lleva una ganancia que la deja a ≈ −20 LUFS. Si se cambia o añade una pista, medirla (`ffmpeg -af ebur128`) y ajustar su ganancia.
- Orden: baraja por rondas (suenan las ocho antes de repetir; la primera de una ronda nunca es la última de la anterior). Cruce de 5 s entre pistas; La Niebla dura 2:30 por turno.
- Descarga: no se precargan en el service worker (serían ≈17 MB con datos móviles). Se baja la pista que suena y, mientras tanto, la siguiente; `sw.js` las guarda en su propia caché (`musica-v1`, que el cambio de versión no borra) y las sirve desde ahí. Sin red y sin caché, cae a La Niebla.

- 2.470: décima pista, `musica/drama-strings.mp3` («Drama Strings», younoise, freesound.org/s/535011, CC0), aportada por Arthur; recortado el silencio final.

## La Niebla grabada (2.220)
- `musica/la-niebla-i.mp3` y `la-niebla-ii.mp3` (3:06, 128 kbps): La Niebla renderizada sin conexión con el mismo generador (`MUSICA_DARK`) y la misma reverberación, con 8 s de fundido final y nivelada a ≈ −20 LUFS (ganancia 1 en `MUS_ARCH`). Motivo: generada en vivo se cortaba en el teléfono (procesador justo); las pistas grabadas no. Con ellas son nueve pistas.
- La generativa sigue en el código solo de respaldo (si falla la descarga de una pista, suena ella). Para renderizar otra versión: extraer `MUSICA_DARK` de `index.html`, correrla en un `OfflineAudioContext` de 186 s con un convolver de 5,5 s (ver `makeIRm`), fundido de 8 s y normalizar a −20 LUFS.
- Nota de nivel: al nivelar la banda sonora (2.218) las pistas grabadas quedaron unos 7 dB por debajo de la antigua La Niebla en vivo (que salía a ≈ −12,7 LUFS antes del volumen de música). Las versiones grabadas de La Niebla van al mismo nivel que las demás.

## Trueno de la coronación (2.262)
- `coronacion/trueno.mp3` (4,4 s, 112 kbps, ≈ −17,6 LUFS, pico −5,3 dBFS): recorte del audio «Thunder (single hit)» que aportó Arthur (9-nov-2026; origen y licencia no indicados, ya sin la imagen incrustada ni los metadatos). Se quitaron los últimos 4 s (cola casi inaudible), con entrada de 4 ms, salida de 1,5 s, limitador y nivelación; el original llegaba a +1,7 dBFS (saturaba).
- Suena en TODA coronación, en todas las variantes (incluido Dark Chess, igual que antes con el sonido de coronación), arrancando en el impacto del rayo: 0,26 s (espera) + 0,42 s (caída) tras la jugada. Sin la muestra, vuelve la invocación sintetizada de siempre (`summonSfx`). Se incrusta con `python3 tools/build-sfx.py` (clave `trueno`).
- Visual: `spawnBolt()` en `index.html` (rayo SVG de tres trazos, ramas y arcos a ras de la casilla, destello de tablero con a lo sumo dos picos por segundo; sin filtros de desenfoque, ligero en celular). Con «reducir movimiento» no se dibuja nada. Prueba: `node tests/coronacion_rayo.smoke.js` (con `FRAMES=/carpeta` guarda capturas congeladas; `CASO=negras` prueba la coronación larga).

## Llegada del Halcón y del Elefante (2.263)
- Sin archivos nuevos: los chillidos (`halcon`, `elefante`) son los de siempre; lo nuevo es la capa sintetizada de `creatureSfx()` y la animación. Impacto a t + 0,42 s (igual que el visual: `--gd` + 0,42 s).
- Halcón: soplo de aire que se afina (picada), aleteo de 4 ráfagas agudas y un destello. Elefante (sin grietas ni caída desde la 2.264-2.265; polvo y guijarros con física en `spawnStompDebris`): retumbo grave que se acerca, pisotón (sub-grave + golpe medio para bocinas de celular), polvo, eco a los 0,28 s (coincide con la segunda sacudida, `quake-heavy`) y cinco guijarros.
- En el enroque con convocatoria la llegada espera a los tambores (0,8 s corto / 1,3 s largo): visual y sonido comparten ese retraso. Prueba: `node tests/seirawan_entrada.smoke.js` (`FRAMES=/carpeta` guarda capturas congeladas).


## Cadenas de las piezas esclavas (2.322)
- `cautivos/cadena.mp3` (3,4 s, mono, 64 kbps): el segundo arrastre de cadenas de «The sound of chains on the legs of a prisoner (shackles)» (mp3 que aportó Arthur, 14-nov-2026), de 5,55 s a 8,9 s del original, con entrada de 30 ms, salida de 350 ms y nivelado a −18 LUFS.
- `cautivos/cadena-paso.mp3` (2,6 s, mono, 64 kbps): el PRIMER arrastre del mismo audio, de 0,12 s a 2,7 s del original, mismo nivelado. Es el de los movimientos de las piezas esclavas (clave `cadena-paso`).
- `cadena.mp3` suena entero junto al trueno cuando se inserta una pieza capturada (Crazyhouse); `cadena-paso` suena en un tramo de ≈1,2 s que se apaga solo en cada movimiento de una pieza esclava. Una cadena nueva corta la anterior. Claves `cadena` y `cadena-paso` en `SFX_AUDIO` (`python3 tools/build-sfx.py`).

## Explosión de Atomic (2.370)
- `atomic/explosion.mp3` (3,4 s, 128 kbps, ≈ −17,4 LUFS, pico −2,6 dBFS): recorte de «Big Bang» (7,45 s) que aportó Arthur (22-nov-2026; origen y licencia no indicados). La explosión arranca en el segundo 0 de la pista y cae hasta −45 dB hacia el 3,0; se conservó del 0 al 3,4, con entrada de 4 ms, salida de 1,3 s (desde el 2,1), +6 dB y limitador a −3 dBFS. Sin la imagen incrustada ni los metadatos.
- Suena en TODA captura de Atomic, EN LUGAR del golpe de espada (2.372; también en modo ligero si se conserva el sonido de los efectos). Sin la muestra, el estruendo sintetizado `boomSfx`. Se incrusta con `python3 tools/build-sfx.py` (clave `explosion`).

## Carga de la pieza tocada en Atomic (2.401)
- `atomic/energia.mp3` (1,6 s, mono, 128 kbps): recorte (desde el segundo 1,08) del audio de electricidad quemada que aportó Arthur (27-nov-2026; origen y licencia no indicados), con entrada de 20 ms y salida de 250 ms.
- Suena una vez al tocar una pieza en Atomic (nunca el rey), junto con las chispas; tono ±5 %, volumen 0,45 (la explosión va a 0,95). Al soltar, mover o cambiar de pieza se apaga en 0,1 s.

## El Desvelo (2.439)
- `desvelo/pacto.mp3` (3,8 s, fundido final): «Horror Sting (The Pact is Made)» de SilverIllusionist, https://freesound.org/s/653378, licencia CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Recortado. Incluye «Hells Bell Hit1.wav» de tosha73. **Exige crédito visible.**

## La investidura de la Proscrita (2.449)
- `investidura/humo.mp3` (5,4 s, con entrada y salida desvanecidas): recorte (5,9–11,3 s) de «ambient sorcery magic spell with high ambient sound pitch», aportado por Arthur. **Pendiente: anotar autor, enlace y licencia.**

## La Gárgola (2.501)
- `gargola/despertar.mp3` (1,36 s, mono, 112 kbps): primer rugido (desde el segundo 0,73) de «monster active 5» (pack «Monstruos»), iozonic / Ricardo Moreno, freesound.org/s/401976, licencia CC0 (no exige atribución; se anota por cortesía). Aportado por Arthur.
- `gargola/vuelo.mp3` (2,1 s): dos aletazos (segundo 10,2 a 12,3) de «The sound of a dragon flying (wing flap)», SoundDino.

## Licencias y procedencia (revisión del 13-dic-2026)
Método: etiquetas internas de cada archivo (título original) y comparación del audio contra la carpeta de descargas de Arthur.

**SoundDino** (sounddino.com; su portada dice que no exige atribución y permite uso comercial y modificaciones; no dice nada de redistribuir los archivos sueltos). Identificados por llevar el título original de SoundDino en las etiquetas: pasos de las piezas, halcón, elefante, enroques, entrada a la batalla, trueno («Thunder (single hit)»), cadenas, explosión («Big Bang»), carga de Atomic, Maharajá y Amazona, investidura («Ambient sorcery magic spell…»), capturas nuevas («Armor Impact…») y el vuelo de la Gárgola.

**Freesound**: El Desvelo (CC BY 4.0, con crédito en la app), golpes de captura `cap` 7-10 (Artninja #816366, CC BY 4.0, con crédito), `cap` 5-6 (ultraaxvii #591155, CC0), Drama Strings (CC0), despertar de la Gárgola (CC0). Los tajos de newlocknew (CC BY-NC) NO están en el juego.

**Confirmados el 13-dic-2026** (dirección de descarga guardada por Windows; licencia leída en la página de cada sonido):
- `jaque` ← «(Distant)rumbling battle1», Jim-Bretherick, freesound.org/s/823852, CC0.
- `mate` ← «Tubular Bell of Death», ani_music, freesound.org/s/165331, CC0.
- `santuario` ← «Short eerie chorus», ThomEvans, freesound.org/s/437475, CC0.
- `intro` ← «Dark Cave Horns…», szegvari, freesound.org/s/609422, CC0.
- `cap` 0-4 ← «Sword Fight», 890troller, freesound.org/s/188030, CC BY 3.0. **Pendiente**: exige crédito y aún no está en la app; además las etiquetas del archivo dicen «55 cockroach battle», álbum Halloween Horrors (hay un disco comercial con ese nombre), así que es dudoso que quien lo subió pudiera licenciarlo.

**Música**: creada por Arthur con IA, salvo Drama Strings.


## Cruce de Ghosts of Avalon (2.544)
- `avalon/cruce.mp3` (1,6 s): recorte (desde 0,75 s, con fundidos) de «the sound effect of ice crystals disappearing around the magician», mp3 que aportó Arthur (21-dic-2026; origen y licencia no confirmados). Suena al aterrizar la pieza, con la bruma.

## Banda sonora (2.547)
- `musica/where-stone-meets-steel.mp3` (2:00, 192 kbps): «Where Stone Meets Steel», aportada por Arthur (21-dic-2026; origen y licencia no indicados). Medida a -11,9 LUFS; ganancia 0,394.

## Risa del Arlequín (2.576, Covenants)
- `covenants/arlequin.mp3` (1,9 s, mono, 112 kbps, ≈ −20 LUFS): «Witch's Evil Laughter», mp3 que aportó Arthur (26-dic-2026), bajado 9 dB. Procedencia: SoundDino (sounddino.com/en/effects/witch/), identificado por el título de las etiquetas, la duración y los 128 kb/s; la página lo marca libre de regalías y sin atribución; no dice nada de redistribuir el archivo suelto. Suena cada vez que se mueve el Arlequín, en lugar del paso.

## Susurro de la Hechicera (2.577, Covenants)
- `covenants/hechicera.mp3` (1,95 s, mono, 96 kbps): «A sound with a terrible whisper, from which goosebumps», mp3 que aportó Arthur (26-dic-2026), subido 14 dB y sin el silencio final. Suena al moverse la Hechicera, en lugar del paso. Origen probable: SoundDino (mismo formato de etiquetas; sin confirmar en la página).

## Encantamiento de la Hechicera (2.578, Covenants)
- `covenants/embrujo.mp3` (2,2 s, mono, 96 kbps): segunda carcajada (desde el segundo 4,36) de «Scary witch laugh», SoundDino, mp3 que aportó Arthur (26-dic-2026). Suena cuando una pieza queda paralizada.
- El susurro (`hechicera.mp3`) y la risa del Arlequín también son de SoundDino (confirmado por Arthur, 26-dic-2026).

## Capturas propias de Covenants (2.579)
- Desde la 2.579 la risa del Arlequín (`covenants/arlequin.mp3`) suena al CAPTURAR, no al moverse.
- `covenants/dragon.mp3` (2,8 s, mono, 96 kbps, bajado 7 dB): desde el segundo 0,35 de «Long Dragon Breath», SoundDino, mp3 que aportó Arthur (26-dic-2026). Suena cuando el Dragón captura.
- Ambos sustituyen al golpe de espada. Pendiente: sonido propio de movimiento de Arlequín y Dragón.

## Aleteo del Dragón (2.580, Covenants)
- `covenants/dragon-vuelo.mp3` (2,3 s, mono, 96 kbps): dos aletazos (segundo 12,38 a 14,43) de «The sound of a dragon flying (wing flap)», SoundDino, con el tono bajado a 0,88 y +4 dB. Es la misma grabación que el vuelo de la Gárgola (segundos 10,2 a 12,3), en otro tramo. Suena cuando el Dragón se mueve SIN capturar; al capturar solo suena su aliento.

## Lanzas del Cazador (2.581, Covenants)
- `covenants/lanzas.mp3` (1,6 s, mono, 112 kbps): «sword contact with swipe», ultraaxvii, freesound.org/s/591155, CC0 (el mismo origen que `cap` 5-6). Doblado: la segunda copia entra 0,11 s después y 7 % más aguda. Suena cuando un Cazador captura, en lugar del espadazo, al cruzarse las lanzas.

## Cazador y Assassin (2.582, Covenants)
- `covenants/cazador.mp3`: el paso del peón (`piezas/p.mp3`) con el tono a 0,86 y dos roces metálicos tenues sacados de «sword contact with swipe» (ultraaxvii, CC0). Es el movimiento del Cazador.
- `covenants/assassin.mp3` (2,8 s): arranque de «A sound with the voice of a devil or a villain who is casting a spell», mp3 que aportó Arthur (26-dic-2026), SoundDino según lo confirmado para los efectos de esta tanda. Suena cuando el Assassin captura, en lugar del espadazo.
- `covenants/assassin-pasos.mp3` (2.583, 1,8 s): «Steps running through the forest», mp3 que aportó Arthur (26-dic-2026), SoundDino según lo confirmado para esta tanda; 1,4 veces más rápido y +11 dB. Es el movimiento del Assassin.
- `covenants/senescal.mp3` (2.584, 3,8 s): «The sound of thunder», mp3 que aportó Arthur (26-dic-2026), SoundDino según lo confirmado para esta tanda; recortado, −3 dB. Suena en las capturas del Senescal y del Rey con su Senescal.
- `covenants/arlequin-campanillas.mp3` (2.585, 1,4 s): fragmento desde 16,1 s de «06-Llama.wav», de Natymon (Natalia Montoya), https://freesound.org/s/430252/ — **CC0**, comprobado en la página el 26-dic-2026. Con +10 dB y paso alto a 350 Hz. Es el movimiento del Arlequín.
- `covenants/senescal-pasos.mp3` (2.587): dos pisadas de «The sound of monster footsteps», mp3 que aportó Arthur (26-dic-2026), SoundDino según lo confirmado para esta tanda; juntadas a 0,6 s y +6 dB. Es el movimiento del Senescal.
- `covenants/sacrificio.mp3` (2.588, 3 s): «The sound of a genie's magic spell», mp3 que aportó Arthur (26-dic-2026), SoundDino según lo confirmado para esta tanda. Suena al sacrificar una pieza paralizada.

## Prototipo 10x8
- `covenants10/jaque.mp3` y `mate.mp3`: copias de las muestras `jaque` y `mate` del Tablero (ambas CC0, ver arriba).
- `covenants/vidrio1.mp3` … `vidrio4.mp3` (2.591): las cuatro rupturas de «Glass breaks (3)», pista que aportó Arthur (26-dic-2026). SoundDino, según confirmó Arthur; el sitio indica que no exige atribución (consultado el 26-dic-2026). Recortadas (~0,9 s), +2,5 dB. Suena una por cada pieza que destruye el fuego del Dragón.

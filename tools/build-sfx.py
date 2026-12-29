#!/usr/bin/env python3
"""Incrusta en index.html los sonidos de sonidos/ (window.SFX_AUDIO): un clip por pieza (claves pz_p, pz_n, ...), el trueno de la coronación (trueno) y las capturas nuevas,
que se añaden a las 11 originales del arreglo «cap». Es idempotente: se puede correr cuantas veces haga falta tras cambiar un archivo.
Uso:  python3 tools/build-sfx.py"""
import base64, json, os, sys
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
HTML = os.path.join(RAIZ, "index.html")
ORIGINALES = 11   # capturas que ya traía el juego
b64 = lambda p: base64.b64encode(open(p, "rb").read()).decode()
s = open(HTML, encoding="utf-8").read()
ini = s.index("window.SFX_AUDIO={"); fin = s.index("\n", ini)
obj, fin_obj = json.JSONDecoder().raw_decode(s[ini + len("window.SFX_AUDIO="):fin])
resto = s[ini + len("window.SFX_AUDIO=") + fin_obj:fin]          # normalmente ";</script>"
d = dict(obj)
for tipo in "pnbrqkacfm":
    ruta = os.path.join(RAIZ, "sonidos", "piezas", tipo + ".mp3")
    if os.path.exists(ruta): d["pz_" + tipo] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "piezas", "maharaja.mp3")   # pisada de monstruo: solo el Maharajá (la Amazona usa pz_m, de m.mp3)
if os.path.exists(ruta): d["pz_maharaja"] = b64(ruta)
for clave, arch in (("enr_c", "corto.mp3"), ("enr_l", "largo.mp3")):   # enroque corto (2 golpes de tambor) y largo (3)
    ruta = os.path.join(RAIZ, "sonidos", "enroques", arch)
    if os.path.exists(ruta): d[clave] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "entrada", "batalla.mp3")   # 2.136: pista de la entrada a la batalla (15 s)
if os.path.exists(ruta): d["batalla"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "coronacion", "trueno.mp3")   # 2.262: trueno de la coronación (4,4 s)
if os.path.exists(ruta): d["trueno"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "cautivos", "cadena.mp3")   # 2.322: arrastre de cadenas de las piezas esclavas (Crazyhouse), 3,3 s
if os.path.exists(ruta): d["cadena"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "cautivos", "cadena-paso.mp3")   # 2.325: el primer arrastre, para los movimientos de las piezas esclavas
if os.path.exists(ruta): d["cadena-paso"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "atomic", "explosion.mp3")   # 2.370: explosión de Atomic (3,4 s), recorte de «Big Bang» que aportó Arthur
if os.path.exists(ruta): d["explosion"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "atomic", "energia.mp3")   # 2.401: carga de la pieza tocada en Atomic (1,6 s), recorte del audio de electricidad que aportó Arthur
if os.path.exists(ruta): d["energia"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "desvelo", "pacto.mp3")   # 2.439: El Desvelo. «Horror Sting (The Pact is Made)», SilverIllusionist (freesound.org/s/653378), CC BY 4.0; recorte de 3,8 s
if os.path.exists(ruta): d["desvelo"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "investidura", "humo.mp3")   # 2.449: investidura de la Proscrita (5,4 s), recorte de la pista que aportó Arthur
if os.path.exists(ruta): d["investidura"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "gargola", "despertar.mp3")   # 2.501: rugido al despertar la Gárgola. «monster active 5», iozonic (freesound.org/s/401976), CC0; primer rugido
if os.path.exists(ruta): d["gg_despertar"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "gargola", "vuelo.mp3")   # 2.503: aleteo de la Gárgola, recorte de «The sound of a dragon flying (wing flap)», SoundDino
if os.path.exists(ruta): d["gg_vuelo"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "avalon", "cruce.mp3")   # 2.544: cristales de hielo al cruzar entre mundos (1,6 s)
if os.path.exists(ruta): d["cruce"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "arlequin.mp3")   # 2.576: risa del Arlequín al moverse (1,9 s), audio que aportó Arthur
if os.path.exists(ruta): d["cv_arlequin"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "hechicera.mp3")   # 2.577: susurro de la Hechicera al moverse (1,95 s), audio que aportó Arthur
if os.path.exists(ruta): d["cv_hechicera"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "embrujo.mp3")   # 2.578: carcajada del encantamiento de la Hechicera (2,2 s), audio de SoundDino que aportó Arthur
if os.path.exists(ruta): d["cv_embrujo"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "dragon.mp3")   # 2.613: rugido y aliento del Dragón al capturar, recorte corto (1,6 s, sin la subida final) de «Shout of the fire-breathing dragon», SoundDino (sounddino.com/en/effects/dragon/; uso libre sin atribución según su web, revisado 28-dic-2026), que aportó Arthur
if os.path.exists(ruta): d["cv_dragon"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "dragon-vuelo.mp3")   # 2.580: aleteo del Dragón al moverse sin capturar, audio de SoundDino que aportó Arthur
if os.path.exists(ruta): d["cv_vuelo"] = b64(ruta)
ruta = os.path.join(RAIZ, "sonidos", "covenants", "lanzas.mp3")   # 2.581: las dos lanzas del Cazador. «sword contact with swipe», ultraaxvii (freesound.org/s/591155), CC0, doblado
if os.path.exists(ruta): d["cv_lanzas"] = b64(ruta)
for clave, arch in (("cv_cazador", "cazador.mp3"), ("cv_assassin", "assassin.mp3"), ("cv_pasos", "assassin-pasos.mp3"), ("cv_trueno", "senescal.mp3"), ("cv_campanillas", "arlequin-campanillas.mp3"), ("cv_pisadas", "senescal-pasos.mp3"), ("cv_sacrificio", "sacrificio.mp3"), *(("cv_vidrio%d" % n, "vidrio%d.mp3" % n) for n in range(1, 5))):   # 2.582: Covenants
    ruta = os.path.join(RAIZ, "sonidos", "covenants", arch)
    if os.path.exists(ruta): d[clave] = b64(ruta)
nuevas = sorted(f for f in os.listdir(os.path.join(RAIZ, "sonidos", "capturas")) if f.endswith(".mp3"))
d["cap"] = d["cap"][:ORIGINALES] + [b64(os.path.join(RAIZ, "sonidos", "capturas", f)) for f in nuevas]
nuevo = "window.SFX_AUDIO=" + json.dumps(d, separators=(",", ":")) + resto
s = s[:ini] + nuevo + s[fin:]
open(HTML, "w", encoding="utf-8").write(s)
print("piezas:", sorted(k for k in d if k.startswith("pz_")), "| enroques:", sorted(k for k in d if k.startswith("enr_")), "| capturas:", len(d["cap"]), "| tamaño del bloque: %d KB" % (len(nuevo) // 1000))

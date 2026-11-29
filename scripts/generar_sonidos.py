"""Genera los lotes de sonidos originales del hub (síntesis propia, sin muestras de terceros).

Uso:
    python scripts/generar_sonidos.py frontend/public/sounds

Requiere numpy y scipy. Escribe un .wav por sonido en `<destino>/<lote>/` y, si `ffmpeg`
está en el PATH, también un .ogg (el que usa el hub) y borra el .wav.

Lotes: base (el primero que hubo), neon (cyberpunk), minimal y periodico. Todos tienen los mismos
13 papeles (los nombres de ROLES), así que un lote se cambia por otro sin tocar nada más.
Los sonidos son originales: se pueden usar y cambiar sin atribución.
"""
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
RNG = np.random.default_rng(7)

ROLES = [
    "alarma-reposo", "alarma-aviso", "alarma-urgente", "alarma-critico", "aviso-previo",
    "reloj-tic", "reloj-flip",
    "ui-clic", "ui-toggle-on", "ui-toggle-off", "ui-deslizar", "ui-hecho", "ui-error",
]


def usar_semilla(s):
    global RNG
    RNG = np.random.default_rng(s)


# --------------------------------------------------------------------------------------
# Piezas comunes
# --------------------------------------------------------------------------------------

def t_(dur):
    return np.arange(int(SR * dur)) / SR


def env(n, ataque=0.004, caida=0.2):
    """Ataque lineal corto y caída exponencial (caida = constante de tiempo en s)."""
    t = np.arange(n) / SR
    a = np.minimum(1.0, t / max(ataque, 1e-4))
    return a * np.exp(-t / caida)


def cerrar(y, ms=6):
    """Desvanecido final para no dejar un clic al cortar."""
    y = y.copy()
    n = min(len(y), int(SR * ms / 1000))
    y[-n:] *= np.linspace(1, 0, n)
    return y


def sen(f, dur, **kw):
    t = t_(dur)
    return cerrar(np.sin(2 * np.pi * f * t) * env(len(t), **kw))


def campana(f, dur, caida=0.35, brillo=1.0):
    """Campana suave: parciales ligeramente inarmónicos con caídas distintas."""
    t = t_(dur)
    parciales = [(1.0, 1.0, 1.0), (2.01, 0.45 * brillo, 0.6), (2.76, 0.25 * brillo, 0.4), (4.07, 0.12 * brillo, 0.25)]
    y = np.zeros(len(t))
    for mult, amp, rap in parciales:
        y += amp * np.sin(2 * np.pi * f * mult * t) * np.exp(-t / (caida * rap))
    return cerrar(y * np.minimum(1.0, t / 0.003))


def ruido_filtrado(dur, f1, f2, orden=2):
    x = RNG.standard_normal(int(SR * dur))
    sos = butter(orden, [f1, f2], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


def lp(y, fc, orden=2):
    return sosfilt(butter(orden, fc, btype="low", fs=SR, output="sos"), y)


def poner(base, trozo, inicio):
    i = int(SR * inicio)
    fin = i + len(trozo)
    if fin > len(base):
        base = np.pad(base, (0, fin - len(base)))
    base[i:fin] += trozo
    return base


def silencio(dur):
    return np.zeros(int(SR * dur))


def bip(f, dur, vol=1.0, armonicos=(1.0, 0.3, 0.1)):
    """Bip con un poco de cuerpo y bordes suaves (sin clics)."""
    t = t_(dur)
    y = sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(armonicos))
    borde = np.minimum(1.0, np.minimum(t / 0.006, (dur - t) / 0.012))
    return vol * y * borde


def eco(y, retardo=0.18, rep=3, fb=0.45):
    """Eco sencillo: copias retrasadas y cada vez más flojas (alarga el sonido)."""
    out = y.copy()
    for k in range(1, rep + 1):
        out = poner(out, y * (fb ** k), retardo * k)
    return out


def chirp(f0, f1, dur, forma="sen", **kw):
    """Barrido de frecuencia (exponencial) con fase continua."""
    n = int(SR * dur)
    f = f0 * (f1 / f0) ** (np.arange(n) / max(n - 1, 1))
    fase = 2 * np.pi * np.cumsum(f) / SR
    y = np.sign(np.sin(fase)) if forma == "cuadrada" else np.sin(fase)
    return cerrar(y * env(n, **kw))


def voz(f, dur, forma="saw", corte=2500, ataque=0.005, caida=0.2, desafine=0.006):
    """Voz de sintetizador: tres osciladores un poco desafinados y un filtro paso bajo."""
    t = t_(dur)
    y = np.zeros(len(t))
    for d in (-desafine, 0.0, desafine):
        ph = (f * (1 + d) * t) % 1.0
        y += (2 * ph - 1) if forma == "saw" else np.where(ph < 0.5, 1.0, -1.0)
    return cerrar(lp(y / 3, corte) * env(len(t), ataque, caida))


def fm(f, dur, indice=3.0, razon=2.0, ataque=0.003, caida=0.15):
    """Campana digital por modulación de frecuencia: el brillo se apaga con la nota."""
    t = t_(dur)
    e = np.exp(-t / caida)
    y = np.sin(2 * np.pi * f * t + indice * e * np.sin(2 * np.pi * f * razon * t))
    return cerrar(y * np.minimum(1.0, t / ataque) * e)


def crush(y, bits=6, retener=4):
    """Degrada la señal (menos bits y muestras repetidas): sonido digital áspero."""
    y = np.repeat(y[::retener], retener)[: len(y)]
    paso = 2.0 / (2 ** bits)
    return np.round(y / paso) * paso


# --------------------------------------------------------------------------------------
# LOTE base (el primero que hubo)
# --------------------------------------------------------------------------------------

def base_alarma_reposo():
    y = silencio(1.8)
    y = poner(y, campana(659.25, 1.5, caida=0.5, brillo=0.6), 0.0)
    y = poner(y, 0.8 * campana(987.77, 1.3, caida=0.5, brillo=0.6), 0.28)
    return y, 0.45


def base_alarma_aviso():
    y = silencio(2.0)
    for k in (0.0, 0.9):
        y = poner(y, campana(1046.5, 0.9, caida=0.28), k)
        y = poner(y, 0.9 * campana(1567.98, 0.8, caida=0.25), k + 0.16)
    return y, 0.65


def base_alarma_urgente():
    y = silencio(1.2)
    for k in (0.0, 0.3, 0.6):
        y = poner(y, bip(880, 0.16), k)
    return y, 0.75


def base_alarma_critico():
    y = silencio(1.6)
    for i in range(8):
        y = poner(y, bip(1000 if i % 2 == 0 else 1400, 0.17, armonicos=(1.0, 0.45, 0.2)), i * 0.2)
    return y, 0.8


def base_aviso_previo():
    y = silencio(1.1)
    for i, f in enumerate((523.25, 659.25, 783.99)):
        y = poner(y, campana(f, 0.7, caida=0.22, brillo=0.5), 0.14 * i)
    return y, 0.5


def base_reloj_tic():
    y = silencio(0.08)
    clic = ruido_filtrado(0.05, 1800, 6500) * env(int(SR * 0.05), ataque=0.0005, caida=0.006)
    golpe = sen(170, 0.06, ataque=0.0008, caida=0.012)
    y = poner(y, 0.9 * clic, 0.0)
    y = poner(y, 0.7 * golpe, 0.0)
    return y, 0.55


def base_reloj_flip():
    y = silencio(0.38)
    for k, (inicio, vol) in enumerate([(0.0, 0.9), (0.045, 0.8), (0.1, 0.7), (0.17, 0.6), (0.26, 0.5)]):
        clic = ruido_filtrado(0.04, 1400 + 250 * k, 5200) * env(int(SR * 0.04), ataque=0.0005, caida=0.007)
        y = poner(y, vol * clic, inicio)
    y = poner(y, 0.9 * sen(130, 0.12, ataque=0.001, caida=0.03), 0.27)
    y = poner(y, 0.4 * ruido_filtrado(0.06, 300, 1200) * env(int(SR * 0.06), ataque=0.001, caida=0.015), 0.27)
    return y, 0.6


def base_ui_clic():
    y = silencio(0.05)
    y = poner(y, sen(1650, 0.04, ataque=0.0006, caida=0.008), 0.0)
    y = poner(y, 0.35 * ruido_filtrado(0.03, 2500, 7000) * env(int(SR * 0.03), ataque=0.0004, caida=0.004), 0.0)
    return y, 0.4


def base_ui_toggle_on():
    y = silencio(0.2)
    y = poner(y, sen(880, 0.09, ataque=0.002, caida=0.03), 0.0)
    y = poner(y, sen(1318.5, 0.12, ataque=0.002, caida=0.04), 0.05)
    return y, 0.45


def base_ui_toggle_off():
    y = silencio(0.2)
    y = poner(y, sen(1318.5, 0.09, ataque=0.002, caida=0.03), 0.0)
    y = poner(y, sen(880, 0.12, ataque=0.002, caida=0.04), 0.05)
    return y, 0.4


def base_ui_deslizar():
    dur = 0.24
    n = int(SR * dur)
    x = RNG.standard_normal(n)
    y = np.zeros(n)
    tramos = 12
    for i in range(tramos):
        a, b = i * n // tramos, (i + 1) * n // tramos
        c = 300 * (8 ** (i / (tramos - 1)))
        sos = butter(2, [c * 0.7, c * 1.4], btype="band", fs=SR, output="sos")
        y[a:b] = sosfilt(sos, x)[a:b]
    t = np.arange(n) / SR
    return y * np.sin(np.pi * np.minimum(1.0, t / dur)) ** 1.5, 0.45


def base_ui_hecho():
    y = silencio(0.75)
    y = poner(y, campana(783.99, 0.4, caida=0.12, brillo=0.5), 0.0)
    y = poner(y, campana(987.77, 0.6, caida=0.22, brillo=0.6), 0.1)
    y = poner(y, 0.5 * campana(1567.98, 0.5, caida=0.18, brillo=0.3), 0.2)
    return y, 0.55


def base_ui_error():
    y = silencio(0.45)
    y = poner(y, bip(311.13, 0.12, armonicos=(1.0, 0.25)), 0.0)
    y = poner(y, bip(233.08, 0.2, armonicos=(1.0, 0.25)), 0.13)
    return y, 0.5


# --------------------------------------------------------------------------------------
# LOTE neon (cyberpunk / futurista): sintetizador, FM, ecos, sonido digital áspero
# --------------------------------------------------------------------------------------

def neon_alarma_reposo():
    """Dos notas de pad de sintetizador con eco largo, como una luz de neón que se enciende."""
    y = silencio(1.2)
    y = poner(y, voz(329.63, 0.9, corte=1500, ataque=0.03, caida=0.4), 0.0)
    y = poner(y, 0.8 * voz(493.88, 0.9, corte=1800, ataque=0.03, caida=0.4), 0.25)
    return eco(y, 0.32, 2, 0.4), 0.5


def neon_alarma_aviso():
    """Arpegio rápido de onda cuadrada (la, do, mi, la) con eco: aviso de consola."""
    y = silencio(0.5)
    for i, f in enumerate((440.0, 523.25, 659.25, 880.0)):
        y = poner(y, voz(f, 0.14, forma="cuadrada", corte=3200, ataque=0.002, caida=0.07), 0.11 * i)
    return eco(y, 0.2, 3, 0.5), 0.6


def neon_alarma_urgente():
    """Cuatro pulsos graves que suben de tono (bajo agresivo). Dura 1,2 s justos: bucle."""
    y = silencio(1.2)
    for k in range(4):
        pulso = voz(110, 0.22, forma="saw", corte=1900, ataque=0.003, caida=0.09, desafine=0.012)
        punta = chirp(220, 440, 0.22, forma="cuadrada", ataque=0.002, caida=0.08) * 0.25
        y = poner(y, pulso + punta, 0.3 * k)
    return y, 0.8


def neon_alarma_critico():
    """Sirena de barridos cuadrados degradados (8 por 1,6 s): tensión pura. Bucle."""
    y = silencio(1.6)
    for i in range(8):
        b = chirp(700, 1700, 0.19, forma="cuadrada", ataque=0.004, caida=0.5)
        y = poner(y, b, 0.2 * i)
    return crush(lp(y, 5000), 7, 2), 0.55


def neon_aviso_previo():
    """Tres blips FM que suben, con eco: un 'ping' de interfaz holográfica."""
    y = silencio(0.45)
    for i, f in enumerate((659.25, 783.99, 987.77)):
        y = poner(y, fm(f, 0.25, indice=2.5, razon=2.0, caida=0.1), 0.09 * i)
    return eco(y, 0.14, 2, 0.45), 0.5


def neon_reloj_tic():
    """Blip digital seco."""
    y = silencio(0.04)
    y = poner(y, sen(2600, 0.03, ataque=0.0005, caida=0.005), 0.0)
    y = poner(y, 0.3 * ruido_filtrado(0.02, 4000, 9000) * env(int(SR * 0.02), 0.0004, 0.003), 0.0)
    return y, 0.5


def neon_reloj_flip():
    """Ráfaga de bips que bajan de tono, degradados, y un golpe grave: datos que se reordenan."""
    y = silencio(0.34)
    for i, f in enumerate((3200, 2600, 2100, 1700, 1300)):
        y = poner(y, sen(f, 0.035, ataque=0.0008, caida=0.012), 0.04 * i)
    y = poner(y, 0.9 * sen(90, 0.12, ataque=0.001, caida=0.035), 0.22)
    return crush(y, 7, 3), 0.6


def neon_ui_clic():
    y = chirp(2600, 1700, 0.03, ataque=0.0005, caida=0.01)
    return y, 0.4


def neon_ui_toggle_on():
    return chirp(800, 1700, 0.13, forma="cuadrada", ataque=0.002, caida=0.08) * 0.6, 0.4


def neon_ui_toggle_off():
    return chirp(1700, 800, 0.13, forma="cuadrada", ataque=0.002, caida=0.08) * 0.6, 0.38


def neon_ui_deslizar():
    """Barrido tipo láser que cae de tono, con un soplo de ruido agudo."""
    d = 0.22
    y = chirp(2200, 260, d, ataque=0.01, caida=0.18)
    y = poner(y, 0.12 * ruido_filtrado(d, 3000, 9000) * np.sin(np.pi * t_(d) / d), 0.0)
    return y, 0.45


def neon_ui_hecho():
    """Arpegio FM ascendente (do, mi, sol, do) con brillo y eco: 'misión cumplida'."""
    y = silencio(0.4)
    for i, f in enumerate((523.25, 659.25, 783.99, 1046.5)):
        y = poner(y, fm(f, 0.3, indice=2.0, caida=0.12), 0.07 * i)
    return eco(y, 0.16, 2, 0.4), 0.55


def neon_ui_error():
    """Dos zumbidos graves cortados y degradados."""
    y = silencio(0.4)
    for i in range(2):
        y = poner(y, voz(110, 0.13, forma="saw", corte=900, ataque=0.003, caida=0.1, desafine=0.015), 0.17 * i)
    return crush(y, 6, 4), 0.6


# --------------------------------------------------------------------------------------
# LOTE minimal: sinusoides puras, notas sueltas, mucho aire
# --------------------------------------------------------------------------------------

def minimal_alarma_reposo():
    y = silencio(1.5)
    y = poner(y, sen(523.25, 1.4, ataque=0.02, caida=0.45), 0.0)
    y = poner(y, 0.12 * sen(1046.5, 1.0, ataque=0.02, caida=0.3), 0.0)
    return y, 0.4


def minimal_alarma_aviso():
    y = silencio(1.6)
    y = poner(y, sen(783.99, 0.9, ataque=0.01, caida=0.25), 0.0)
    y = poner(y, sen(1046.5, 1.1, ataque=0.01, caida=0.3), 0.32)
    return y, 0.55


def minimal_alarma_urgente():
    y = silencio(1.2)
    for k in (0.0, 0.3, 0.6):
        y = poner(y, sen(988, 0.14, ataque=0.005, caida=0.07), k)
    return y, 0.7


def minimal_alarma_critico():
    y = silencio(1.6)
    for i in range(8):
        y = poner(y, sen(1047 if i % 2 == 0 else 1319, 0.14, ataque=0.004, caida=0.06), 0.2 * i)
    return y, 0.8


def minimal_aviso_previo():
    return sen(1046.5, 0.6, ataque=0.01, caida=0.18), 0.45


def minimal_reloj_tic():
    return sen(1200, 0.025, ataque=0.0005, caida=0.004), 0.3


def minimal_reloj_flip():
    y = silencio(0.12)
    y = poner(y, sen(900, 0.04, ataque=0.0006, caida=0.008), 0.0)
    y = poner(y, 0.8 * sen(700, 0.05, ataque=0.0006, caida=0.01), 0.06)
    return y, 0.4


def minimal_ui_clic():
    return sen(1300, 0.03, ataque=0.0006, caida=0.006), 0.3


def minimal_ui_toggle_on():
    y = silencio(0.16)
    y = poner(y, sen(700, 0.07, ataque=0.002, caida=0.03), 0.0)
    y = poner(y, sen(1000, 0.09, ataque=0.002, caida=0.04), 0.06)
    return y, 0.35


def minimal_ui_toggle_off():
    y = silencio(0.16)
    y = poner(y, sen(1000, 0.07, ataque=0.002, caida=0.03), 0.0)
    y = poner(y, sen(700, 0.09, ataque=0.002, caida=0.04), 0.06)
    return y, 0.33


def minimal_ui_deslizar():
    d = 0.2
    y = ruido_filtrado(d, 400, 1600) * np.sin(np.pi * t_(d) / d) ** 2
    return y, 0.25


def minimal_ui_hecho():
    y = silencio(0.5)
    y = poner(y, sen(659.25, 0.3, ataque=0.005, caida=0.12), 0.0)
    y = poner(y, sen(987.77, 0.4, ataque=0.005, caida=0.15), 0.09)
    return y, 0.45


def minimal_ui_error():
    return sen(220, 0.25, ataque=0.004, caida=0.09), 0.4


# --------------------------------------------------------------------------------------
# LOTE periodico: máquina de escribir, campanilla, papel, telégrafo
# --------------------------------------------------------------------------------------

def clack(grave=140, brillo=3500, dur=0.05, fuerza=1.0):
    """Golpe de tecla: un chasquido de ruido y un golpe grave de madera o metal."""
    n = int(SR * dur)
    chasquido = ruido_filtrado(dur, 1200, brillo + 2500) * env(n, ataque=0.0005, caida=0.006)
    golpe = np.sin(2 * np.pi * grave * t_(dur)) * env(n, ataque=0.0008, caida=0.014)
    return cerrar(fuerza * (0.9 * chasquido + 0.7 * golpe), 4)


def ding(f, dur=0.8, caida=0.3):
    """Campanilla de máquina de escribir: aguda y metálica."""
    return campana(f, dur, caida=caida, brillo=1.2)


def papel(dur, f1=1200, f2=7000, nivel=1.0):
    """Roce de papel: ruido con una envolvente irregular, como fibras que se rozan."""
    n = int(SR * dur)
    r = ruido_filtrado(dur, f1, f2)
    irregular = np.abs(lp(RNG.standard_normal(n), 60, 1))
    irregular = irregular / (irregular.max() + 1e-9)
    ventana = np.sin(np.pi * np.arange(n) / n) ** 1.5
    return nivel * r * (0.35 + 0.65 * irregular) * ventana


def periodico_alarma_reposo():
    return ding(1568, 1.4, caida=0.45), 0.4


def periodico_alarma_aviso():
    y = silencio(1.8)
    y = poner(y, ding(2093, 0.9, caida=0.3), 0.0)
    y = poner(y, 0.9 * ding(2093, 0.9, caida=0.3), 0.55)
    return y, 0.6


def periodico_alarma_urgente():
    """Tres golpes de campanilla de mostrador, cada uno con su tecla. Bucle de 1,2 s."""
    y = silencio(1.2)
    for k in (0.0, 0.3, 0.6):
        y = poner(y, clack(180, 3000, 0.04, 0.5), k)
        y = poner(y, ding(2637, 0.28, caida=0.12), k + 0.01)
    return y, 0.75


def periodico_alarma_critico():
    """Telégrafo con la señal SOS (··· −−− ···), con el clic de la llave al empezar y acabar."""
    u = 0.06
    y = silencio(34 * u)
    t = 0.0

    def tono(unidades):
        nonlocal y, t
        d = unidades * u
        y = poner(y, bip(800, d, armonicos=(1.0, 0.15)), t)
        y = poner(y, clack(260, 2500, 0.02, 0.35), t)
        y = poner(y, clack(200, 2000, 0.02, 0.25), t + d - 0.015)
        t += d + u

    for letra in ((1, 1, 1), (3, 3, 3), (1, 1, 1)):
        for e in letra:
            tono(e)
        t += 2 * u
    return y, 0.8


def periodico_aviso_previo():
    y = silencio(0.8)
    y = poner(y, clack(150, 3500, 0.05, 0.8), 0.0)
    y = poner(y, ding(1568, 0.65, caida=0.2), 0.06)
    return y, 0.5


def periodico_reloj_tic():
    return clack(160, 2500, 0.035), 0.5


def periodico_reloj_flip():
    """Una hoja que se gira: roce de papel y un golpecito al caer."""
    y = silencio(0.34)
    y = poner(y, papel(0.22, 900, 6500, 0.9), 0.0)
    y = poner(y, clack(110, 2200, 0.05, 0.8), 0.23)
    return y, 0.55


def periodico_ui_clic():
    return clack(200, 3000, 0.03, 0.8), 0.35


def periodico_ui_toggle_on():
    y = silencio(0.14)
    y = poner(y, clack(180, 3000, 0.035, 0.7), 0.0)
    y = poner(y, clack(260, 3500, 0.035, 0.8), 0.07)
    return y, 0.4


def periodico_ui_toggle_off():
    y = silencio(0.14)
    y = poner(y, clack(260, 3500, 0.035, 0.7), 0.0)
    y = poner(y, clack(150, 2500, 0.035, 0.8), 0.07)
    return y, 0.38


def periodico_ui_deslizar():
    return papel(0.3, 1500, 7500, 1.0), 0.4


def periodico_ui_hecho():
    """Fin de línea: la tecla y la campanilla del carro."""
    y = silencio(0.8)
    y = poner(y, clack(150, 3000, 0.05, 0.6), 0.0)
    y = poner(y, ding(2093, 0.7, caida=0.28), 0.05)
    return y, 0.5


def periodico_ui_error():
    """Tecla atascada: dos golpes secos y un golpe sordo."""
    y = silencio(0.45)
    y = poner(y, clack(75, 1800, 0.06, 1.0), 0.0)
    y = poner(y, clack(75, 1800, 0.06, 1.0), 0.13)
    y = poner(y, 0.6 * sen(90, 0.2, ataque=0.002, caida=0.06), 0.14)
    return y, 0.55


LOTES = {
    "base": (7, {r: globals()["base_" + r.replace("-", "_")] for r in ROLES}),
    "neon": (11, {r: globals()["neon_" + r.replace("-", "_")] for r in ROLES}),
    "minimal": (13, {r: globals()["minimal_" + r.replace("-", "_")] for r in ROLES}),
    "periodico": (17, {r: globals()["periodico_" + r.replace("-", "_")] for r in ROLES}),
}


def guardar_wav(ruta, y, nivel):
    pico = np.max(np.abs(y)) or 1.0
    y = y / pico * nivel  # normaliza el pico y aplica el volumen relativo del sonido
    n = int(SR * 0.006)
    y[-n:] *= np.linspace(1, 0, n)
    datos = (np.clip(y, -1, 1) * 32767).astype("<i2")
    with wave.open(str(ruta), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(datos.tobytes())


def main():
    destino = Path(sys.argv[1] if len(sys.argv) > 1 else "sounds")
    solo = set(sys.argv[2:])  # opcional: nombres de lotes
    ffmpeg = shutil.which("ffmpeg")
    for lote, (semilla, sonidos) in LOTES.items():
        if solo and lote not in solo:
            continue
        usar_semilla(semilla)
        carpeta = destino / lote
        carpeta.mkdir(parents=True, exist_ok=True)
        for nombre in ROLES:
            y, nivel = sonidos[nombre]()
            wav = carpeta / f"{nombre}.wav"
            guardar_wav(wav, y, nivel)
            if ffmpeg:
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "4", str(carpeta / f"{nombre}.ogg")], check=True)
                wav.unlink()
        print("ok", lote)


if __name__ == "__main__":
    main()

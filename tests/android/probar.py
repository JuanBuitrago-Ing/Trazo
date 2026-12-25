"""Instala el APK en un Android de verdad (emulado) y lo usa como una persona."""
import base64
import os
import re
import subprocess
import sys
import time

from PIL import Image

PKG = 'app.trazo.cuadernos'
APK = sys.argv[1] if len(sys.argv) > 1 else 'public/Trazo.apk'
failed = []


def adb(*a, raw=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=120)
    return r.stdout if raw else (r.stdout + r.stderr).decode(errors='replace').strip()


def sh(cmd):
    return adb('shell', cmd)


def ok(name, good, extra=''):
    print('ok  ' if good else 'FALLA', name, extra, flush=True)
    if not good:
        failed.append(name)


def tree():
    out = sh('rm -f /sdcard/v.xml; uiautomator dump /sdcard/v.xml')
    return sh('cat /sdcard/v.xml') if 'dumped' in out else out


def find(text, xml=None):
    for node in re.findall(r'<node [^>]*>', xml or tree()):
        label = ' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"', node))
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node)
        if text in label and b:
            x0, y0, x1, y1 = map(int, b.groups())
            if x1 > x0 and y1 > y0:
                return (x0 + x1) // 2, (y0 + y1) // 2
    return None


def seen(text, wait=40):
    end = time.time() + wait
    while time.time() < end:
        at = find(text)
        if at:
            return at
        time.sleep(1)
    return None


def tap(text, wait=40):
    at = seen(text, wait)
    if not at:
        xml = tree()
        shot('falta')
        ok(f'tocar {text}', False, ' | '.join(t for t in re.findall(r'(?:text|content-desc)="([^"]+)"', xml))[:600] or xml[:300])
        return False
    sh(f'input tap {at[0]} {at[1]}')
    time.sleep(1.5)
    return True


def shot(name):
    """La captura va en el registro, porque es lo único que se puede leer desde afuera."""
    png = adb('exec-out', 'screencap', '-p', raw=True)
    open('/tmp/s.png', 'wb').write(png)
    im = Image.open('/tmp/s.png').convert('RGB')
    im.thumbnail((900, 900))
    im.save('/tmp/s.jpg', quality=55)
    data = base64.b64encode(open('/tmp/s.jpg', 'rb').read()).decode()
    print(f'CAPTURA {name} {len(data)}')
    for i in range(0, len(data), 4000):
        print(f'IMG {name} {data[i:i + 4000]}')
    sys.stdout.flush()


sh('settings put global window_animation_scale 0')
print(sh('dumpsys webviewupdate | grep -i "current webview"'))
r = adb('install', '-r', APK)
ok('se instala', 'Success' in r, r[-200:])
sh('logcat -c')
print(sh(f'am start -W -n {PKG}/.Main'))
time.sleep(9)
ok('sigue abierta', PKG in sh('dumpsys activity activities | grep -iE "resumedactivity"'))
xml = tree()
if 'Falta una actualiz' in xml:
    print('WebView viejo: la app lo avisa')
    shot('aviso')
    sys.exit(0)
# La primera vez pregunta si quiere ver la guía.
tap('Ahora no')
xml = tree()
for _ in range(12):
    if find('Nuevo cuaderno', xml):
        break
    time.sleep(3)
    xml = tree()
shot('biblioteca')
ok('se ve la biblioteca', find('Nuevo cuaderno', xml) is not None)

if tap('Dibujo') and tap('Colorear') and tap('Ballena'):
    time.sleep(5)
    size = [int(n) for n in re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]]
    rot = 'SurfaceOrientation: 1' in sh('dumpsys input') or 'SurfaceOrientation: 3' in sh('dumpsys input')
    w, h = (max(size), min(size)) if rot else size
    sh(f'input tap {w // 2} {h * 45 // 100}')
    time.sleep(2)
    shot('lamina')
    ok('se puede deshacer', seen('Deshacer') is not None)
    tap('Exportar')
    tap('Descargar')
    time.sleep(5)
    files = sh('ls -l /sdcard/Download/Trazo')
    ok('guarda la imagen en Descargas', '.png' in files, files)
    tap('Exportar')
    tap('Compartir')
    time.sleep(5)
    top = sh('dumpsys activity activities | grep -iE "resumedactivity"')
    ok('abre el menú de compartir', 'hooser' in top or 'esolver' in top, top[:200])
    shot('compartir')
    sh('input keyevent BACK')
    time.sleep(2)
    if tap('Ideas para dibujar') and tap('Video de tu'):
        # Si el primer formato falla, se graba otra vez: el botón se enciende al terminar.
        end = time.time() + 70
        while time.time() < end and not re.search(r'<node [^>]*text="Descargar"[^>]*enabled="true"', tree()):
            time.sleep(1)
        shot('video')
        tap('Descargar')
        time.sleep(4)
        files = sh('ls -l /sdcard/Download/Trazo')
        ok('guarda el video', '.mp4' in files or '.webm' in files, files)
        tap('Cerrar')
    sh('input keyevent BACK')
    time.sleep(3)
    ok('el botón de volver lleva a los cuadernos', seen('Abrir Dibujo del') is not None)
    sh(f'am force-stop {PKG}')
    sh(f'am start -W -n {PKG}/.Main')
    ok('los cuadernos siguen al cerrar y abrir', seen('Abrir Dibujo del') is not None)
    r = adb('install', '-r', APK)
    sh(f'am start -W -n {PKG}/.Main')
    ok('los cuadernos siguen al actualizar', seen('Abrir Dibujo del') is not None)
    if tap('Animar') and tap('Colibr') and tap('Pasear') and tap('En 24 cuadros'):
        time.sleep(3)
        shot('animacion')
        ok('la animación se reproduce', seen('Parar') is not None)
        tap('Parar')
        ok('hace los cuadros', seen('Cuadro 3') is not None)
        sh('input keyevent BACK')
        time.sleep(3)
    ok('la animación queda en Dibujo', seen('Abrir Animaci') is not None)
    if tap('Animar') and tap('Tuc') and tap('Saltar') and tap('En un solo cuadro'):
        ok('queda en un solo cuadro', seen('Guardar en Mis personajes') is not None)
        time.sleep(1)
        shot('personaje')
        sh('input keyevent BACK')
        time.sleep(3)
    tap('Notas')
    tap('Nota r')
    time.sleep(3)
    if tap('Audio'):
        tap('Grabar')
        time.sleep(2)
        ok('pide permiso de micrófono', find('Trazo') is not None and 'ermission' in sh('dumpsys activity activities | grep -iE "resumedactivity"'))
        shot('micro')

# Una app de prueba, firmada con otra llave, que ya tiene una versión nueva esperándola en internet.
if os.path.exists('tests/android/vieja.apk'):
    adb('uninstall', PKG)
    r = adb('install', 'tests/android/vieja.apk')
    ok('se instala la app vieja', 'Success' in r, r[-200:])
    sh(f'am start -W -n {PKG}/.Main')
    tap('Ahora no')
    tap('Nota r')
    time.sleep(3)
    sh('input keyevent BACK')
    ok('hay un cuaderno', seen('Abrir Nota del') is not None)
    ok('avisa que hay versión nueva', seen('Trazo 9.9 est', 90) is not None)
    shot('novedad')
    tap('Actualizar')
    time.sleep(9)

    def version(n, name):
        tap('Más opciones')
        ok(name, seen(f'tienes la {n}', 15) is not None)
        sh('input keyevent BACK')
        time.sleep(1)

    ok('el cuaderno sigue', seen('Abrir Nota del') is not None)
    version('9.9', 'usa la versión nueva')
    shot('actualizada')
    sh(f'am force-stop {PKG}')
    sh(f'am start -W -n {PKG}/.Main')
    ok('el cuaderno sigue al volver a abrir', seen('Abrir Nota del') is not None)
    version('9.9', 'la versión nueva se queda')
    # Una versión dañada: la app tiene que volver sola a la anterior.
    print(adb('root'))
    time.sleep(4)
    adb('wait-for-device')
    sh(f'am force-stop {PKG}')
    d = f'/data/data/{PKG}/files/versiones'
    print(sh(f'cp -r {d}/99 {d}/100 && echo "nada" > {d}/100/index.html && printf "100\\n10.0\\n" > {d}/100/version.txt && chown -R $(stat -c %u:%g {d}/99) {d}/100 && restorecon -R {d}; ls -l {d}'))
    sh(f'am start -W -n {PKG}/.Main')
    time.sleep(14)
    ok('una versión dañada se deja sola', seen('Abrir Nota del', 60) is not None)
    version('9.9', 'vuelve a la anterior')

log = sh('logcat -d -s AndroidRuntime:E chromium:W chromium:E')
print(log[-3000:])
# uiautomator, el programa que lee la pantalla, a veces se cierra solo: aquí cuenta la app.
ok('sin cierres inesperados', f'Process: {PKG}' not in log)
print('FALLAS', failed)
sys.exit(1 if failed else 0)

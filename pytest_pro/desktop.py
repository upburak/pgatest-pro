"""
Terminal penceresi açmadan çalışan masaüstü modu.

Sunucu arka planda çalışır; her şey öğretmen panelinden yönetilir (adres, QR, şifre,
sınavı açma/kapatma, sunucuyu kapatma). Panel, Edge veya Chrome varsa sekmesiz bir
uygulama penceresinde, yoksa varsayılan tarayıcıda açılır.
Paketlenmiş uygulamanın (Windows .exe, Mac .app) giriş noktası: uygulama.py.
"""
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser

from .app import _env_int, create_app, data_dir
from .routes.common import get_local_ip

def teacher_key(path=None):
    """Bu kurulumun öğretmen şifresi: ilk açılışta üretilir, sonraki açılışlarda aynısı kullanılır."""
    path = path or os.path.join(data_dir(), ".ogretmen-sifresi")
    try:
        with open(path, encoding="utf-8") as f:
            key = f.read().strip()
    except OSError:
        key = ""
    if not key:
        key = f"{secrets.randbelow(900000) + 100000}"
        with open(path, "w", encoding="utf-8") as f:
            f.write(key + "\n")
    return key


def port_state(port):
    """'ours': bu portta PGA Test Pro çalışıyor, 'busy': başka bir program kullanıyor, 'free': boş."""
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1):
            pass
    except OSError:
        return "free"
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/status", timeout=2) as r:
            return "ours" if "question_count" in json.load(r) else "busy"
    except (OSError, ValueError):
        return "busy"


def panel_url(port, key):
    # Şifre URL parçasında (#) taşınır: sunucuya ve kayıtlara gitmez, panel okuyunca adresten siler.
    return f"http://127.0.0.1:{port}/ogretmen#sifre={key}"


def _app_browsers():
    """Sekmesiz uygulama penceresi açabilen tarayıcılar (--app)."""
    if os.name == "nt":
        roots = [os.environ.get(k) for k in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA")]
        rels = [r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"]
        return [os.path.join(root, rel) for root in roots if root for rel in rels]
    if sys.platform == "darwin":
        return ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]
    return [shutil.which(n) or "" for n in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge")]


def open_panel(port, key):
    url = panel_url(port, key)
    if os.environ.get("PGA_TARAYICI") == "0":  # testlerde pencere açılmasın
        return
    for exe in _app_browsers():
        if exe and os.path.isfile(exe):
            try:
                subprocess.Popen([exe, f"--app={url}", "--window-size=1366,860"])
                return
            except OSError:
                continue
    webbrowser.open(url)


def message(text, error=False):
    """Konsol olmadığı için uyarılar pencere olarak gösterilir (Windows, Mac); ayrıca kayda yazılır."""
    print(text, file=sys.stderr)
    if os.name == "nt":
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, "PGA Test Pro", 0x10 if error else 0x40)
    elif sys.platform == "darwin":
        # Metin argüman olarak geçer; tırnak kaçışı gerekmez.
        subprocess.run(["osascript", "-e", "on run argv", "-e",
                        'display dialog (item 1 of argv) buttons {"Tamam"} with title "PGA Test Pro"',
                        "-e", "end run", text], check=False)


def _open_when_ready(port, key):
    for _ in range(100):  # en fazla 10 sn
        if port_state(port) == "ours":
            open_panel(port, key)
            return
        time.sleep(0.1)


def run():
    port = _env_int("PYTEST_PORT", 5000, 1, 65535)
    key = os.environ.get("PYTEST_SIFRE") or teacher_key()
    state = port_state(port)
    if state == "ours":  # zaten açık: yalnızca paneli göster
        open_panel(port, key)
        return 0
    if state == "busy":
        message(f"{port} numaralı port başka bir program tarafından kullanılıyor.\n"
                "O programı kapatıp yeniden deneyin.", error=True)
        return 1

    from waitress import create_server

    app = create_app(teacher_key=key, port=port)
    try:
        server = create_server(app, host="0.0.0.0", port=port, threads=16)
    except OSError as exc:
        message(f"Sunucu başlatılamadı: {exc}", error=True)
        return 1
    # Panelden "Sunucuyu kapat": yanıt gittikten sonra sunucu kapanır, süreç sona erer.
    app.extensions["pga_kapat"] = lambda: threading.Timer(0.5, server.close).start()
    print(f"PGA Test Pro açıldı: öğrenci adresi http://{get_local_ip()}:{port}", flush=True)
    threading.Thread(target=_open_when_ready, args=(port, key), daemon=True).start()
    server.run()
    print("PGA Test Pro kapandı.", flush=True)
    return 0

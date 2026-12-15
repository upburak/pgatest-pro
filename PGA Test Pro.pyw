"""
PGA Test Pro - terminal penceresi açmadan başlatır. Windows'ta bu dosyaya çift tıklayın.

İlk açılışta proje klasöründe ayrı bir Python ortamı (.venv) kurulur ve paketler yüklenir.
Ardından sunucu arka planda başlar, öğretmen paneli kendiliğinden açılır.
Ayrıntılı kayıt: pgatest-pro.log (bir sorun olursa bu dosyaya bakın).
"""
import os
import subprocess
import sys
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
VENV = os.path.join(ROOT, ".venv")
WIN = os.name == "nt"
VENV_PYW = os.path.join(VENV, "Scripts", "pythonw.exe") if WIN else os.path.join(VENV, "bin", "python")
VENV_PY = os.path.join(VENV, "Scripts", "python.exe") if WIN else os.path.join(VENV, "bin", "python")
LOG = os.path.join(ROOT, "pgatest-pro.log")
NO_WINDOW = 0x08000000 if WIN else 0  # CREATE_NO_WINDOW: alt süreçler de konsol açmasın


def message(text, error=False):
    print(text, file=sys.stderr)
    if WIN:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, "PGA Test Pro", 0x10 if error else 0x40)


def open_log():
    if os.path.exists(LOG) and os.path.getsize(LOG) > 1_000_000:  # kayıt şişmesin
        os.replace(LOG, LOG + ".eski")
    return open(LOG, "a", encoding="utf-8", buffering=1)


def in_project_env():
    return os.path.normcase(os.path.realpath(sys.prefix)) == os.path.normcase(os.path.realpath(VENV))


def prepare(log):
    """Ortamı kurar ya da paketleri denetler. Başarılıysa True."""
    def run(args):
        return subprocess.run(args, cwd=ROOT, stdout=log, stderr=log, creationflags=NO_WINDOW).returncode == 0

    if not os.path.exists(VENV_PY):
        threading.Thread(target=message, daemon=True, args=(
            "İlk açılış: gerekli dosyalar kuruluyor. Bu 1-2 dakika sürebilir.\n"
            "Bitince öğretmen paneli kendiliğinden açılır.",)).start()
        if not run([sys.executable, "-m", "venv", VENV]):
            message("Python ortamı oluşturulamadı. Klasöre yazma izni olduğundan emin olun.\n"
                    f"Ayrıntı: {LOG}", error=True)
            return False
    if not run([VENV_PY, "-m", "pip", "install", "--disable-pip-version-check", "-q", "-r",
                os.path.join(ROOT, "requirements.txt")]):
        message("Paketler kurulamadı. İlk açılışta internet bağlantısı gerekir; bağlantıyı denetleyip "
                f"yeniden deneyin.\nAyrıntı: {LOG}", error=True)
        return False
    return True


def main():
    log = open_log()
    if not in_project_env():
        if prepare(log):
            # Kendini proje ortamında, konsolsuz olarak yeniden başlat.
            subprocess.Popen([VENV_PYW, os.path.abspath(__file__)], cwd=ROOT, stdout=log, stderr=log,
                             creationflags=NO_WINDOW)
        return
    sys.stdout = sys.stderr = log  # pythonw'da konsol yok; çıktılar kayda gider
    sys.path.insert(0, ROOT)
    try:
        from pytest_pro.desktop import run
        sys.exit(run())
    except Exception as exc:  # beklenmeyen hata kullanıcıya pencereyle bildirilir
        import traceback
        traceback.print_exc()
        message(f"PGA Test Pro beklenmedik bir hatayla durdu:\n{exc}\n\nAyrıntı: {LOG}", error=True)
        sys.exit(1)


if __name__ == "__main__":
    main()

"""
PGA Test Pro masaüstü uygulamasının giriş noktası (Windows .exe ve Mac uygulaması bundan üretilir).

Terminal penceresi açılmaz: sunucu arka planda başlar, öğretmen paneli kendiliğinden açılır.
Çıktılar, uygulama verisi klasöründeki pgatest-pro.log dosyasına yazılır.
"""
import os
import sys

from pytest_pro.app import data_dir

if getattr(sys, "frozen", False) or sys.stdout is None:  # pencere uygulamasında konsol yok
    log = open(os.path.join(data_dir(), "pgatest-pro.log"), "a", encoding="utf-8", buffering=1)
    sys.stdout = sys.stderr = log

from pytest_pro.desktop import run  # noqa: E402

if __name__ == "__main__":
    sys.exit(run())

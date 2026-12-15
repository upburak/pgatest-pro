#!/usr/bin/env bash
# Paketlenmiş uygulamayı tarayıcı açmadan çalıştırır; sunucu, sayfalar ve panelden kapatma çalışıyor mu bakar.
# Kullanım: bash .github/duman-testi.sh "<uygulama dosyası>"
set -u
EXE="$1"
PORT=5077
export PGA_TARAYICI=0 PYTEST_PORT=$PORT PYTEST_SIFRE=duman123
TEMP_KOK="${RUNNER_TEMP:-/tmp}"
export PGA_VERI_KLASORU="${TEMP_KOK//\\//}/pga-veri-$$"  # Windows: D:\a\_temp -> D:/a/_temp
URL="http://127.0.0.1:$PORT"
hata() { echo "HATA: $1"; cat "$PGA_VERI_KLASORU/pgatest-pro.log" 2>/dev/null; kill "$PID" 2>/dev/null; exit 1; }

"$EXE" &
PID=$!
for _ in $(seq 90); do curl -sf "$URL/api/status" >/dev/null && break; sleep 1; done
curl -sf "$URL/api/status" | grep -q question_count || hata "sunucu açılmadı"
for p in / /ogretmen /pratik /static/atolye/akis.html /static/atolye/algoritma.html /static/js/diagram.js; do
  curl -sf -o /dev/null "$URL$p" || hata "$p açılmadı"
done
curl -sf -H "X-Ogretmen-Sifre: $PYTEST_SIFRE" "$URL/api/info" | grep -q '"desktop": *true' || hata "masaüstü modu değil"
curl -sf -X POST -H "X-Ogretmen-Sifre: $PYTEST_SIFRE" "$URL/api/kapat" >/dev/null || hata "kapatma isteği reddedildi"
for _ in $(seq 20); do kill -0 "$PID" 2>/dev/null || break; sleep 1; done
kill -0 "$PID" 2>/dev/null && hata "uygulama kapanmadı"
test -f "$PGA_VERI_KLASORU/results.db" || hata "veritabanı veri klasöründe değil"
test -f "$PGA_VERI_KLASORU/pgatest-pro.log" || hata "kayıt dosyası yok"
echo "Duman testi geçti."

# PGA Test Pro

**Programlamaya Giriş ve Algoritma** dersi için yerel ağda çalışan sınav ve pratik ortamı. Öğretmen üniteleri, süreyi ve soru sayısını seçer. Öğrenciler tarayıcıdan katılır. Cevaplar sunucuda puanlanır, sınav sonuçları SQLite veritabanında saklanır.

## Kurulum

Python 3.9 veya üstü gerekir. Projeyi bir klasöre çıkarın. Windows'ta `baslat.bat`, macOS'ta `baslat.command` dosyasını açın. İlk kurulum paketleri internetten indirir. macOS veya Linux terminalinden başlatmak için:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python server.py
```

Öğretmen paneline `/ogretmen` adresinden konsolda verilen şifreyle girin. Öğrenciler konsoldaki yerel ağ adresini açabilir veya paneldeki QR kodu okutabilir. Pratik modunu açtığınızda `/pratik` kullanılabilir. Panelden sınav sonuçlarını CSV olarak indirebilirsiniz.

## Soru bankası

Kaynak kitap MEB, *Bilişim Teknolojileri ve Yazılım — Programlamaya Giriş ve Algoritma* (2025, ISBN 978-975-11-9130-4). Üniteler kitabın sırasındadır. Sorular bu proje için yazılmıştır.

| Ünite | Kitap sayfaları | Soru |
|---|---|---:|
| Bilişim Teknolojilerinin Programlamadaki Yeri | 12–39 | 25 |
| Algoritma ile Problem Çözme ve Akış Diyagramı | 40–81 | 105 |
| Programlamanın Temel Kavramları | 82–121 | 80 |
| Algoritma ve Akış Diyagramını Test Etme | 122–161 | 70 |
| İleri Düzey Algoritma Uygulamaları | 162–193 | 70 |

Bankada **350 soru örneği** vardır. Bunların 215'i 43 algoritma ve problem türünün beşer sayısal varyasyonudur. Diğer 135 soru farklı kavram ve durumları ele alır. Sorular doğru/yanlış ve kısa cevap biçimindedir.

Soru metinleri `pytest_pro/questions/units/*.psv` dosyalarındadır. Konu ve soru türü dökümü için `python -m pytest_pro.questions.mufredat` komutunu kullanın.

Altyapı [PyTest Pro](https://github.com/upburak/pytest-pro) projesinden uyarlanmıştır. Testler için sanal ortamda `python -m pip install -r requirements-dev.txt` ve ardından `python -m pytest` komutlarını çalıştırın.

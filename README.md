# PGA Test Pro

**Programlamaya Giriş ve Algoritma** dersi için yerel ağda çalışan sınav ve pratik ortamı. Öğretmen üniteleri, süreyi ve soru sayısını seçer. Öğrenciler tarayıcıdan katılır. Cevaplar sunucuda puanlanır, sınav sonuçları SQLite veritabanında saklanır.

## Kurulum

Python 3.9 veya üstü gerekir. Projeyi bir klasöre çıkarın.

**Windows (önerilen):** `PGA Test Pro.pyw` dosyasına çift tıklayın. Terminal penceresi açılmaz. İlk açılışta gerekli paketler internetten kurulur (1-2 dakika). Ardından öğretmen paneli kendiliğinden, şifre girmeden açılır. Her şey bu tek ekrandan yönetilir: öğrenci adresi ve QR kodu, öğretmen şifresi (**Göster** düğmesi), sınavı açma/kapatma ve **Sunucuyu kapat**. Panel penceresini kapatsanız da sunucu çalışmaya devam eder; dosyaya yeniden çift tıklamak paneli tekrar açar. Öğretmen şifresi ilk açılışta üretilir ve `.ogretmen-sifresi` dosyasında saklanır. Bir sorun olursa ayrıntılar `pgatest-pro.log` dosyasındadır.

Konsol penceresiyle başlatmak isterseniz Windows'ta `baslat.bat`, macOS'ta `baslat.command` dosyasını açın. macOS veya Linux terminalinden başlatmak için:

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
| Bilişim Teknolojilerinin Programlamadaki Yeri | 12–39 | 35 |
| Algoritma ile Problem Çözme ve Akış Diyagramı | 40–81 | 140 |
| Programlamanın Temel Kavramları | 82–121 | 91 |
| Algoritma ve Akış Diyagramını Test Etme | 122–161 | 75 |
| İleri Düzey Algoritma Uygulamaları | 162–193 | 75 |

Bankada **416 soru örneği** vardır. Bunların 215'i 43 algoritma ve problem türünün beşer sayısal varyasyonudur. Diğer 177 soru farklı kavram ve durumları ele alır. Algoritma yazma ve akış diyagramı çizme veya tamamlama için 24 uygulamalı görev vardır.

Öğretmen sınav ayarlarından basit, orta, zor veya karma düzeyini seçebilir. Zorluk etiketleri kavram tanıma, uygulama ve çok adımlı akıl yürütme ölçütleriyle soru grubu bazında belirlenmiştir. Seçili ünitelerde veya türde yeterli soru yoksa ayarlar kaydedilmez. Karma sınavda mevcut düzeyler sırayla tercih edilir.

İkinci ünite seçiliyken “Algoritma yazma ve diyagram çizme soruları ekle” seçeneğinden her türün sayısı ayrı ayrı belirlenir. Her düzeydeki kullanılabilir soru sayısı farklıdır. Öğrenci şekil araçlarıyla diyagramı oluşturur. Bağlantı için kaynak ve hedef şekillerin başlıklarına sırayla tıklanır. Bağlantılar listesinde ok silinebilir ve etiketi değiştirilebilir.

Algoritma ve diyagram yanıtları öğretmen incelemesi bekler. Öğretmen her cevabı doğru veya yanlış olarak işaretleyip isteğe bağlı not bırakabilir. Tüm incelemeler tamamlandığında başarı yüzdesi gösterilir. Öğrenci sonuç ekranını açık tuttuğunda sonuç kendiliğinden güncellenir. Bu sorular pratik modundaki otomatik değerlendirmeye dahil edilmez.

Soru metinleri `pytest_pro/questions/units/*.psv` dosyalarındadır. Konu ve soru türü dökümü için `python -m pytest_pro.questions.mufredat` komutunu kullanın.

Altyapı [PyTest Pro](https://github.com/upburak/pytest-pro) projesinden uyarlanmıştır. Testler için sanal ortamda `python -m pip install -r requirements-dev.txt` ve ardından `python -m pytest` komutlarını çalıştırın.

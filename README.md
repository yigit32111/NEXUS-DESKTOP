# Nexus Desktop

Windows 11 x64 için **0.1.0 önizleme**. Tauri 2, WebView2, React, TypeScript ve Rust ile geliştiriliyor. Ana web projesi [yigit32111/nexus](https://github.com/yigit32111/nexus).

## Kullanım

- **Nexus Bulut** mevcut Nexus hesabını ayrı bir pencerede açar. Web sürümünün oturumu ve özellikleri kullanılır. Bağlantı gerekir. Bu pencere yalnız Nexus adresinde gezinir, açılır pencereler kapalıdır. Başka site gerektiren işlemler için tarayıcıyı kullan.
- **Yerel sohbet** için [Ollama](https://ollama.com/download/windows) kur ve bir sohbet modeli indir. Örneğin PowerShell’de `ollama pull qwen3:1.7b` çalıştır. Uygulamada **Yerel modeller → Listeyi yenile** seçeneğini kullan. Model indirme ve donanım gereksinimleri Ollama’ya bağlıdır.
- Enter gönderir, Shift+Enter yeni satır açar. Ctrl+N yeni sohbet, Ctrl+K arama açar. Yanıt üretimini durdurabilir, kesilen yanıtı yeniden deneyebilir ve metni kopyalayabilirsin.
- Geçmiş varsayılan olarak bellektedir. **Ayarlar** bölümünde saklamayı açarsan sohbetler o Windows profilinin WebView2 deposunda düz metin olarak tutulur. Ortak bilgisayarda bu seçeneği kapalı tut. Kapatma onayı yerel sohbetleri ve taslakları temizler. Bulut oturumunu sonlandırmak için bulut penceresinden çıkış yap.

## Sınırlar

Uygulama yerel mesajları Nexus Bulut’a iletmez. Rust, Ollama için yalnız `http://127.0.0.1:11434` adresini kullanır. HTTP yönlendirmeleri ve sistem proxy’si bu bağlantıda kapalıdır. Model listesi ve model bilgisi her gönderimde kontrol edilir. Uzak olduğu bildirilen modeller reddedilir. Yerel servisin güvenilir olması gerekir. [Ollama’nın tamamen yerel modu](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) için `OLLAMA_NO_CLOUD=1` ayarı kullanılabilir.

İstekler son 15 tamamlanmış soru ve yanıt çifti ile yeni mesajdan oluşur. Toplam UTF-8 metni 256 KiB ile sınırlıdır. Eski çiftler gerektiğinde bağlamdan çıkar. Eksik yanıtlar yeni isteğe eklenmez. Model çıktısındaki HTML, bağlantı hedefleri ve harici görseller çalıştırılmaz.

Yalnız yerel `main` penceresi dört uygulama komutuna erişebilir. Bulut penceresine yerel komut, dosya sistemi veya kabuk izni verilmez. Bulut ve yerel sohbetler arasında otomatik aktarım yoktur. Yerel sağlayıcı anahtar kasası, masaüstüne özgü PKCE, imzalı güncelleme ve çevrimdışı bulut kullanımı bu sürümün kapsamı dışındadır.

## Windows’ta geliştirme

[Windows için Tauri önkoşullarını](https://v2.tauri.app/start/prerequisites/), Microsoft C++ Build Tools, WebView2, Rust stable MSVC ve Node.js 24 kur. Depo kökünde çalıştır.

```powershell
npm ci
npm run desktop
```

`npm run dev` yalnız tarayıcı arayüzünü açar. Yerel model bağlantısı masaüstü uygulamasında etkinleşir. Derleme için sunucu veya sağlayıcı anahtarı gerekmez.

### Test ve paketleme

```powershell
npm test
npm run build
npx playwright install chromium
npm run test:ui
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run package:windows
```

Kurulum paketleri `src-tauri/target/release/bundle/nsis` ve `src-tauri/target/release/bundle/msi` altında oluşturulur. [Windows derlemesi](https://github.com/yigit32111/nexus-desktop/actions/workflows/windows.yml) aynı kontrolleri ve paketlemeyi çalıştırır. Başarılı çalışmalarda iki kurucu ve SHA-256 değerleri 14 gün saklanır.

Bu bir geliştirme önizlemesidir. Kurucular kod imzası içermez. Yayından önce temiz Windows 11 üzerinde kurulum, giriş ve çıkış, gerçek model ile akış, yükseltme ve kaldırma testleri ile kod imzalama gerekir. Tarayıcı testi yapay IPC verisi, Rust testi geçici bir yerel HTTP sunucusu kullanır.

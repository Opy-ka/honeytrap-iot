# Script Voiceover Video Proyek Akhir — Kelompok 4 (Kriptografi A)
**Nama File Output Akhir:** `Video_Kelompok4_MQTT_PIR.mp4`  
**Cakupan Wajib:** (1) Proses Instalasi, (2) Pengerjaan, (3) Demo, (4) Pengujian Waktu Enkripsi, Dekripsi & *Key Exchange* (`S0`–`S6`).

> **Petunjuk Rekaman Suara:**  
> Rekam suara masing-masing dengan tempo santai dan jelas (format `.mp3`, `.wav`, atau `.m4a`), lalu simpan di folder proyek (misalnya `suara_1_iqbal.m4a`, `suara_2_rafi.m4a`, `suara_3_miko.m4a`). Nanti saya yang akan merekam seluruh layar UI/terminal dan menggabungkannya menjadi satu video `.mp4` utuh.

---

## Bagian 1 — Muhammad Iqbal Azzahir (`245150307111043`)
**Fokus:** Pembukaan, Identifikasi Algoritma, & **(1) Proses Instalasi** *(Estimasi durasi: ± 1,5 – 2 menit)*

> "Assalamualaikum warahmatullahi wabarakatuh, dan salam sejahtera untuk kita semua. Kami dari **Kelompok 4 kelas Kriptografi A**, Program Studi Teknologi Informasi, Fakultas Ilmu Komputer, Universitas Brawijaya. Perkenalkan, saya **Muhammad Iqbal Azzahir** bersama kedua rekan saya, **Rafi Kamasyamsi** dan **I Kadek Miko Suardana**.
>
> Pada video ini, kami mendemonstrasikan proyek akhir kami berjudul **HoneyTrap IoT**, yaitu sistem keamanan ruang server siber-fisik berbasis **ESP32** yang menggabungkan *network honeypot* empat port, sensor gerak **PIR**, sensor suhu **DHT**, aktuator pengunci rak **Servo SG90**, serta pengamanan transmisi **MQTT over TLS** menggunakan kriptografi pasca-kuantum berstandar **NIST**.
>
> Pada sistem ini, mekanisme keamanan kami petakan secara lengkap: **ML-KEM-512** standar NIST FIPS 203 sebagai algoritma **Key Exchange**, **AES-256-GCM** sebagai **Confidentiality**, **ML-DSA-44** standar NIST FIPS 204 sebagai **Integrity** dan autentikasi pengirim, serta arsitektur **Dual-Core FreeRTOS**, pembatasan klien, dan **Mode Perbaikan** sebagai **Availability**.
>
> Pertama, mari kita lihat **proses instalasi** perangkat lunak dan pustaka kriptografi. Di sisi *edge*, kami menggunakan **Arduino IDE** dengan *board package* ESP32, lalu menyertakan sumber pustaka C **PQClean** untuk `mlkem512` dan `mldsa44` langsung di dalam folder `src/pqc/` agar dapat dikompilasi di ESP32 tanpa library eksternal yang berat, serta modul `mbedtls/gcm.h` dan `ESP32Servo`.
>
> Di sisi server dan *middleware*, kami menginstal **PQC Security Gateway** berbasis Node.js pada port `3005` dengan paket `@noble/post-quantum` dan `mqtt`, menghubungkan **EMQX Cloud Serverless** pada port **TLS 8883**, menjalankan **Node-RED** pada port `1880` sebagai orkestrator sekaligus penguji sabotase paket, **Laravel 12** dengan database **MySQL** pada port `8000`, serta **Next.js** pada port `3000` sebagai dashboard SOC."

---

## Bagian 2 — Rafi Kamasyamsi (`245150700111002`)
**Fokus:** **(2) Pengerjaan & Perakitan** serta **(3) Demo Bagian Awal** *(Estimasi durasi: ± 2 menit)*

> "Terima kasih Iqbal. Saya **Rafi Kamasyamsi** akan menjelaskan tahap **pengerjaan** perangkat keras, alur kode firmware, serta memulai **demonstrasi sistem**.
>
> Pada tahap perakitan perangkat keras, sensor gerak **PIR** dihubungkan ke **GPIO 32** dengan mode `INPUT_PULLDOWN` dan filter *rising-edge debounce* 180 milidetik. Sensor suhu **DHT** dihubungkan ke **GPIO 4**, motor **Servo SG90** sebagai selot pengunci pintu rak dihubungkan ke **GPIO 13** menggunakan *hardware Timer 2* dengan fitur *auto-detach* 450 milidetik agar bebas getaran, **Buzzer** sirine dua nada pada **GPIO 14**, serta tiga **LED indikator** hijau, kuning, dan merah pada **GPIO 25, 26, dan 27**.
>
> Pada pengerjaan firmware `esp32_honeytrap.ino`, karena algoritma *lattice* **ML-KEM-512** dan **ML-DSA-44** membutuhkan memori *stack* sekitar 45 kilobyte, kami mengisolasi seluruh komputasi kriptografi ke dalam *task* **FreeRTOS** khusus bernama `pqcWorkerTask` dengan alokasi *stack* **56 kilobyte** pada Core 1. Setiap data sensor maupun serangan pada port umpan `21, 22, 23, dan 80` akan dienkapsulasi kunci sesinya dengan **ML-KEM-512**, dienkripsi menggunakan **AES-256-GCM**, lalu ditandatangani dengan **ML-DSA-44** menjadi amplop JSON berukuran sekitar **4,6 kilobyte** sebelum dikirim lewat MQTT TLS port 8883.
>
> Sekarang kita masuk ke **demo sistem**. Saat kondisi awal aman, dashboard Next.js menampilkan status **SAFE**, kunci **Rack Servo UNLOCKED 0 derajat**, serta suhu ruang server **26,8 derajat Celsius** dari sensor DHT yang otomatis disimpan dengan kebijakan **retensi 3 jam terakhir** di MySQL.
>
> Ketika ada koneksi masuk ke port umpan **Telnet 23**, ESP32 membalas dengan *dynamic fake banner* berisi suhu nyata ruang server, menaikkan status ke **WARNING**, dan langsung mencatat IP serta *payload* penyerang ke dashboard secara *real-time*."

---

## Bagian 3 — I Kadek Miko Suardana (`245150707111008`)
**Fokus:** **(3) Demo Lanjutan (PIR, Mode Perbaikan, Forensic Logs)** & **(4) Pengujian Waktu `S0`–`S6` + Keamanan *Key Exchange*** *(Estimasi durasi: ± 2 – 2,5 menit)*

> "Terima kasih Rafi. Saya **I Kadek Miko Suardana** akan melanjutkan demo fitur pengamanan fisik ruang server serta memaparkan **pengujian performa dan keamanan Key Exchange**.
>
> Ketika sensor gerak **PIR** mendeteksi penyusup fisik di depan rak server, sistem langsung menetapkan status **CRITICAL** pada port 999, mengaktifkan sirine dan LED merah, serta memutar **Servo SG90 ke posisi 90 derajat** untuk mengunci pintu rak. Admin dapat memulihkan sistem melalui tombol **Safe (Unlock)** di dashboard agar servo kembali terbuka ke 0 derajat.
>
> Selanjutnya, jika teknisi yang sah ingin masuk ruang server untuk pemeliharaan, teknisi wajib login pada fitur **Mode Perbaikan Ruang Server**. Di sini kami memasukkan kredensial `gopi`, sehingga dashboard mengirim perintah `MAINTENANCE_ON` melalui EMQX Cloud ke ESP32. Terlihat status sensor gerak PIR berubah menjadi **BYPASSED**, sehingga teknisi dapat bekerja tanpa memicu alarm. Setelah selesai, mode perbaikan dinonaktifkan dan riwayatnya tercatat di tabel audit.
>
> Untuk melindungi bukti forensik, tab **Forensic Logs** dikunci dengan kata sandi. Setelah verifikasi berhasil, barulah tabel **Audit Perbaikan** dan **Arsip Serangan Forensik** dapat dilihat.
>
> Terakhir, pada **pengujian waktu enkripsi, dekripsi, dan skenario performa S0 hingga S6** yang kami jalankan secara otomatis: pada skenario **S0 Plaintext** waktu prosesnya `0,006 ms` dengan ukuran `106 byte`; **S1 AES-256-GCM** `1,239 ms`; **S2 ML-DSA-44** `48,912 ms`; **S5 khusus Key Exchange ML-KEM-512** memerlukan `3,309 ms` untuk enkapsulasi dan `1,550 ms` untuk dekapsulasi dengan kapsul kunci `768 byte`; sedangkan **S6 Mode Gabungan Penuh Key Exchange plus CIA** memakan total waktu `6,557 ms` di sisi gateway Node.js dan `81,5 ms` di perangkat ESP32 dengan ukuran paket `4,53 kilobyte`.
>
> Pada **uji keamanan Key Exchange dan integritas**, saat kami memanipulasi 1 byte pada *ciphertext* `aes_ct` maupun kapsul kunci `kem_ct` milik **ML-KEM-512**, **PQC Security Gateway** langsung mendeteksi kerusakan tanda tangan **ML-DSA-44** dan menolak paket dengan status **HTTP 403 Forbidden**, sehingga nol baris data palsu masuk ke database. Kami juga memverifikasi bahwa setiap sesi pengiriman menghasilkan `kem_ct` dan kunci sesi AES yang selalu unik.
>
> Demikian demonstrasi dan hasil pengujian proyek **HoneyTrap IoT** dari Kelompok 4. Terima kasih atas perhatiannya, wassalamualaikum warahmatullahi wabarakatuh."

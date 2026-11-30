# 🛡️ HoneyTrap IoT v3.0 — Cyber-Physical Server Room Guard (Post-Quantum Edition)

Sistem **Network Honeypot (Port 21, 22, 23, 80)** dan **Keamanan Fisik Ruang Server** berbasis **ESP32 (Dual-Core FreeRTOS)**, **EMQX Cloud (MQTT over TLS :8883)**, **Node-RED (:1880)**, **PQC Security Gateway Node.js (:3005)**, **Laravel 12 + MySQL (:8000)**, dan **Next.js 16 SOC Dashboard (:3000)**.

Seluruh komunikasi telemetri dan peringatan intrusi diamankan menggunakan **Kriptografi Pasca-Kuantum (PQC) berstandar NIST**:
- **Key Exchange:** `ML-KEM-512` (NIST FIPS 203 — PQClean & `@noble/post-quantum`)
- **Confidentiality (`C`):** `AES-256-GCM` (`mbedtls_gcm` + IV 12-byte acak `esp_random`) + kanal `TLS 8883`
- **Integrity (`I`):** `ML-DSA-44` (NIST FIPS 204) + GCM Auth Tag 16-byte (menolak sabotase 1-byte dengan `HTTP 403`)
- **Availability (`A`):** Isolasi task FreeRTOS Dual-Core (`pqcWorkerTask` stack `56 KB` di Core 1), limit 3 klien honeypot simultan, aksi otonom *offline* (`PIR D32` + `Servo SG90 D13` `90°`), **Mode Perbaikan** berautentikasi, dan *rolling retention* suhu **3 jam terakhir**.

**Kelompok 4 — Kriptografi A (FILKOM Universitas Brawijaya, 2026)**  
- Muhammad Iqbal Azzahir (`245150307111043`)  
- Rafi Kamasyamsi (`245150700111002`)  
- I Kadek Miko Suardana (`245150707111008`)  
- Dosen Pengampu: Ir. Ari Kusyanti, S.T., M.Sc.

---

## 📁 Struktur Folder Proyek

```text
honeytrap-iot/
├── esp32_honeytrap/                  # Firmware ESP32 & Simulasi Wokwi
│   ├── esp32_honeytrap.ino           # Firmware utama (Decoy 21/22/23/80 + PIR + DHT + Servo + PQC)
│   ├── pqc_keys.h                    # Kunci publik ML-KEM-512 Server & kunci privat ML-DSA-44 ESP32
│   ├── diagram.json                  # Skema rangkaian untuk simulator Wokwi
│   ├── wokwi.toml                    # Konfigurasi Wokwi for VS Code + port forwarding (2121/2222/2323/8080)
│   └── src/pqc/                      # Sumber C PQClean (mlkem512, mldsa44, fips202, randombytes_esp32)
├── pqc-gateway/                      # Microservice Node.js Verifikasi & Dekripsi PQC (Port 3005)
│   ├── server.mjs                    # POST /api/pqc/verify-decrypt & POST /api/pqc/command
│   ├── keygen.mjs                    # Generator pasangan kunci baru (opsional)
│   └── keys.json                     # Pasangan kunci Server & ESP32
├── app/Http/Controllers/
│   └── IntrusionController.php       # REST API Laravel (log, temperatures 3h, maintenance, verify-logs)
├── frontend/                         # Dashboard SOC Next.js 16 — Frosted Glassmorphism (Port 3000)
│   └── src/app/page.tsx              # Halaman utama dashboard, Mode Perbaikan, & Brankas Forensic Logs
├── Artefak_Kelompok4_MQTT_PIR/       # Berkas laporan & video akhir siap kumpul
│   ├── Laporan_Kelompok4_MQTT_PIR.docx
│   ├── Pengujian_Kelompok4_MQTT_PIR.docx
│   ├── Wiring_Kelompok4_MQTT_PIR.docx
│   ├── UI_Kelompok4_MQTT_PIR.docx
│   └── Video_Kelompok4_MQTT_PIR.mp4
├── run_full_e2e_tests.mjs            # Skrip uji otomatis S0–S6, API PQC, & Uji Keamanan Key Exchange
├── nodered_honeytrap_flow.json       # Flow Node-RED siap import (EMQX <-> PQC Gateway <-> Sabotase)
└── PANDUAN_PERAKITAN_HARDWARE.md     # Panduan pengabelan hardware ESP32
```

---

## 🚀 Panduan Instalasi dari Awal (`git clone`)

### Prasyarat
- **PHP >= 8.2** & **Composer**
- **Laragon / MySQL 8.x** (default di proyek ini: `127.0.0.1:3307`, database `honeytrap_iot`)
- **Node.js >= 18** & **npm**
- **Node-RED** (`npm install -g --unsafe-perm node-red`)
- **Arduino IDE 2.x** + Board **ESP32 by Espressif Systems** (opsional: **Wokwi for VS Code** untuk simulasi)

### 1. Clone Repositori
```powershell
git clone https://github.com/Opy-ka/honeytrap-iot.git
cd honeytrap-iot
```

### 2. Setup Database & Backend Laravel (Port `8000`)
Pastikan MySQL di Laragon sudah menyala (port `3307`, buat database kosong bernama `honeytrap_iot`), lalu jalankan:
```powershell
composer install
copy .env.example .env
php artisan key:generate
```
Buka `.env` dan sesuaikan koneksi database Anda (jika memakai Laragon MySQL port `3307`):
```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3307
DB_DATABASE=honeytrap_iot
DB_USERNAME=root
DB_PASSWORD=
```
Lalu jalankan migrasi tabel (`intrusions`, `server_temperatures`, `maintenance_logs`):
```powershell
php artisan migrate
```

### 3. Setup PQC Security Gateway (Port `3005`)
```powershell
cd pqc-gateway
npm install
cd ..
```
*(Catatan: `pqc-gateway/keys.json` dan `esp32_honeytrap/pqc_keys.h` sudah disertakan agar langsung cocok. Jangan jalankan `keygen.mjs` kecuali ingin mengganti seluruh pasangan kunci).*

### 4. Setup Frontend Dashboard Next.js (Port `3000`)
```powershell
cd frontend
npm install
cd ..
```

### 5. Setup Middleware Node-RED (Port `1880`)
1. Jalankan `node-red` di terminal, lalu buka `http://127.0.0.1:1880`.
2. Klik menu **☰ (Pojok Kanan Atas) ➔ Import** dan pilih file `nodered_honeytrap_flow.json`.
3. Pastikan node **EMQX** mengarah ke `c10481f8.ala.asia-southeast1.emqxsl.com:8883` (`TLS` aktif, username `gopi`, password `1234`), lalu klik **Deploy**.

---

## ▶️ Cara Menjalankan Seluruh Sistem (4 Terminal)

Buka 4 terminal terpisah di folder proyek dan jalankan secara berurutan:

1. **Terminal 1 — Backend Laravel API (`http://127.0.0.1:8000`)**
   ```powershell
   php artisan serve --host=127.0.0.1 --port=8000
   ```
2. **Terminal 2 — PQC Security Gateway (`http://127.0.0.1:3005`)**
   ```powershell
   cd pqc-gateway
   node server.mjs
   ```
3. **Terminal 3 — Node-RED (`http://127.0.0.1:1880`)**
   ```powershell
   node-red
   ```
4. **Terminal 4 — Next.js SOC Dashboard (`http://localhost:3000`)**
   ```powershell
   cd frontend
   npm run dev
   ```

### Menjalankan Perangkat ESP32 (Fisik atau Wokwi VS Code)
- **Hardware Fisik (Arduino IDE):** Buka `esp32_honeytrap/esp32_honeytrap.ino`, pasang library `PubSubClient`, `ArduinoJson`, dan `ESP32Servo` *(driver DHT & PQClean sudah built-in di sketch)*, atur `WIFI_SSID` & `WIFI_PASSWORD`, lalu **Upload** ke ESP32 DevKit V1.
- **Simulator Wokwi (VS Code):** Atur `WIFI_SSID = "Wokwi-GUEST"` dan `WIFI_PASSWORD = ""`, klik **Sketch ➔ Export Compiled Binary** di Arduino IDE, buka `esp32_honeytrap/diagram.json` di VS Code, tekan `F1` ➔ **Wokwi: Start Simulator**.

---

## 🧪 Cara Mendapatkan Data Pengujian Laporan (`S0`–`S6` & Keamanan *Key Exchange*)

Setelah ke-4 terminal layanan lokal aktif, jalankan skrip uji otomatis berikut dari folder utama proyek untuk menghasilkan tabel metrik **waktu komputasi (`ms`)**, **ukuran paket (`Byte`)**, uji *end-to-end* ke Laravel/MySQL, uji penolakan sabotase `HTTP 403`, dan uji keamanan *Key Exchange* `ML-KEM-512`:

```powershell
node run_full_e2e_tests.mjs
```

### Contoh Output Pengujian & Metrik yang Dihasilkan
1. **Benchmark Skenario `S0`–`S6` (`@noble/post-quantum`):**
   - `S0` Plaintext (`106 B`)
   - `S1` Confidentiality `AES-256-GCM` (`134 B`)
   - `S2` Integrity `ML-DSA-44` (`2526 B`)
   - `S5` *Key Exchange Only* `ML-KEM-512` (`768 B` kapsul `kem_ct` — waktu *encaps* & *decaps*)
   - `S6` Gabungan Penuh `ML-KEM-512 + AES-256-GCM + ML-DSA-44` (`4532 B`)
2. **Uji Live End-to-End (`S6` -> Gateway `:3005` -> Laravel `:8000` -> MySQL `:3307`):**
   - Telemetri Suhu DHT (`Port 997`) → `HTTP 201` (tercatat dengan retensi **3 jam terakhir**).
   - Decoy Telnet (`Port 23` `WARNING`) & Intrusi Fisik PIR (`Port 999` `CRITICAL`) → `HTTP 201`.
3. **Uji Keamanan Integritas (`ML-DSA-44`) & *Key Exchange* (`ML-KEM-512`):**
   - Modifikasi 1 byte pada `aes_ct` → Ditolak `HTTP 403` (`Bad ML-DSA-44 Signature`).
   - Enkapsulasi berulang pada plaintext sama → `kem_ct` dan `sharedSecret` selalu unik per sesi.
   - Modifikasi 1 byte pada kapsul `kem_ct` → Ditolak `HTTP 403`.
4. **Uji Kontrol Akses Dashboard (`http://localhost:3000`):**
   - **Mode Perbaikan Ruang Server:** Klik tombol *Mode Perbaikan* → login dengan kredensial teknisi (`gopi` / `1234`, `admin` / `admin123`, atau `teknisi` / `server123`) → status sensor PIR berubah menjadi `BYPASSED`.
   - **Brankas Forensic Logs:** Buka tab *Forensic logs* → masukkan kredensial (`admin` / `admin123` atau `gopi` / `1234`) → menampilkan tabel **Maintenance Audit** dan **Forensic Archive**.

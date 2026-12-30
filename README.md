# Kasirku — Sistem Kasir POS Bengkel Modern

**Kasirku** adalah aplikasi kasir (*Point of Sale*) berbasis web untuk bengkel motor dan toko ritel kecil-menengah. Dibangun ringan tanpa proses build menggunakan **HTML, CSS, JavaScript**, serta tersinkronisasi *real-time* dengan **Cloud Firestore (Firebase)** dan cadangan `localStorage`.

---

## Fitur Utama

### 1. Landing Page & Autentikasi
- **Landing Page** responsif lengkap dengan link **Instagram, Facebook, dan Google Maps** yang dapat diatur langsung dari menu Pengaturan.
- **Pendaftaran Akun Aman**: pendaftar baru otomatis berstatus **User (Menunggu ACC)** sebelum bisa mengakses transaksi kasir.
- **Pemulihan Akun**: mendukung **Lupa Password via OTP Email (EmailJS)**, mode **Firebase Authentication** (link reset Gmail), dan tab **Pulihkan Akun Utama**.
- **Auto-Logout**: sesi berakhir otomatis setelah 30 menit tidak aktif.
- **Mode Gelap & Terang** dengan aksen biru yang konsisten di seluruh layar.

### 2. Sistem Role & Hak Akses Per-Akun
| Peran | Deskripsi & Akses |
|---|---|
| **`developer`** *(Development / Utama)* | Akses penuh ke seluruh sistem termasuk Manajemen Akun & ACC, izin khusus per-akun, Backup/Restore JSON, EmailJS OTP, dan Factory Reset. |
| **`admin`** *(Admin Toko)* | Mengelola operasional harian (Dashboard, Penjualan, Stok + Harga Modal, Riwayat, Pelanggan, Mekanik, Shift, Pengaturan Bengkel/Kategori/Jasa/Poin/QRIS/PPN). Izin sensitif seperti `Reset Data`, `Kelola Akun`, `Backup/Restore`, dan `Atur Email OTP` dapat diaktifkan/nonaktifkan **per akun** oleh `developer`. |
| **`kasir`** | Melayani Penjualan, Shift Kasir, Riwayat Transaksi, Pelanggan, dan melihat Stok (tanpa Harga Modal kecuali diizinkan oleh `developer`). |
| **`user` / `pelanggan`** | Hanya dapat melihat katalog harga barang (dan banner menunggu ACC untuk pendaftar baru). |

### 3. Penjualan (POS) & Pembayaran Non-Tunai / QRIS
- **Katalog Cepat**: pencarian instan dan filter kategori produk yang sinkron dengan menu Pengaturan.
- **Keranjang Responsif**:
  - **Desktop (`≥ 1100px`)**: tampilan *split* kiri–kanan permanen (tombol **Bayar Sekarang** selalu terlihat) dan tombol *expand* untuk memperlebar keranjang.
  - **Tablet & HP (`< 1100px`)**: ikon keranjang bulat melayang dengan animasi *slide drawer* kanan yang ramah sentuhan.
- **Dropdown Pelanggan Cerdas**: pilihan **`Umum`** selalu terkunci di paling atas lengkap dengan **kotak pencarian** (nama, plat nomor, atau HP).
- **Transaksi Lengkap**: jasa master & jasa sekali pakai manual, diskon (`Rp`/`%`), tukar poin loyalitas, pajak PPN opsional, nama mekanik (*autocomplete* dari master mekanik), status **Lunas vs DP / Belum Lunas**, dan hitung kembalian tunai.
- **QRIS 2 Slide**: khusus metode **QRIS**, klik **Bayar Sekarang** menampilkan **Slide 1 (Konfirmasi)** → klik lanjut menampilkan **Slide 2 (Scan QRIS)** + tombol **Pembayaran Selesai**. Mendukung upload foto/screenshot QRIS (kompresi otomatis + zoom layar penuh) maupun payload **EMVCo QRIS Dinamis** (CRC16).
- **Struk Thermal & WhatsApp**: cetak ukuran `58mm`/`80mm` dan kirim rincian nota langsung lewat WhatsApp (`wa.me`).

### 4. Mekanik & Performa Karyawan
- Menu khusus **Mekanik & Tim** di sidebar untuk CRUD daftar mekanik (nama, WA, spesialisasi, status aktif/libur/nonaktif, dan komisi jasa %).
- Rekap performa otomatis berdasarkan periode (*Semua Waktu*, *Hari Ini*, *7 Hari*, *Bulan Ini*):
  - **Mekanik**: jumlah customer ditangani, total omzet, omzet jasa, dan estimasi komisi.
  - **Kasir**: jumlah customer dilayani, perbandingan Lunas vs DP, total omzet, dan rata-rata nilai nota.
- Ringkasan **Performa Mekanik & Kasir** juga tampil langsung di **Dashboard Analitik**.

### 5. Dashboard Analitik, Stok, Riwayat, Pelanggan & Shift
- **Dashboard Analitik** (Chart.js): total omzet, pemisahan omzet barang vs jasa, grafik batang bertumpuk & doughnut, ringkasan metode pembayaran, Top 5 produk/jasa terlaris, performa tim, dan 5 transaksi terbaru.
- **Stok Barang**: kategori dinamis, kolom Harga Modal & estimasi laba (khusus Admin/Developer), filter stok (*Semua*, *Menipis ≤5*, *Habis*), serta import Excel/CSV (`.xlsx`, `.xls`, `.csv`).
- **Riwayat Transaksi**: pencarian cepat, filter status & waktu, edit/lunasi piutang DP, export CSV, dan pemulihan stok/poin saat nota dihapus.
- **Pelanggan & Loyalitas**: simpan motor, plat nomor, WA, poin otomatis per transaksi, tukar poin, riwayat servis per kendaraan, dan pengingat servis via WhatsApp.
- **Shift Kasir & Tutup Kas**: modal awal laci, pencatatan kas keluar/kasbon, dan laporan selisih uang fisik.

---

## Teknologi yang Digunakan
- **Frontend**: HTML5, CSS3 (Light/Dark CSS variables, responsive layout), Vanilla JavaScript (ES6+)
- **Database & Hosting**: Firebase Firestore (real-time `onSnapshot`), Firebase Hosting, Firebase Authentication (opsional produksi)
- **Integrasi & Library CDN**: Chart.js 4, QRCode.js, SheetJS (`xlsx`), EmailJS Browser SDK 4

---

## Struktur Folder
```text
├── index.html                   # Halaman utama (Landing, Auth, Dashboard & Modals)
├── css/
│   ├── global.css               # Design tokens, Light & Dark theme, toast
│   ├── landing.css              # Styling Landing Page & tautan sosial/maps
│   ├── login.css                # Styling halaman Login & Daftar
│   ├── layout.css               # Shell sidebar, header, split cart & dashboard grid
│   ├── components.css           # Tombol, kartu produk, tabel, form, badge
│   ├── modal.css                # Modal, dropdown pelanggan, stepper QRIS, izin per-akun
│   └── responsive.css           # Adaptasi tablet & HP (bebas tombol bentrok)
├── js/
│   ├── firebase-config.js       # Konfigurasi Firebase, Sheets sync & EmailJS default
│   ├── firebase-auth-adapter.js # Adapter mode produksi Firebase Authentication
│   ├── email-otp.js             # Pengiriman OTP email asli via EmailJS + escape helper
│   ├── ui.js                    # Navigasi tab, toast, theme toggle, drawer keranjang HP
│   ├── auth.js                  # Login/daftar, role developer/admin/kasir, izin per-akun
│   └── fitur/
│       ├── dashboard.js         # KPI, grafik Chart.js & performa tim di dashboard
│       ├── penjualan.js         # POS, diskon/poin/PPN, QRIS 2 slide, cetak & WA
│       ├── payment.js           # Rekening bank, kompresi upload QRIS & EMVCo CRC16
│       ├── stock.js             # CRUD stok, harga modal, filter & import Excel/CSV
│       ├── riwayat.js           # Pencarian, filter, DP/piutang & export CSV
│       ├── pelanggan.js         # Pelanggan, dropdown cari (Umum di atas), poin & WA
│       ├── mekanik.js           # CRUD mekanik, autocomplete & performa karyawan
│       ├── shift.js             # Shift kasir, kas keluar & tutup kas
│       └── pengaturan.js        # Profil, toko, kategori, jasa, poin, backup & reset OTP
├── firebase.json                # Konfigurasi Firebase Hosting & Firestore
├── firestore.rules              # Aturan keamanan berbasis peran & izin per-akun
├── firestore.indexes.json       # Indeks Firestore
├── PANDUAN_DEPLOY_FIREBASE.md   # Checklist & langkah deploy ke Firebase + EmailJS
└── README.md                    # Dokumentasi projek ini
```

---

## Cara Menjalankan Secara Lokal
1. Clone atau buka folder projek ini.
2. Jalankan dengan server statis lokal (misalnya ekstensi **Live Server** di VS Code, atau `npx serve .` di terminal).
3. Buka URL lokal di browser (contoh: `http://localhost:3000`).

### Akun Awal (Mode Demo / Lokal)
- **Development (Akses Penuh)**: username `admin` / password `123`
- **Kasir**: username `kasir` / password `456`
- **Tamu**: klik tombol *Masuk sebagai Tamu* di halaman login.

> Untuk langkah deploy online ke Firebase Hosting, aktivasi Firebase Auth, dan setup EmailJS OTP, lihat [PANDUAN_DEPLOY_FIREBASE.md](PANDUAN_DEPLOY_FIREBASE.md).

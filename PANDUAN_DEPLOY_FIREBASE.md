> **Keamanan:** ikuti `PANDUAN_KEAMANAN.md`. Bagian lama tentang PIN darurat dan akun bawaan sudah tidak berlaku.

# Panduan Deploy & Go-Online Kasirku (Firebase)

Seluruh file konfigurasi produksi sudah disiapkan di folder projek ini:
- `.firebaserc` — mengarah ke project Firebase **`kasirku-d7deb`**
- `firebase.json` — konfigurasi **Firebase Hosting** + aturan Firestore
- `firestore.rules` — aturan keamanan berbasis peran (**Development / Admin Toko + Izin Per-Akun / Kasir / User Pending / Tamu**)
- `firestore.indexes.json` — file indeks Firestore
- `js/firebase-auth-adapter.js` — adapter **Firebase Authentication** asli (password ter-hash + reset password langsung ke Gmail)
- `js/email-otp.js` — integrasi **EmailJS** untuk pengiriman kode OTP asli (Lupa Password & Factory Reset)

---

## Ringkasan Status: Sudah Selesai vs Belum Dilaksanakan

### Sudah Selesai di Kode (Siap Deploy)
- [x] **Landing Page + Login/Daftar** (role awal `user` menunggu ACC, link IG/FB/Google Maps dinamis).
- [x] **Role Hierarchy & Izin Per-Akun**: `developer` (Pengembang/Utama), `admin` (Admin Toko dengan checkbox izin per-akun: `resetData`, `kelolaPengguna`, `backupData`, `kelolaEmailOtp`, `lihatHargaModal`), `kasir`, `user` (pending), dan `pelanggan` (tamu).
- [x] **Dashboard Analitik + Performa Karyawan**: omzet barang/jasa, grafik Chart.js, Top 5 produk, **Performa Mekanik & Kasir**, dan transaksi terbaru.
- [x] **Menu Mekanik & Tim** di sidebar: CRUD mekanik, spesialisasi, status, komisi jasa %, autocomplete di checkout, dan rekap performa mekanik & kasir.
- [x] **POS Penjualan & Keranjang**: split permanen di desktop (tanpa tombol lepas pin yang membingungkan), floating drawer otomatis di HP/tablet, dropdown pelanggan dengan **`Umum` selalu di atas + search**, jasa manual/master, diskon (`Rp`/`%`), redeem poin, PPN, DP/piutang, dan cetak struk thermal.
- [x] **Pembayaran Non-Tunai & QRIS**: daftar rekening transfer perusahaan, **upload foto/screenshot QRIS otomatis terkompresi**, zoom QRIS fullscreen, generator EMVCo QRIS dinamis (CRC16), dan **alur checkout QRIS 2 slide** (*Konfirmasi → Scan QRIS → Pembayaran Selesai*).
- [x] **Stok Barang**: kategori sinkron dengan Penjualan, harga modal (tersembunyi untuk kasir), import Excel/CSV, dan filter cepat.
- [x] **Riwayat & Pelanggan**: pencarian transaksi, filter status/waktu, export CSV, pelunasan DP, riwayat servis per kendaraan, dan pengingat WA.
- [x] **Shift Kasir & Tutup Kas**: modal awal, kas keluar/kasbon, hitung selisih fisik.
- [x] **Dark / Light Mode** dengan aksen biru dan UI responsif HP (bebas tombol bentrok).
- [x] **Kode Integrasi EmailJS OTP** untuk Lupa Password & Factory Reset (dengan fallback simulasi lokal).
- [x] **`firestore.rules`** sudah mencakup `pos_kategori`, `pos_mekanik`, `pos_pengaturan/emailjs`, dan fungsi `isDeveloper()` + `hasPerm()`.
- [x] **Data dummy default sudah dikosongkan** (pelanggan & rekening kosong untuk push bersih).

### Belum Dilaksanakan (Perlu Anda Lakukan Secara Manual)
- [ ] **Deploy ke Firebase Hosting** (`npx firebase-tools login` lalu `npx firebase-tools deploy`).
- [ ] **Deploy ulang `firestore.rules`** setelah setiap perubahan aturan keamanan (wajib dijalankan via CLI agar aktif di server Firebase).
- [ ] **Aktifkan Firebase Authentication (Email/Password)** di Firebase Console & buat akun **`developer`** utama, lalu ubah `window.FIREBASE_AUTH_ENABLED = true` di `js/firebase-config.js`.
- [ ] **Daftar & hubungkan EmailJS** di `https://www.emailjs.com/` lalu masukkan `Service ID`, `Template ID`, dan `Public Key` di **Pengaturan → Struk, Pajak & Data** (atau di `window.EMAILJS_CONFIG` pada `js/firebase-config.js`) dan klik **Test Kirim OTP**.
- [ ] **Upload foto QRIS asli / isi payload QRIS resmi** toko Anda di **Pengaturan → Non-Tunai & QRIS**.
- [ ] **Isi rekening bank/e-wallet perusahaan** dan **link IG, Facebook, Google Maps** asli di menu Pengaturan.
- [ ] **Uji langsung di HP & printer thermal** (cek scan QRIS dengan m-Banking/e-Wallet, cek notifikasi WA, dan cek lebar struk 58mm/80mm).
- [ ] **Ganti / hapus PIN Darurat (`BENGKELTRISNO123`)** di `js/auth.js` sebelum penggunaan produksi penuh.
- [ ] **Review & bersihkan file lokal yang dihapus** (cek `git status` — mis. `Book1.xlsx` tercatat terhapus) sebelum commit/push ke GitHub.

---

## Langkah 1 — Deploy Web & Firestore Rules ke Online
Jalankan di PowerShell dari dalam folder projek ini (pastikan Node.js sudah terpasang):

```powershell
# 1. Login ke akun Google Firebase Anda (cukup sekali)
npx firebase-tools login

# 2. Deploy Hosting + Firestore Rules + Indexes sekaligus
npx firebase-tools deploy
```

Setelah selesai, Firebase akan menampilkan URL online Anda, misalnya:
`https://kasirku-d7deb.web.app`

> Jika hanya ingin meng-update aturan keamanan database saja:
> ```powershell
> npx firebase-tools deploy --only firestore:rules
> ```

---

## Langkah 2 — Aktifkan Mode Produksi (Firebase Authentication)
Lakukan langkah ini jika aplikasi sudah siap dipakai sungguhan (bukan hanya demo):

1. Buka **Firebase Console** → pilih project **`kasirku-d7deb`**.
2. Masuk ke **Authentication → Sign-in method → Email/Password** → aktifkan (**Enable**) lalu **Save**.
3. Daftarkan akun email pemilik (Development Utama) di **Authentication → Users → Add user**.
4. Salin **User UID** dari akun tersebut, lalu buat dokumen di **Firestore Database → `pos_users` → Document ID = `{UID}`** dengan isi:
   ```json
   {
     "id": "{UID}",
     "uid": "{UID}",
     "name": "Developer Utama",
     "username": "admin",
     "email": "email-anda@gmail.com",
     "role": "developer",
     "status": "approved",
     "protected": true
   }
   ```
5. Buka file `js/firebase-config.js` lalu ubah:
   ```js
   window.FIREBASE_AUTH_ENABLED = true;
   ```
6. Deploy ulang Hosting & aturan keamanan Firestore:
   ```powershell
   npx firebase-tools deploy
   ```

---

## Langkah 3 — Aktifkan Pengiriman Kode OTP Email Asli (EmailJS)
Berfungsi pada mode lokal maupun produksi (gratis 200 email/bulan):

1. Daftar di https://www.emailjs.com/ dan verifikasi email Anda.
2. **Email Services → Add New Service → Gmail**, hubungkan Gmail pengirim, lalu salin **Service ID**.
3. **Email Templates → Create New Template**:
   - **To Email**: `{{to_email}}`
   - **Subject**: `Kode OTP {{app_name}} - {{purpose}}`
   - **Body**:
     ```text
     Halo {{to_name}},

     Kode OTP Anda untuk {{purpose}} adalah: {{otp_code}}
     Berlaku selama {{expires_minutes}} menit. Jangan bagikan kode ini kepada siapa pun.
     ```
   - Simpan, lalu salin **Template ID**.
4. **Account → General**, salin **Public Key**.
5. Di Kasirku (login sebagai **`developer`**) → **Pengaturan → Struk, Pajak & Data → Pengiriman Kode OTP Email Asli (EmailJS)**:
   - Aktifkan toggle, masukkan **Service ID**, **Template ID**, dan **Public Key**, lalu klik **Simpan Konfigurasi OTP**.
   - Pastikan email profil terisi di **Pengaturan → Profil Akun**, lalu klik **Test Kirim OTP** dan cek Inbox/Spam.

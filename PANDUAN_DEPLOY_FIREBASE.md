# Panduan Deploy & Go-Online KasirPro (Firebase)

Seluruh file konfigurasi produksi sudah disiapkan di folder projek ini:
- `.firebaserc` — mengarah ke project Firebase **`kasirku-d7deb`**
- `firebase.json` — konfigurasi **Firebase Hosting** + aturan Firestore
- `firestore.rules` — aturan keamanan berbasis peran (**Admin / Kasir / User Pending / Tamu**)
- `firestore.indexes.json` — file indeks Firestore
- `js/firebase-auth-adapter.js` — adapter **Firebase Authentication** asli (password ter-hash + reset password langsung ke Gmail)

---

## Langkah 1 — Deploy Web ke Online (Firebase Hosting)
Jalankan di PowerShell dari dalam folder projek ini (pastikan Node.js sudah terpasang):

```powershell
# 1. Login ke akun Google Firebase Anda (cukup sekali)
npx firebase-tools login

# 2. Deploy website ke URL publik (*.web.app)
npx firebase-tools deploy --only hosting
```

Setelah selesai, Firebase akan menampilkan URL online Anda, misalnya:
`https://kasirku-d7deb.web.app`

---

## Langkah 2 — Aktifkan Keamanan Produksi (Firebase Authentication + Rules)
Lakukan langkah ini jika aplikasi sudah siap dipakai sungguhan (bukan hanya demo):

1. Buka **Firebase Console** → pilih project **`kasirku-d7deb`**.
2. Masuk ke **Authentication → Sign-in method → Email/Password** → aktifkan (**Enable**) lalu **Save**.
3. Daftarkan akun email pemilik (Admin Utama) di **Authentication → Users → Add user**.
4. Salin **User UID** dari akun Admin tersebut, lalu buat dokumen di **Firestore Database → `pos_users` → Document ID = `{UID}`** dengan isi:
   ```json
   {
     "id": "{UID}",
     "uid": "{UID}",
     "name": "Admin Utama",
     "username": "admin",
     "email": "email-admin-anda@gmail.com",
     "role": "admin",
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

## Checklist Sebelum Dipakai Resmi
- [ ] Ganti atau sembunyikan kotak **Login Demo Instan** (`demo-access-box`) di `index.html`.
- [ ] Ganti PIN Darurat / Master Key (`BENGKELTRISNO123`) di `js/auth.js` atau matikan jika sudah full menggunakan Firebase Auth.
- [ ] Isi **Link Instagram, Facebook, dan Google Maps** asli di **Pengaturan → Informasi Bengkel**.
- [ ] Isi **No. Rekening Perusahaan** dan **Payload QRIS Statis** asli di **Pengaturan → Non-Tunai & QRIS**.
- [ ] Lakukan **Export Backup (.json)** rutin dari menu **Pengaturan → Struk, Pajak & Data**.

---

## Catatan Pengiriman Email Reset Password
- Saat `window.FIREBASE_AUTH_ENABLED = false` (mode lokal/demo): Lupa Password menggunakan **simulasi kode OTP 6 digit di layar**.
- Saat `window.FIREBASE_AUTH_ENABLED = true` (mode online): Lupa Password otomatis mengirim **tautan reset password asli langsung ke inbox Gmail** pengguna melalui Firebase Authentication (gratis, tanpa perlu setup server SMTP sendiri).

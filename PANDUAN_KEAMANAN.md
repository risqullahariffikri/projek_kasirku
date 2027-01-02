# Panduan Pasang: Perbaikan Keamanan Kasirku

Kerjakan berurutan. Login dengan username sudah tidak ada, semua orang masuk dengan **email**.

## 0. Sebelum mulai
1. Unduh **Backup JSON** dari aplikasi lama (Pengaturan), dan salin (Make a copy) Google Sheet Anda.
2. Di Apps Script: **Deploy > Manage deployments > Archive** deployment lama. Token lama sudah pernah publik.
3. Di Google Sheet, hapus tab data akun (pos_users) karena berisi password.

## 1. Firebase (console.firebase.google.com, proyek kasirku-d7deb)
1. **Authentication > Sign-in method > Email/Password > Enable**.
2. **Authentication > Users > Add user**: email Anda dan password **baru**. Salin **User UID**.
3. **Firestore > koleksi pos_users**, buat dokumen dengan **Document ID = UID tadi**:

| Field | Tipe | Isi |
|---|---|---|
| name | string | nama Anda |
| username | string | nama pendek, huruf kecil |
| email | string | email yang sama |
| role | string | developer |
| status | string | approved |
| protected | boolean | true |

Dokumen akun lama **jangan dihapus dulu**: aplikasi lama akan membuat ulang akun bawaan kalau koleksinya kosong.

## 2. Pasang kode
Timpa file di repo dengan isi zip (struktur folder sama), lalu commit dan push.

## 3. Aturan database
**Firestore > Rules**: ganti semua isinya dengan isi `firestore.rules`, lalu **Publish**. Lakukan segera setelah langkah 2.

Lalu bersihkan data lama. Tutup dulu semua tab aplikasi lama di semua perangkat, kemudian di Firestore hapus:
- semua dokumen di **pos_users**, kecuali dokumen developer yang baru;
- dokumen **pos_pengaturan/emailjs**.

## 4. Google Sheets (boleh belakangan)
1. Di kode Apps Script, ganti token dengan teks acak baru yang panjang.
2. **Deploy > New deployment > Web app**, salin URL-nya.
3. Di Vercel: **Settings > Environment Variables**, tambahkan:
   - `APPS_SCRIPT_SYNC_URL` = URL baru
   - `APPS_SCRIPT_SYNC_TOKEN` = token baru
4. **Redeploy** proyek di Vercel.

Jangan menulis token di file mana pun di repo. Sinkronisasi Sheets hanya jalan di Vercel, tidak di Firebase Hosting.

## 5. Tes setelah online
- [ ] Masuk dengan akun developer.
- [ ] Daftar akun baru (di jendela samaran), statusnya "Menunggu ACC".
- [ ] ACC akun itu sebagai Kasir, lalu coba satu transaksi.
- [ ] Tambah pengguna dari menu Pengaturan.
- [ ] Lupa Password: email masuk (cek Spam).
- [ ] Mode Tamu: katalog tampil.
- [ ] Ubah satu barang, cek muncul di Google Sheet.
- [ ] Buka di HP.

Kalau muncul "Missing or insufficient permissions", cek langkah 1.3 dan 3.

## Perubahan cara pakai
- Akun lama harus **daftar ulang**.
- Menghapus pengguna mencabut aksesnya. Untuk menghapus email-nya juga: Authentication > Users.
- Admin tidak bisa mengganti password orang lain. Pemiliknya memakai Lupa Password.
- Reset Semua Data sekarang meminta password Anda.
- Pengaturan OTP EmailJS dihapus.

## Yang belum tertangani
- Katalog stok bisa dibaca publik, **termasuk harga modal** (disembunyikan di layar saja).
- Kasir masih bisa mengubah data stok lain lewat jalur teknis.
- Password dan token lama tetap ada di riwayat GitHub, jadi jangan dipakai lagi di mana pun.
- Stok bisa bentrok jika dua kasir menjual bersamaan (tahap 2).

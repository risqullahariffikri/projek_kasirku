// js/firebase-config.js

const firebaseConfig = {
  apiKey: "AIzaSyAPWU_peg1-yaTKcdUTihvOmqhtwKfbB-E",
  authDomain: "kasirku-d7deb.firebaseapp.com",
  projectId: "kasirku-d7deb",
  storageBucket: "kasirku-d7deb.firebasestorage.app",
  messagingSenderId: "221764420515",
  appId: "1:221764420515:web:3793354d9156d349349016",
  measurementId: "G-4YZGH60HER"
};

// Toggle Mode Autentikasi:
// - false: Mode Lokal/Demo (login admin/123 & kasir/456 + OTP simulasi di layar kecuali EmailJS aktif)
// - true : Mode Produksi Firebase Auth (password ter-hash + reset email asli via Gmail)
window.FIREBASE_AUTH_ENABLED = false;

// Konfigurasi Default EmailJS untuk pengiriman Kode OTP Email Asli (Opsional — bisa juga diisi langsung di Pengaturan → Struk & Data)
// Daftar gratis di https://www.emailjs.com/ lalu isi 3 kode di bawah:
window.EMAILJS_CONFIG = {
    enabled: false,
    serviceId: '',
    templateId: '',
    publicKey: ''
};

// Inisialisasi Firebase & Firestore
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

window.APPS_SCRIPT_SYNC_URL = 'https://script.google.com/macros/s/AKfycbz4kAKBKAQrGBt9LTkx0QHUPiO1AAk04ck3U9Ae-Mmr9UIZpNUxzEwh1TBPnFO8NLyI/exec';
window.APPS_SCRIPT_SYNC_TOKEN = 'BENGKELTRISNO115';

let _sedangSyncSheets = false;

const KOLEKSI_SHEETS = ['pos_stok', 'pos_riwayat', 'pos_pelanggan', 'pos_users'];

let _antreanSheets = Promise.resolve();

function pushKeSheets(payload) {
    if (!window.APPS_SCRIPT_SYNC_URL) return;

    _antreanSheets = _antreanSheets
        .then(() => new Promise(resolve => setTimeout(resolve, 250)))
        .then(() => fetch(window.APPS_SCRIPT_SYNC_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                token: window.APPS_SCRIPT_SYNC_TOKEN,
                ...payload
            })
        }))
        .catch(err => console.warn('Gagal push ke Sheets:', err));

    return _antreanSheets;
}

function simpanDokumenFirestore(koleksi, item) {
    if (!item || item.id === undefined) return;
    db.collection(koleksi).doc(String(item.id)).set(item)
        .then(() => {
            if (typeof setSyncStatus === 'function') setSyncStatus(true, 'Cloud Aktif');
            if (KOLEKSI_SHEETS.includes(koleksi) && !_sedangSyncSheets) {
                pushKeSheets({ koleksi, action: 'upsert', item });
            }
        })
        .catch(err => {
            console.error(`Gagal simpan ke ${koleksi}:`, err);
            if (typeof setSyncStatus === 'function') setSyncStatus(false, 'Mode Offline');
        });
}

function hapusDokumenFirestore(koleksi, id) {
    db.collection(koleksi).doc(String(id)).delete()
        .then(() => {
            if (KOLEKSI_SHEETS.includes(koleksi) && !_sedangSyncSheets) {
                pushKeSheets({ koleksi, action: 'delete', id });
            }
        })
        .catch(err => {
            console.error(`Gagal hapus dari ${koleksi}:`, err);
            if (typeof setSyncStatus === 'function') setSyncStatus(false, 'Mode Offline');
        });
}

function sinkronStokDariSheets(options = {}) {
    const modeHilang = options.modeHilang || 'nol'; // 'nol' | 'hapus'
    if (!window.APPS_SCRIPT_SYNC_URL || _sedangSyncSheets) return;

    _sedangSyncSheets = true;
    const cbName = 'kasirkuSheetsCb_' + Date.now();
    const script = document.createElement('script');

    const selesai = () => {
        delete window[cbName];
        script.remove();
        _sedangSyncSheets = false;
    };

    window[cbName] = function(res) {
        selesai();
        if (!res || !res.ok || typeof dataStok === 'undefined') return;

        const incoming = Array.isArray(res.items) ? res.items : [];
        if (incoming.length === 0 && dataStok.length > 0) return;

        const kunciIncoming = new Set(
            incoming.map(it =>
                it.kode ? `kode:${String(it.kode).trim().toLowerCase()}` : `id:${Number(it.id)}`
            )
        );

        incoming.forEach(item => {
            const stokBaru = Math.max(0, Number(item.stok) || 0);
            const idx = dataStok.findIndex(s =>
                (item.kode && s.kode && String(s.kode).trim().toLowerCase() === String(item.kode).trim().toLowerCase()) ||
                Number(s.id) === Number(item.id)
            );

            if (idx >= 0) {
                dataStok[idx] = { ...dataStok[idx], ...item, id: dataStok[idx].id, stok: stokBaru };
                simpanDokumenFirestore('pos_stok', dataStok[idx]);
            } else {
                const baru = { ...item, stok: stokBaru };
                dataStok.push(baru);
                simpanDokumenFirestore('pos_stok', baru);
            }
        });

        if (modeHilang === 'hapus') {
            const tersisa = [];
            dataStok.forEach(s => {
                const keyKode = s.kode ? `kode:${String(s.kode).trim().toLowerCase()}` : '';
                const keyId = `id:${Number(s.id)}`;
                if ((keyKode && kunciIncoming.has(keyKode)) || kunciIncoming.has(keyId)) {
                    tersisa.push(s);
                } else {
                    hapusDokumenFirestore('pos_stok', s.id);
                }
            });
            dataStok = tersisa;
        } else {
            dataStok.forEach(s => {
                const keyKode = s.kode ? `kode:${String(s.kode).trim().toLowerCase()}` : '';
                const keyId = `id:${Number(s.id)}`;
                const masihAda = (keyKode && kunciIncoming.has(keyKode)) || kunciIncoming.has(keyId);
                if (!masihAda && (Number(s.stok) || 0) > 0) {
                    s.stok = 0;
                    simpanDokumenFirestore('pos_stok', s);
                }
            });
        }

        localStorage.setItem('pos_stok', JSON.stringify(dataStok));
        if (typeof renderStok === 'function') {
            renderStok(document.getElementById('search-stok')?.value || '');
        }
    };

    const sep = window.APPS_SCRIPT_SYNC_URL.includes('?') ? '&' : '?';
    script.src = `${window.APPS_SCRIPT_SYNC_URL}${sep}token=${encodeURIComponent(window.APPS_SCRIPT_SYNC_TOKEN || '')}&callback=${cbName}`;
    script.onerror = selesai;
    document.body.appendChild(script);
}

function jalankanRealtimeFirestore() {
    // 1. Real-time Stok Barang & Katalog Penjualan
    db.collection('pos_stok').onSnapshot((snapshot) => {
        if (typeof setSyncStatus === 'function') setSyncStatus(true, 'Cloud Aktif');
        dataStok = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(a.id) - Number(b.id));

        localStorage.setItem('pos_stok', JSON.stringify(dataStok));

        const kwStok = document.getElementById('search-stok')?.value || '';
        const kwKatalog = document.getElementById('search-item')?.value || '';
        if (typeof renderStok === 'function') renderStok(kwStok);
        if (typeof renderKatalog === 'function') renderKatalog(kwKatalog);
    }, err => {
        console.error("Error sync stok:", err);
        if (typeof setSyncStatus === 'function') setSyncStatus(false, 'Mode Offline');
    });

    // 2. Real-time Riwayat Transaksi
    db.collection('pos_riwayat').onSnapshot((snapshot) => {
        dataRiwayat = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(a.id) - Number(b.id));

        localStorage.setItem('pos_riwayat', JSON.stringify(dataRiwayat));
        if (typeof renderRiwayat === 'function') renderRiwayat();
        if (typeof renderMekanik === 'function') renderMekanik();
        if (typeof renderDashboard === 'function') renderDashboard();
    }, err => console.error("Error sync riwayat:", err));

    // 3. Real-time Data Pelanggan
    db.collection('pos_pelanggan').onSnapshot((snapshot) => {
        dataPelanggan = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(a.id) - Number(b.id));

        localStorage.setItem('pos_pelanggan', JSON.stringify(dataPelanggan));
        const kwPel = document.getElementById('search-pelanggan')?.value || '';
        if (typeof renderPelanggan === 'function') renderPelanggan(kwPel);
    }, err => console.error("Error sync pelanggan:", err));

    // 3b. Real-time Data Mekanik Bengkel
    db.collection('pos_mekanik').onSnapshot((snapshot) => {
        if (typeof dataMekanik !== 'undefined') {
            dataMekanik = snapshot.docs
                .map(doc => doc.data())
                .sort((a, b) => Number(a.id) - Number(b.id));
            localStorage.setItem('pos_mekanik', JSON.stringify(dataMekanik));
            if (typeof renderMekanik === 'function') renderMekanik(document.getElementById('search-mekanik')?.value || '');
            if (typeof renderDashboard === 'function') renderDashboard();
        }
    }, err => console.error("Error sync mekanik:", err));

    // 4. Real-time Akun Pengguna
    if (!window.FIREBASE_AUTH_ENABLED) {
        db.collection('pos_users').onSnapshot((snapshot) => {
            if (snapshot.empty) {
                const akunDefault = [
                    { id: 1, name: 'Developer Utama', username: 'admin', password: '123', role: 'developer', status: 'approved', protected: true },
                    { id: 2, name: 'Kasir 1', username: 'kasir', password: '456', role: 'kasir', status: 'approved' }
                ];
                akunDefault.forEach(akun => simpanDokumenFirestore('pos_users', akun));
                return;
            }

            dataAkun = snapshot.docs
                .map(doc => {
                    const u = doc.data();
                    // Migrasi otomatis akun utama lama (protected / id 1 / username 'admin') -> role developer
                    if ((u.protected === true || Number(u.id) === 1 || String(u.username || '').toLowerCase() === 'admin') && u.role === 'admin') {
                        u.role = 'developer';
                        u.status = 'approved';
                        u.protected = true;
                        db.collection('pos_users').doc(String(u.id)).set(u).catch(() => {});
                    }
                    return u;
                })
                .sort((a, b) => Number(a.id) - Number(b.id));

            localStorage.setItem('pos_users', JSON.stringify(dataAkun));
            if (typeof renderPengguna === 'function') renderPengguna();
            if (typeof refreshSesiDariFirestore === 'function') refreshSesiDariFirestore();
            if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
        }, err => console.error("Error sync users:", err));
    }

    // 5. Real-time Pengaturan Bengkel
    db.collection('pos_pengaturan').doc('toko').onSnapshot((doc) => {
        if (doc.exists) {
            dataToko = doc.data();
            localStorage.setItem('pos_toko', JSON.stringify(dataToko));
            if (typeof loadPengaturanBengkel === 'function') loadPengaturanBengkel();
            if (typeof sinkronInfoBengkelKeUI === 'function') sinkronInfoBengkelKeUI();
        } else if (typeof dataToko !== 'undefined') {
            db.collection('pos_pengaturan').doc('toko').set(dataToko);
        }
    }, err => console.error("Error sync toko:", err));

    // 6. Real-time Master Jasa Servis
    db.collection('pos_jasa').onSnapshot((snapshot) => {
        if (snapshot.empty) {
            if (typeof getDefaultJasa === 'function') {
                getDefaultJasa().forEach(j => simpanDokumenFirestore('pos_jasa', j));
            }
            return;
        }
        dataJasa = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(a.id) - Number(b.id));
        localStorage.setItem('pos_jasa', JSON.stringify(dataJasa));
        if (typeof renderJasaMaster === 'function') renderJasaMaster();
    }, err => console.error("Error sync jasa:", err));

    // 6b. Real-time Master Kategori Produk
    db.collection('pos_kategori').onSnapshot((snapshot) => {
        if (snapshot.empty) {
            if (typeof getDefaultKategori === 'function') {
                getDefaultKategori().forEach(k => simpanDokumenFirestore('pos_kategori', k));
            }
            return;
        }
        dataKategori = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(a.id) - Number(b.id));
        localStorage.setItem('pos_kategori', JSON.stringify(dataKategori));
        if (typeof refreshSemuaUISinkronKategori === 'function') refreshSemuaUISinkronKategori();
    }, err => console.error("Error sync kategori:", err));

    // 7. Real-time Pengaturan Poin & Loyalitas
    db.collection('pos_pengaturan').doc('poin').onSnapshot((doc) => {
        if (doc.exists) {
            dataPoin = doc.data();
            localStorage.setItem('pos_poin', JSON.stringify(dataPoin));
            if (typeof loadPengaturanPoin === 'function') loadPengaturanPoin();
            if (typeof renderKeranjang === 'function') renderKeranjang();
        } else if (typeof dataPoin !== 'undefined') {
            db.collection('pos_pengaturan').doc('poin').set(dataPoin);
        }
    }, err => console.error("Error sync poin:", err));

    // 8. Real-time Pengaturan Struk & Pajak POS
    db.collection('pos_pengaturan').doc('pos').onSnapshot((doc) => {
        if (doc.exists) {
            dataPosConfig = doc.data();
            localStorage.setItem('pos_config', JSON.stringify(dataPosConfig));
            if (typeof loadPengaturanPos === 'function') loadPengaturanPos();
            if (typeof renderKeranjang === 'function') renderKeranjang();
        } else if (typeof dataPosConfig !== 'undefined') {
            db.collection('pos_pengaturan').doc('pos').set(dataPosConfig);
        }
    }, err => console.error("Error sync pos config:", err));

    // 9. Real-time Pengaturan Non-Tunai (Rekening & QRIS Dinamis)
    db.collection('pos_pengaturan').doc('payment').onSnapshot((doc) => {
        if (doc.exists) {
            dataPayment = doc.data();
            localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
            if (typeof loadPengaturanPayment === 'function') loadPengaturanPayment();
        } else if (typeof dataPayment !== 'undefined') {
            db.collection('pos_pengaturan').doc('payment').set(dataPayment);
        }
    }, err => console.error("Error sync payment:", err));

    // 9b. Real-time Konfigurasi EmailJS OTP (public keys — aman dibaca agar Lupa Password jalan sebelum login)
    db.collection('pos_pengaturan').doc('emailjs').onSnapshot((doc) => {
        if (doc.exists) {
            dataEmailOtp = doc.data();
            localStorage.setItem('pos_emailjs', JSON.stringify(dataEmailOtp));
            if (typeof loadPengaturanEmailOtp === 'function') loadPengaturanEmailOtp();
        }
    }, err => console.warn("Info sync emailjs:", err));

    // 10. Real-time Shift Aktif & Riwayat Tutup Kas
    db.collection('pos_pengaturan').doc('shift_aktif').onSnapshot((doc) => {
        if (doc.exists) {
            dataShiftAktif = doc.data();
            localStorage.setItem('pos_shift_aktif', JSON.stringify(dataShiftAktif));
        } else {
            dataShiftAktif = null;
            localStorage.removeItem('pos_shift_aktif');
        }
        if (typeof updateShiftHeaderUI === 'function') updateShiftHeaderUI();
    }, err => console.error("Error sync shift aktif:", err));

    db.collection('pos_shift').onSnapshot((snapshot) => {
        dataRiwayatShift = snapshot.docs
            .map(doc => doc.data())
            .sort((a, b) => Number(b.id) - Number(a.id));
        localStorage.setItem('pos_riwayat_shift', JSON.stringify(dataRiwayatShift));
        if (typeof renderRiwayatShiftMini === 'function') renderRiwayatShiftMini();
    }, err => console.error("Error sync riwayat shift:", err));
}

window.addEventListener('DOMContentLoaded', () => {
    jalankanRealtimeFirestore();

    setTimeout(() => sinkronStokDariSheets({ modeHilang: 'nol' }), 2000);
    setInterval(() => {
        if (document.visibilityState === 'visible') {
            sinkronStokDariSheets({ modeHilang: 'nol' });
        }
    }, 60000);
});

window.addEventListener('offline', () => {
    if (typeof setSyncStatus === 'function') setSyncStatus(false, 'Mode Offline');
});
window.addEventListener('online', () => {
    if (typeof setSyncStatus === 'function') setSyncStatus(true, 'Cloud Aktif');
});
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

// Inisialisasi Firebase & Firestore
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Sinkronisasi Google Sheets lewat server (/api/sheets). URL & token tidak ada di browser.
const URL_SYNC_SHEETS = '/api/sheets';

// Data dari database ditulis banyak orang: netralkan karakter yang bisa menjadi kode HTML/JS
function bersihkanData(v, kunci) {
    if (typeof v === 'string') {
        // Isi QRIS harus utuh (hanya dipakai sebagai teks, bukan HTML)
        if (kunci === 'qrisPayload') return v.replace(/[<>]/g, '');
        let t = v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').replace(/'/g, '’').replace(/`/g, '’').replace(/\\/g, '/')
            .replace(/&(?=#|\w+;)/g, '＆');
        if (kunci === 'id' || /Id$/.test(kunci || '')) t = t.replace(/[^\w-]/g, '');
        if (['ig', 'fb', 'maps'].includes(kunci) && !/^https?:\/\//i.test(t)) t = '';
        return t;
    }
    if (Array.isArray(v)) return v.map(x => bersihkanData(x));
    if (v && typeof v === 'object') {
        const out = {};
        Object.keys(v).forEach(k => { out[k] = bersihkanData(v[k], k); });
        return out;
    }
    return v;
}

let _sedangSyncSheets = false;

const KOLEKSI_SHEETS = ['pos_stok', 'pos_riwayat', 'pos_pelanggan'];

let _antreanSheets = Promise.resolve();

async function ambilTokenLogin() {
    const user = firebase.auth().currentUser;
    return user ? user.getIdToken() : null;
}

function pushKeSheets(payload) {
    _antreanSheets = _antreanSheets
        .then(() => new Promise(resolve => setTimeout(resolve, 250)))
        .then(async () => {
            const idToken = await ambilTokenLogin();
            if (!idToken) return;
            await fetch(URL_SYNC_SHEETS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
                body: JSON.stringify(payload)
            });
        })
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

async function sinkronStokDariSheets(options = {}) {
    const modeHilang = options.modeHilang || 'nol'; // 'nol' | 'hapus'
    if (_sedangSyncSheets || typeof isAdminAtauDevAktif !== 'function' || !isAdminAtauDevAktif()) return;

    _sedangSyncSheets = true;
    try {
        const idToken = await ambilTokenLogin();
        if (!idToken) return;
        const jawaban = await fetch(URL_SYNC_SHEETS, { headers: { Authorization: `Bearer ${idToken}` } });
        if (!jawaban.ok) return;
        const res = bersihkanData(await jawaban.json());
        _sedangSyncSheets = false;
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
    } catch (err) {
        console.warn('Gagal ambil data Sheets:', err);
    } finally {
        _sedangSyncSheets = false;
    }
}

function jalankanListenerPublik() {
    // 1. Real-time Stok Barang & Katalog Penjualan
    db.collection('pos_stok').onSnapshot((snapshot) => {
        if (typeof setSyncStatus === 'function') setSyncStatus(true, 'Cloud Aktif');
        dataStok = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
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

    // 5. Real-time Pengaturan Bengkel
    db.collection('pos_pengaturan').doc('toko').onSnapshot((doc) => {
        if (doc.exists) {
            dataToko = bersihkanData(doc.data());
            localStorage.setItem('pos_toko', JSON.stringify(dataToko));
            if (typeof loadPengaturanBengkel === 'function') loadPengaturanBengkel();
            if (typeof sinkronInfoBengkelKeUI === 'function') sinkronInfoBengkelKeUI();
        } else if (typeof dataToko !== 'undefined' && isAdminAtauDevAktif()) {
            db.collection('pos_pengaturan').doc('toko').set(dataToko);
        }
    }, err => console.error("Error sync toko:", err));

    // 6b. Real-time Master Kategori Produk
    db.collection('pos_kategori').onSnapshot((snapshot) => {
        if (snapshot.empty) {
            if (!isAdminAtauDevAktif()) return;
            if (typeof getDefaultKategori === 'function') {
                getDefaultKategori().forEach(k => simpanDokumenFirestore('pos_kategori', k));
            }
            return;
        }
        dataKategori = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
            .sort((a, b) => Number(a.id) - Number(b.id));
        localStorage.setItem('pos_kategori', JSON.stringify(dataKategori));
        if (typeof refreshSemuaUISinkronKategori === 'function') refreshSemuaUISinkronKategori();
    }, err => console.error("Error sync kategori:", err));
}

// Listener data internal: dipasang setelah login sebagai kasir/admin/developer yang sudah di-ACC
let _listenerPrivat = [];
const catat = stop => _listenerPrivat.push(stop);

function hentikanListenerPrivat() {
    _listenerPrivat.forEach(stop => stop());
    _listenerPrivat = [];
}

function jalankanListenerPrivat(user) {
    hentikanListenerPrivat();
    if (user.status !== 'approved' || !['kasir', 'admin', 'developer'].includes(user.role)) return;

    // 2. Real-time Riwayat Transaksi
    catat(db.collection('pos_riwayat').onSnapshot((snapshot) => {
        dataRiwayat = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
            .sort((a, b) => Number(a.id) - Number(b.id));

        localStorage.setItem('pos_riwayat', JSON.stringify(dataRiwayat));
        if (typeof renderRiwayat === 'function') renderRiwayat();
        if (typeof renderMekanik === 'function') renderMekanik();
        if (typeof renderDashboard === 'function') renderDashboard();
    }, err => console.error("Error sync riwayat:", err)));

    // 3. Real-time Data Pelanggan
    catat(db.collection('pos_pelanggan').onSnapshot((snapshot) => {
        dataPelanggan = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
            .sort((a, b) => Number(a.id) - Number(b.id));

        localStorage.setItem('pos_pelanggan', JSON.stringify(dataPelanggan));
        const kwPel = document.getElementById('search-pelanggan')?.value || '';
        if (typeof renderPelanggan === 'function') renderPelanggan(kwPel);
    }, err => console.error("Error sync pelanggan:", err)));

    // 3b. Real-time Data Mekanik Bengkel
    catat(db.collection('pos_mekanik').onSnapshot((snapshot) => {
        if (typeof dataMekanik !== 'undefined') {
            dataMekanik = snapshot.docs
                .map(doc => bersihkanData(doc.data()))
                .sort((a, b) => Number(a.id) - Number(b.id));
            localStorage.setItem('pos_mekanik', JSON.stringify(dataMekanik));
            if (typeof renderMekanik === 'function') renderMekanik(document.getElementById('search-mekanik')?.value || '');
            if (typeof renderDashboard === 'function') renderDashboard();
        }
    }, err => console.error("Error sync mekanik:", err)));

    // 6. Real-time Master Jasa Servis
    catat(db.collection('pos_jasa').onSnapshot((snapshot) => {
        if (snapshot.empty) {
            if (!isAdminAtauDevAktif()) return;
            if (typeof getDefaultJasa === 'function') {
                getDefaultJasa().forEach(j => simpanDokumenFirestore('pos_jasa', j));
            }
            return;
        }
        dataJasa = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
            .sort((a, b) => Number(a.id) - Number(b.id));
        localStorage.setItem('pos_jasa', JSON.stringify(dataJasa));
        if (typeof renderJasaMaster === 'function') renderJasaMaster();
    }, err => console.error("Error sync jasa:", err)));

    // 7. Real-time Pengaturan Poin & Loyalitas
    catat(db.collection('pos_pengaturan').doc('poin').onSnapshot((doc) => {
        if (doc.exists) {
            dataPoin = bersihkanData(doc.data());
            localStorage.setItem('pos_poin', JSON.stringify(dataPoin));
            if (typeof loadPengaturanPoin === 'function') loadPengaturanPoin();
            if (typeof renderKeranjang === 'function') renderKeranjang();
        } else if (typeof dataPoin !== 'undefined' && isAdminAtauDevAktif()) {
            db.collection('pos_pengaturan').doc('poin').set(dataPoin);
        }
    }, err => console.error("Error sync poin:", err)));

    // 8. Real-time Pengaturan Struk & Pajak POS
    catat(db.collection('pos_pengaturan').doc('pos').onSnapshot((doc) => {
        if (doc.exists) {
            dataPosConfig = bersihkanData(doc.data());
            localStorage.setItem('pos_config', JSON.stringify(dataPosConfig));
            if (typeof loadPengaturanPos === 'function') loadPengaturanPos();
            if (typeof renderKeranjang === 'function') renderKeranjang();
        } else if (typeof dataPosConfig !== 'undefined' && isAdminAtauDevAktif()) {
            db.collection('pos_pengaturan').doc('pos').set(dataPosConfig);
        }
    }, err => console.error("Error sync pos config:", err)));

    // 9. Real-time Pengaturan Non-Tunai (Rekening & QRIS Dinamis)
    catat(db.collection('pos_pengaturan').doc('payment').onSnapshot((doc) => {
        if (doc.exists) {
            dataPayment = bersihkanData(doc.data());
            localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
            if (typeof loadPengaturanPayment === 'function') loadPengaturanPayment();
        } else if (typeof dataPayment !== 'undefined' && isAdminAtauDevAktif()) {
            db.collection('pos_pengaturan').doc('payment').set(dataPayment);
        }
    }, err => console.error("Error sync payment:", err)));

    // 10. Real-time Shift Aktif & Riwayat Tutup Kas
    catat(db.collection('pos_pengaturan').doc('shift_aktif').onSnapshot((doc) => {
        if (doc.exists) {
            dataShiftAktif = bersihkanData(doc.data());
            localStorage.setItem('pos_shift_aktif', JSON.stringify(dataShiftAktif));
        } else {
            dataShiftAktif = null;
            localStorage.removeItem('pos_shift_aktif');
        }
        if (typeof updateShiftHeaderUI === 'function') updateShiftHeaderUI();
    }, err => console.error("Error sync shift aktif:", err)));

    catat(db.collection('pos_shift').onSnapshot((snapshot) => {
        dataRiwayatShift = snapshot.docs
            .map(doc => bersihkanData(doc.data()))
            .sort((a, b) => Number(b.id) - Number(a.id));
        localStorage.setItem('pos_riwayat_shift', JSON.stringify(dataRiwayatShift));
        if (typeof renderRiwayatShiftMini === 'function') renderRiwayatShiftMini();
    }, err => console.error("Error sync riwayat shift:", err)));

    // Daftar akun: hanya untuk yang berizin mengelola pengguna
    if (user.role === 'developer' || (user.role === 'admin' && user.izin?.kelolaPengguna)) {
        catat(db.collection('pos_users').onSnapshot(snapshot => {
            dataAkun = snapshot.docs.map(d => ({ ...bersihkanData(d.data()), id: d.id }));
            if (typeof renderPengguna === 'function') renderPengguna();
            if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
        }, err => console.error('Error sync users:', err)));
    }

    setTimeout(() => sinkronStokDariSheets({ modeHilang: 'nol' }), 2000);
}

// Hapus salinan data internal di browser saat keluar
function bersihkanDataPrivat() {
    hentikanListenerPrivat();
    ['pos_users', 'pos_riwayat', 'pos_pelanggan', 'pos_mekanik', 'pos_shift_aktif', 'pos_riwayat_shift']
        .forEach(k => localStorage.removeItem(k));
    if (typeof dataRiwayat !== 'undefined') dataRiwayat = [];
    if (typeof dataPelanggan !== 'undefined') dataPelanggan = [];
    if (typeof dataMekanik !== 'undefined') dataMekanik = [];
    if (typeof dataAkun !== 'undefined') dataAkun = [];
}

window.addEventListener('DOMContentLoaded', () => {
    jalankanListenerPublik();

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
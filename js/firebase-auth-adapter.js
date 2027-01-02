// js/firebase-auth-adapter.js
// Login, daftar, reset password, dan sesi memakai Firebase Authentication.
// Password tidak pernah disimpan di Firestore maupun di browser.

const fbAuth = firebase.auth();

function pesanErrorAuth(err) {
    switch (err?.code) {
        case 'auth/invalid-email': return 'Format email tidak valid.';
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential': return 'Email atau password salah.';
        case 'auth/email-already-in-use': return 'Email ini sudah terdaftar. Silakan masuk.';
        case 'auth/weak-password': return 'Password minimal 6 karakter.';
        case 'auth/too-many-requests': return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
        case 'auth/network-request-failed': return 'Koneksi internet terputus.';
        case 'auth/requires-recent-login': return 'Demi keamanan, keluar lalu masuk lagi sebelum mengganti password.';
        default: return 'Terjadi kesalahan. Coba lagi.';
    }
}

// ---------- Login ----------
window.login = async function() {
    const email = (document.getElementById('username')?.value || '').trim().toLowerCase();
    const password = document.getElementById('password')?.value || '';
    document.getElementById('login-error')?.classList.remove('show');
    if (!email || !password) {
        return tampilkanAuthAlert('login-error', 'login-error-text', 'Harap isi email dan password.');
    }
    try {
        await fbAuth.signInWithEmailAndPassword(email, password);
        // Selanjutnya ditangani onAuthStateChanged
    } catch (err) {
        tampilkanAuthAlert('login-error', 'login-error-text', pesanErrorAuth(err));
    }
};

// ---------- Daftar (selalu User, menunggu ACC) ----------
let sedangDaftar = false;

window.registerAkun = async function() {
    const nilai = id => (document.getElementById(id)?.value || '').trim();
    const name = nilai('reg-nama');
    const username = nilai('reg-username').toLowerCase();
    const email = nilai('reg-email').toLowerCase();
    const telp = nilai('reg-telp');
    const password = document.getElementById('reg-password')?.value || '';
    const konfirmasi = document.getElementById('reg-confirm')?.value || '';
    const gagal = pesan => tampilkanAuthAlert('register-alert', 'register-alert-text', pesan);
    document.getElementById('register-alert')?.classList.remove('show');

    if (name.length < 2) return gagal('Nama lengkap minimal 2 karakter.');
    if (!/^[a-z0-9._]{3,24}$/.test(username)) return gagal('Username 3–24 karakter tanpa spasi.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return gagal('Format email tidak valid.');
    if (password.length < 6) return gagal('Password minimal 6 karakter.');
    if (password !== konfirmasi) return gagal('Konfirmasi password tidak cocok.');
    if (!document.getElementById('reg-terms')?.checked) return gagal('Silakan centang persetujuan.');

    sedangDaftar = true;
    try {
        const cred = await fbAuth.createUserWithEmailAndPassword(email, password);
        const uid = cred.user.uid;
        await db.collection('pos_users').doc(uid).set({
            id: uid, uid, name, username, email, telp,
            role: 'user', status: 'pending', protected: false,
            createdAt: new Date().toISOString()
        });
        document.getElementById('form-register')?.reset();
        updatePasswordStrength('');
        sedangDaftar = false;
        await mulaiSesi(cred.user);
        showToast?.('Akun terdaftar sebagai User. Menunggu ACC Admin.', 'success', 4800);
    } catch (err) {
        sedangDaftar = false;
        gagal(pesanErrorAuth(err));
    }
};

// ---------- Lupa password: Firebase mengirim tautan ke email ----------
window.kirimResetPassword = async function() {
    const email = (document.getElementById('reset-email-input')?.value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', 'Masukkan email terdaftar Anda.');
    }
    try {
        await fbAuth.sendPasswordResetEmail(email);
    } catch (err) {
        if (err?.code !== 'auth/user-not-found') {
            return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', pesanErrorAuth(err));
        }
    }
    tutupModalResetPassword();
    tampilkanAuthAlert('login-error', 'login-error-text', 'Jika email tersebut terdaftar, tautan reset sudah dikirim. Cek Inbox atau Spam.', 'success');
};

// ---------- Logout ----------
window.logout = async function() {
    try { await fbAuth.signOut(); } catch (e) {}
    akhiriSesiLokal();
};

// ---------- Sesi ----------
let stopProfil = null;

function hentikanSemuaListener() {
    if (stopProfil) { stopProfil(); stopProfil = null; }
    hentikanListenerPrivat();
}

function mulaiSesi(fbUser) {
    hentikanSemuaListener();
    let pertama = true;

    return new Promise(resolve => {
        stopProfil = db.collection('pos_users').doc(fbUser.uid).onSnapshot(doc => {
            if (!doc.exists) {
                showToast?.('Akun ini sudah dinonaktifkan. Hubungi admin.', 'error', 6000);
                window.logout();
                return resolve();
            }
            const p = bersihkanData(doc.data());
            const role = p.role || 'user';
            const status = p.status || 'pending';
            const baru = {
                uid: fbUser.uid, role, status,
                name: p.name || 'Pengguna',
                username: p.username || '',
                email: fbUser.email,
                izin: normalisasiPermissions(role, p.izin)
            };
            const berubah = !currentUser || currentUser.role !== role || currentUser.status !== status
                || JSON.stringify(currentUser.izin) !== JSON.stringify(baru.izin);
            currentUser = baru;
            localStorage.setItem('pos_user', JSON.stringify(currentUser));

            if (berubah) {
                jalankanListenerPrivat(currentUser);
                if (pertama && location.hash === '#beranda') showScreen('landing');
                else masukDashboard();
            } else {
                updateUserIdentityUI();
            }
            if (pertama) {
                pertama = false;
                jalankanSistemAktivitas();
                resolve();
            }
        }, err => {
            console.error('Gagal membaca profil:', err);
            showToast?.('Tidak bisa membaca profil akun. Periksa aturan Firestore.', 'error', 6000);
            resolve();
        });
    });
}

window.addEventListener('DOMContentLoaded', () => {
    // Buang data akun lama (berisi password) yang tersimpan di browser
    localStorage.removeItem('pos_users');

    fbAuth.onAuthStateChanged(fbUser => {
        if (fbUser) {
            const terakhir = Number(localStorage.getItem('pos_waktu_aktif') || 0);
            if (terakhir && Date.now() - terakhir > WAKTU_KEDALUWARSA) return window.logout();
            if (!sedangDaftar) mulaiSesi(fbUser);
            return;
        }

        hentikanSemuaListener();
        let tersimpan = null;
        try { tersimpan = JSON.parse(localStorage.getItem('pos_user')); } catch (e) {}
        if (tersimpan?.role === 'pelanggan') {
            currentUser = { role: 'pelanggan', status: 'approved', name: 'Tamu', username: 'tamu' };
            masukDashboard();
            return;
        }
        localStorage.removeItem('pos_user');
        if (location.hash === '#daftar') { showScreen('auth'); switchAuthTab('register'); }
        else if (location.hash === '#masuk' || location.hash === '#dashboard') { showScreen('auth'); switchAuthTab('login'); }
        else showScreen('landing');
    });
});

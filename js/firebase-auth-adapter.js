// js/firebase-auth-adapter.js
// Adapter opsional untuk beralih ke Firebase Authentication asli (password ter-hash aman & reset via Gmail).
// Cara mengaktifkan:
//   1. Buka Firebase Console -> Authentication -> Sign-in method -> Aktifkan "Email/Password".
//   2. Ubah window.FIREBASE_AUTH_ENABLED = true di js/firebase-config.js.
//   3. Deploy firestore.rules untuk mengunci database berdasarkan role & UID.

(function initFirebaseAuthAdapter() {
    if (typeof firebase === 'undefined' || !firebase.auth) return;

    const fbAuth = firebase.auth();

    // Helper: ubah error code Firebase Auth menjadi pesan Bahasa Indonesia yang ramah
    function mapAuthError(err) {
        const code = err?.code || '';
        switch (code) {
            case 'auth/invalid-email': return 'Format email tidak valid.';
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential': return 'Email atau password salah.';
            case 'auth/email-already-in-use': return 'Email ini sudah terdaftar. Silakan masuk.';
            case 'auth/weak-password': return 'Password minimal 6 karakter.';
            case 'auth/too-many-requests': return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
            case 'auth/network-request-failed': return 'Koneksi internet terputus.';
            default: return err?.message || 'Terjadi kesalahan autentikasi.';
        }
    }

    // API Produksi: Login via Firebase Auth
    window.fbLoginEmail = async function(email, password) {
        const cred = await fbAuth.signInWithEmailAndPassword(email.trim().toLowerCase(), password);
        const uid = cred.user.uid;
        const doc = await db.collection('pos_users').doc(uid).get();
        if (!doc.exists) {
            throw new Error('Profil pengguna tidak ditemukan di database.');
        }
        const profile = doc.data();
        return { uid, ...profile };
    };

    // API Produksi: Daftar sebagai User (status pending menunggu ACC Admin)
    window.fbRegisterUser = async function({ name, username, email, telp, password }) {
        const cred = await fbAuth.createUserWithEmailAndPassword(email.trim().toLowerCase(), password);
        const uid = cred.user.uid;
        const profile = {
            id: uid,
            uid,
            name: name.trim(),
            username: username.trim().toLowerCase(),
            email: email.trim().toLowerCase(),
            telp: (telp || '').trim(),
            role: 'user',
            status: 'pending',
            protected: false,
            createdAt: new Date().toISOString()
        };
        await db.collection('pos_users').doc(uid).set(profile);
        return profile;
    };

    // API Produksi: Kirim Email Reset Password Asli ke Gmail pengguna
    window.fbSendPasswordReset = async function(email) {
        await fbAuth.sendPasswordResetEmail(email.trim().toLowerCase());
        return true;
    };

    // API Produksi: Logout Firebase Auth
    window.fbSignOut = async function() {
        await fbAuth.signOut();
    };

    // Jika mode produksi diaktifkan (window.FIREBASE_AUTH_ENABLED === true),
    // arahkan login(), registerAkun(), kirimKodeOTP(), dan logout() ke Firebase Auth asli.
    window.addEventListener('DOMContentLoaded', () => {
        if (!window.FIREBASE_AUTH_ENABLED) return;

        console.info('[KasirPro] Mode Firebase Authentication AKTIF.');

        // Sesuaikan placeholder & label input username agar mendukung email
        const userLabel = document.querySelector('label[for="username"]');
        const userInput = document.getElementById('username');
        if (userLabel) userLabel.textContent = 'Email Terdaftar';
        if (userInput) {
            userInput.type = 'email';
            userInput.placeholder = 'nama@gmail.com';
        }

        // Override login() menggunakan Firebase Auth
        const origLogin = window.login;
        window.login = async function() {
            const email = (document.getElementById('username')?.value || '').trim();
            const pass = document.getElementById('password')?.value || '';
            if (!email || !pass) {
                return tampilkanAuthAlert('login-error', 'login-error-text', 'Harap isi email dan password.');
            }
            if (!email.includes('@')) {
                return tampilkanAuthAlert('login-error', 'login-error-text', 'Dalam mode online, masukkan alamat email terdaftar Anda.');
            }
            try {
                const profile = await window.fbLoginEmail(email, pass);
                currentUser = {
                    uid: profile.uid,
                    role: profile.role || 'user',
                    status: profile.status || 'pending',
                    name: profile.name,
                    username: profile.username,
                    email: profile.email
                };
                localStorage.setItem('pos_user', JSON.stringify(currentUser));
                localStorage.setItem('pos_waktu_aktif', Date.now());
                masukDashboard();
                jalankanSistemAktivitas();
                showToast?.(`Selamat datang, ${currentUser.name}!`, 'success');
            } catch (err) {
                tampilkanAuthAlert('login-error', 'login-error-text', mapAuthError(err));
            }
        };

        // Override registerAkun() menggunakan Firebase Auth
        window.registerAkun = async function() {
            const name = (document.getElementById('reg-nama')?.value || '').trim();
            const username = (document.getElementById('reg-username')?.value || '').trim().toLowerCase();
            const email = (document.getElementById('reg-email')?.value || '').trim().toLowerCase();
            const telp = (document.getElementById('reg-telp')?.value || '').trim();
            const password = document.getElementById('reg-password')?.value || '';
            const confirmPw = document.getElementById('reg-confirm')?.value || '';
            const terms = document.getElementById('reg-terms')?.checked;

            if (name.length < 2) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Nama lengkap minimal 2 karakter.');
            if (!/^[a-z0-9._]{3,24}$/.test(username)) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Username 3–24 karakter tanpa spasi.');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Format email tidak valid.');
            if (password.length < 6) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Password minimal 6 karakter.');
            if (password !== confirmPw) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Konfirmasi password tidak cocok.');
            if (!terms) return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Silakan centang persetujuan.');

            try {
                const profile = await window.fbRegisterUser({ name, username, email, telp, password });
                currentUser = {
                    uid: profile.uid,
                    role: 'user',
                    status: 'pending',
                    name: profile.name,
                    username: profile.username,
                    email: profile.email
                };
                localStorage.setItem('pos_user', JSON.stringify(currentUser));
                localStorage.setItem('pos_waktu_aktif', Date.now());
                document.getElementById('form-register')?.reset();
                updatePasswordStrength('');
                masukDashboard();
                jalankanSistemAktivitas();
                showToast?.('Akun terdaftar sebagai User! Menunggu ACC Admin.', 'success', 4800);
            } catch (err) {
                tampilkanAuthAlert('register-alert', 'register-alert-text', mapAuthError(err));
            }
        };

        // Override kirimKodeOTP() agar mengirim link reset password asli ke Gmail
        window.kirimKodeOTP = async function() {
            const email = (document.getElementById('reset-email-input')?.value || '').trim().toLowerCase();
            if (!email || !email.includes('@')) {
                return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', 'Masukkan alamat email terdaftar Anda.');
            }
            try {
                await window.fbSendPasswordReset(email);
                tutupModalResetPassword();
                tampilkanAuthAlert('login-error', 'login-error-text', `Tautan reset password telah dikirim ke ${email}. Silakan cek inbox atau folder Spam.`, 'success');
                showToast?.('Email reset password berhasil dikirim!', 'success', 5000);
            } catch (err) {
                tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', mapAuthError(err));
            }
        };

        // Override logout() agar juga keluar dari sesi Firebase Auth
        const origLogout = window.logout;
        window.logout = async function() {
            try { await window.fbSignOut(); } catch (e) {}
            if (typeof origLogout === 'function') origLogout();
        };

        // Listener real-time profil user aktif & daftar akun (khusus Admin) saat mode produksi
        let unsubProfile = null;
        let unsubAllUsers = null;
        fbAuth.onAuthStateChanged((fbUser) => {
            if (unsubProfile) { unsubProfile(); unsubProfile = null; }
            if (unsubAllUsers) { unsubAllUsers(); unsubAllUsers = null; }
            if (!fbUser) return;

            unsubProfile = db.collection('pos_users').doc(fbUser.uid).onSnapshot((doc) => {
                if (!doc.exists) return;
                const p = doc.data();
                if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid === fbUser.uid) {
                    const changed = currentUser.role !== p.role
                        || currentUser.status !== p.status
                        || currentUser.name !== p.name
                        || JSON.stringify(currentUser.izin || {}) !== JSON.stringify(p.izin || {});
                    currentUser.role = p.role;
                    currentUser.status = p.status;
                    currentUser.name = p.name;
                    if (typeof normalisasiPermissions === 'function') {
                        currentUser.izin = normalisasiPermissions(p.role, p.izin);
                    } else if (p.izin) {
                        currentUser.izin = p.izin;
                    }
                    localStorage.setItem('pos_user', JSON.stringify(currentUser));
                    if (changed) {
                        updateUserIdentityUI?.();
                        aturHakAkses?.();
                        if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
                    }
                }
                const canReadAllUsers = (p.role === 'developer' || (p.role === 'admin' && p.izin && p.izin.kelolaPengguna)) && p.status === 'approved';
                if (canReadAllUsers && !unsubAllUsers) {
                    unsubAllUsers = db.collection('pos_users').onSnapshot((snap) => {
                        dataAkun = snap.docs.map(d => d.data());
                        localStorage.setItem('pos_users', JSON.stringify(dataAkun));
                        if (typeof renderPengguna === 'function') renderPengguna();
                        if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
                    }, err => console.error('Error sync admin users:', err));
                }
            }, err => console.error('Error sync own profile:', err));
        });

        // Simpan referensi fungsi lama hanya untuk fallback debugging
        window._legacyLocalLogin = origLogin;
    });
})();

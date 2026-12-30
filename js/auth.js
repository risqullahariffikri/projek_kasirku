// js/auth.js — Login, Register, Guest Mode, Role Access & Session Management

let currentUser = null;
const WAKTU_KEDALUWARSA = 30 * 60 * 1000; // 30 menit
let timerAktivitas;
let aktivitasListenerTerpasang = false;

function getDefaultPermissions(role = 'user') {
    if (role === 'developer') {
        return {
            resetData: true,
            kelolaPengguna: true,
            backupData: true,
            kelolaEmailOtp: true,
            lihatHargaModal: true
        };
    }
    if (role === 'admin') {
        return {
            resetData: false,
            kelolaPengguna: false,
            backupData: false,
            kelolaEmailOtp: false,
            lihatHargaModal: true
        };
    }
    return {
        resetData: false,
        kelolaPengguna: false,
        backupData: false,
        kelolaEmailOtp: false,
        lihatHargaModal: false
    };
}

function normalisasiPermissions(role, izinObj) {
    const def = getDefaultPermissions(role);
    if (role === 'developer') return def;
    if (!izinObj || typeof izinObj !== 'object') return def;
    const out = { ...def };
    Object.keys(def).forEach(k => {
        if (typeof izinObj[k] === 'boolean') out[k] = izinObj[k];
    });
    return out;
}

function isDeveloperAktif() {
    return typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer';
}

function isAdminAtauDevAktif() {
    return typeof currentUser !== 'undefined' && currentUser && (currentUser.role === 'admin' || currentUser.role === 'developer');
}

function punyaIzin(permKey) {
    if (typeof currentUser === 'undefined' || !currentUser) return false;
    if (currentUser.role === 'developer') return true;
    const izin = normalisasiPermissions(currentUser.role, currentUser.izin);
    return !!izin[permKey];
}

function isAkunUtamaDev(akun) {
    if (!akun) return false;
    return akun.protected === true || Number(akun.id) === 1 || String(akun.username || '').toLowerCase() === 'admin';
}

function getDaftarAkunAktif() {
    const defaultAkun = [
        { id: 1, name: 'Developer Utama', username: 'admin', password: '123', role: 'developer', status: 'approved', protected: true },
        { id: 2, name: 'Kasir 1', username: 'kasir', password: '456', role: 'kasir', status: 'approved' }
    ];

    if (typeof dataAkun !== 'undefined' && Array.isArray(dataAkun) && dataAkun.length > 0) {
        return dataAkun;
    }

    try {
        const stored = JSON.parse(localStorage.getItem('pos_users'));
        if (Array.isArray(stored) && stored.length > 0) {
            return stored;
        }
    } catch (e) {
        // fallback ke default
    }

    return defaultAkun;
}

// ==========================================
// 1. AUTH TAB SWITCHER & UI HELPERS
// ==========================================
function switchAuthTab(tab = 'login') {
    const isRegister = tab === 'register';

    document.getElementById('tab-btn-login')?.classList.toggle('active', !isRegister);
    document.getElementById('tab-btn-register')?.classList.toggle('active', isRegister);
    document.getElementById('auth-pane-login')?.classList.toggle('active', !isRegister);
    document.getElementById('auth-pane-register')?.classList.toggle('active', isRegister);

    // Sembunyikan alert lama
    document.getElementById('login-error')?.classList.remove('show');
    document.getElementById('register-alert')?.classList.remove('show');

    // Fokus ke input pertama yang relevan
    setTimeout(() => {
        // Di HP jangan fokus otomatis: keyboard muncul dan layar terdorong ke atas
        if (window.matchMedia('(pointer: coarse)').matches) return;

        if (isRegister) {
            document.getElementById('reg-nama')?.focus();
        } else {
            document.getElementById('username')?.focus();
        }
    }, 80);
}

function tampilkanAuthAlert(elId, textId, pesan, type = 'error') {
    const box = document.getElementById(elId);
    const txt = document.getElementById(textId);
    if (!box || !txt) return;
    box.className = `auth-alert ${type} show`;
    txt.textContent = pesan;
}

function toggleInputPassword(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';

    if (btn) {
        btn.innerHTML = isHidden
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    }
}

function updatePasswordStrength(pw = '') {
    const barsWrap = document.getElementById('pw-strength-bars');
    const label = document.getElementById('pw-strength-label');
    if (!barsWrap || !label) return;

    const bars = barsWrap.querySelectorAll('span');
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 9) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;

    if (!pw) score = 0;

    const configs = [
        { color: '#e2e8f0', text: '—', textColor: '#64748b' },
        { color: '#ef4444', text: 'Lemah', textColor: '#dc2626' },
        { color: '#f59e0b', text: 'Cukup', textColor: '#d97706' },
        { color: '#3b82f6', text: 'Baik', textColor: '#2563eb' },
        { color: '#10b981', text: 'Kuat', textColor: '#059669' }
    ];

    const cfg = configs[score];
    bars.forEach((bar, idx) => {
        bar.style.background = idx < score ? cfg.color : '#e2e8f0';
    });
    label.textContent = cfg.text;
    label.style.color = cfg.textColor;
}

// ==========================================
// 2. LOGIN
// ==========================================
function login() {
    const user = (document.getElementById('username')?.value || '').trim();
    const pass = document.getElementById('password')?.value || '';
    const errBox = document.getElementById('login-error');

    if (errBox) errBox.classList.remove('show');

    if (!user || !pass) {
        tampilkanAuthAlert('login-error', 'login-error-text', 'Harap isi username dan password.');
        return;
    }

    const daftarAkun = getDaftarAkunAktif();
    const akunDitemukan = daftarAkun.find(u =>
        String(u.username || '').toLowerCase() === user.toLowerCase() && u.password === pass
    );

    if (!akunDitemukan) {
        tampilkanAuthAlert('login-error', 'login-error-text', 'Username atau password yang Anda masukkan salah!');
        return;
    }

    // Migrasi otomatis akun utama lama (protected / id 1 / username 'admin') menjadi role 'developer'
    let roleLogin = akunDitemukan.role || 'user';
    if (isAkunUtamaDev(akunDitemukan) && roleLogin === 'admin') {
        roleLogin = 'developer';
        akunDitemukan.role = 'developer';
        akunDitemukan.status = 'approved';
        akunDitemukan.protected = true;
        if (typeof simpanDokumenFirestore === 'function') {
            simpanDokumenFirestore('pos_users', akunDitemukan);
        }
        try {
            localStorage.setItem('pos_users', JSON.stringify(daftarAkun));
        } catch (e) {}
    }

    currentUser = {
        role: roleLogin,
        status: akunDitemukan.status || (roleLogin === 'user' ? 'pending' : 'approved'),
        name: akunDitemukan.name,
        username: akunDitemukan.username,
        email: akunDitemukan.email || '',
        izin: normalisasiPermissions(roleLogin, akunDitemukan.izin)
    };

    localStorage.setItem('pos_user', JSON.stringify(currentUser));
    localStorage.setItem('pos_waktu_aktif', Date.now());
    masukDashboard();
    jalankanSistemAktivitas();
    if (typeof showToast === 'function') {
        if (currentUser.role === 'user' || currentUser.status === 'pending') {
            showToast(`Masuk sebagai User — menunggu ACC Admin untuk akses kerja.`, 'warning', 4500);
        } else {
            showToast(`Selamat datang kembali, ${currentUser.name}!`, 'success');
        }
    }
}

// ==========================================
// 2b. LOGIN DEMO INSTAN (ADMIN / KASIR)
// ==========================================
function loginDemo(targetRole = 'developer') {
    const daftarAkun = getDaftarAkunAktif();
    const isDevTarget = targetRole === 'developer' || targetRole === 'admin';
    const fallbackUsername = isDevTarget ? 'admin' : 'kasir';

    let akunDemo = daftarAkun.find(u => String(u.username || '').toLowerCase() === fallbackUsername)
        || daftarAkun.find(u => u.role === targetRole && u.status !== 'pending');

    if (!akunDemo) {
        akunDemo = isDevTarget
            ? { id: 1, name: 'Developer Utama', username: 'admin', password: '123', role: 'developer', status: 'approved', protected: true }
            : { id: 2, name: 'Kasir 1', username: 'kasir', password: '456', role: 'kasir', status: 'approved' };
    }

    const demoRole = isAkunUtamaDev(akunDemo) ? 'developer' : akunDemo.role;
    currentUser = {
        role: demoRole,
        status: 'approved',
        name: akunDemo.name,
        username: akunDemo.username,
        izin: normalisasiPermissions(demoRole, akunDemo.izin)
    };

    localStorage.setItem('pos_user', JSON.stringify(currentUser));
    localStorage.setItem('pos_waktu_aktif', Date.now());
    masukDashboard();
    jalankanSistemAktivitas();
    if (typeof showToast === 'function') {
        const label = demoRole === 'developer' ? 'Development' : (demoRole === 'admin' ? 'Admin' : 'Kasir');
        showToast(`Masuk sebagai Demo ${label} (${akunDemo.name}).`, 'success');
    }
}

// ==========================================
// 3. DAFTAR AKUN BARU (SELALU SEBAGAI USER — MENUNGGU ACC ADMIN)
// ==========================================
function registerAkun() {
    const nama = (document.getElementById('reg-nama')?.value || '').trim();
    const username = (document.getElementById('reg-username')?.value || '').trim().toLowerCase();
    const email = (document.getElementById('reg-email')?.value || '').trim().toLowerCase();
    const telp = (document.getElementById('reg-telp')?.value || '').trim();
    const password = document.getElementById('reg-password')?.value || '';
    const confirmPw = document.getElementById('reg-confirm')?.value || '';
    const terms = document.getElementById('reg-terms')?.checked;

    const alertBox = document.getElementById('register-alert');
    if (alertBox) alertBox.classList.remove('show');

    if (nama.length < 2) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Nama lengkap minimal 2 karakter.');
    }

    if (!/^[a-z0-9._]{3,24}$/.test(username)) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Username harus 3–24 karakter (huruf, angka, titik, atau underscore, tanpa spasi).');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Masukkan alamat email aktif yang valid (contoh: nama@gmail.com).');
    }

    if (password.length < 6) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Password minimal 6 karakter demi keamanan akun.');
    }

    if (password !== confirmPw) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Konfirmasi password tidak cocok.');
    }

    if (!terms) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', 'Silakan centang persetujuan kebijakan penggunaan.');
    }

    const daftarAkun = getDaftarAkunAktif();
    const sudahAda = daftarAkun.some(u => String(u.username || '').toLowerCase() === username);
    if (sudahAda) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', `Username "${username}" sudah terdaftar. Silakan pilih username lain.`);
    }

    const emailSudahAda = daftarAkun.some(u => u.email && String(u.email).toLowerCase() === email);
    if (emailSudahAda) {
        return tampilkanAuthAlert('register-alert', 'register-alert-text', `Email "${email}" sudah terdaftar pada akun lain.`);
    }

    // Setiap pendaftar baru selalu masuk sebagai USER dengan status PENDING (menunggu ACC Admin)
    const akunBaru = {
        id: Date.now(),
        name: nama,
        username: username,
        email: email,
        password: password,
        role: 'user',
        status: 'pending',
        telp: telp,
        createdAt: new Date().toISOString()
    };

    if (typeof dataAkun !== 'undefined' && Array.isArray(dataAkun)) {
        dataAkun.push(akunBaru);
        localStorage.setItem('pos_users', JSON.stringify(dataAkun));
    } else {
        daftarAkun.push(akunBaru);
        localStorage.setItem('pos_users', JSON.stringify(daftarAkun));
    }

    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_users', akunBaru);
    }

    document.getElementById('form-register')?.reset();
    updatePasswordStrength('');

    // Auto-login sebagai User dengan status Menunggu ACC Admin
    currentUser = {
        role: 'user',
        status: 'pending',
        name: akunBaru.name,
        username: akunBaru.username,
        email: akunBaru.email
    };
    localStorage.setItem('pos_user', JSON.stringify(currentUser));
    localStorage.setItem('pos_waktu_aktif', Date.now());

    masukDashboard();
    jalankanSistemAktivitas();
    if (typeof renderPengguna === 'function') renderPengguna();
    if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
    if (typeof showToast === 'function') {
        showToast(`Pendaftaran berhasil sebagai User! Menunggu ACC Admin untuk mengaktifkan akses kerja.`, 'info', 5200);
    }
}

// ==========================================
// 4. LOGIN TAMU
// ==========================================
function loginTamu() {
    currentUser = { role: 'pelanggan', status: 'approved', name: 'Tamu', username: 'tamu' };
    localStorage.setItem('pos_user', JSON.stringify(currentUser));
    localStorage.setItem('pos_waktu_aktif', Date.now());
    masukDashboard();
    jalankanSistemAktivitas();
    if (typeof showToast === 'function') {
        showToast('Masuk sebagai Tamu — mode lihat katalog harga.', 'info');
    }
}

// ==========================================
// 5. MASUK DASHBOARD & LOGOUT
// ==========================================
function updateUserIdentityUI() {
    if (!currentUser) return;
    const initials = (typeof getInitials === 'function') ? getInitials(currentUser.name) : 'KP';
    let roleText = currentUser.role;
    if (currentUser.role === 'developer') roleText = 'Development';
    else if (currentUser.role === 'admin') roleText = 'Admin Toko';
    else if (currentUser.role === 'kasir') roleText = 'Kasir';
    else if (currentUser.role === 'pelanggan') roleText = 'Pelanggan / Tamu';
    else if (currentUser.role === 'user' || currentUser.status === 'pending') roleText = 'User · Menunggu ACC';

    const elHeaderName = document.getElementById('user-info-name');
    const elHeaderRole = document.getElementById('user-info-role');
    const elHeaderAvatar = document.getElementById('header-avatar');
    const elSidebarName = document.getElementById('sidebar-user-name');
    const elSidebarRole = document.getElementById('sidebar-user-role');
    const elSidebarAvatar = document.getElementById('sidebar-avatar');

    if (elHeaderName) elHeaderName.innerText = currentUser.name;
    if (elHeaderRole) elHeaderRole.innerText = roleText;
    if (elHeaderAvatar) elHeaderAvatar.innerText = initials;
    if (elSidebarName) elSidebarName.innerText = currentUser.name;
    if (elSidebarRole) elSidebarRole.innerText = roleText;
    if (elSidebarAvatar) elSidebarAvatar.innerText = initials;
}

function masukDashboard() {
    if (typeof showScreen === 'function') {
        showScreen('dashboard');
    }
    window.location.hash = '#dashboard';

    updateUserIdentityUI();
    aturHakAkses();

    const isPendingUser = currentUser.role === 'user' || currentUser.status === 'pending';
    const isLimited = currentUser.role === 'pelanggan' || isPendingUser;

    if (isLimited) {
        const title = isPendingUser ? 'Katalog Harga (Menunggu ACC)' : 'Katalog Harga Barang';
        if (typeof switchTab === 'function') switchTab('stok', title);
    } else if (isAdminAtauDevAktif()) {
        const lastTab = localStorage.getItem('pos_active_tab');
        const lastTitle = localStorage.getItem('pos_active_title');
        if (lastTab && document.getElementById('tab-' + lastTab)) {
            if (typeof switchTab === 'function') switchTab(lastTab, lastTitle || 'Dashboard Penjualan');
        } else {
            if (typeof switchTab === 'function') switchTab('dashboard', 'Dashboard Penjualan');
        }
    } else {
        const lastTab = localStorage.getItem('pos_active_tab');
        const validKasirTab = (lastTab && lastTab !== 'dashboard' && lastTab !== 'pengaturan' && lastTab !== 'mekanik') ? lastTab : 'penjualan';
        const lastTitle = validKasirTab === lastTab ? (localStorage.getItem('pos_active_title') || 'Menu Penjualan') : 'Menu Penjualan';
        if (typeof switchTab === 'function') switchTab(validKasirTab, lastTitle);
    }

    if (typeof renderStok === 'function') renderStok();
    if (typeof renderRiwayat === 'function') renderRiwayat();
    if (typeof renderPelanggan === 'function') renderPelanggan();
    if (typeof renderMekanik === 'function') renderMekanik();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
}

function logout() {
    currentUser = null;
    localStorage.removeItem('pos_user');
    localStorage.removeItem('pos_active_tab');
    localStorage.removeItem('pos_active_title');
    localStorage.removeItem('pos_waktu_aktif');

    clearTimeout(timerAktivitas);

    const dropdown = document.getElementById('header-dropdown');
    if (dropdown) dropdown.style.display = 'none';

    const userInput = document.getElementById('username');
    const passInput = document.getElementById('password');
    if (userInput) userInput.value = '';
    if (passInput) passInput.value = '';
    document.getElementById('login-error')?.classList.remove('show');

    if (typeof bukaAuth === 'function') {
        bukaAuth('login');
    }
    if (typeof showToast === 'function') {
        showToast('Anda telah keluar dari sistem.', 'info');
    }
}

// ==========================================
// 6. PEMBATASAN HAK AKSES
// ==========================================
function aturHakAkses() {
    let style = document.getElementById('keamanan-css');
    if (!style) {
        style = document.createElement('style');
        style.id = 'keamanan-css';
        document.head.appendChild(style);
    }
    style.innerHTML = '';

    const pendingBanner = document.getElementById('pending-user-banner');
    const isPendingUser = currentUser && (currentUser.role === 'user' || currentUser.status === 'pending');

    if (pendingBanner) {
        pendingBanner.classList.toggle('show', !!isPendingUser);
    }

    if (currentUser.role === 'pelanggan' || isPendingUser) {
        style.innerHTML = `
            #nav-dashboard, #nav-penjualan, #nav-riwayat, #nav-pelanggan, #nav-mekanik, #btn-shift-pill { display: none !important; }
            .stok-header-action > div:last-child { display: none !important; }
            #tab-stok th:last-child, #tab-stok td:last-child { display: none !important; }
            #tab-stok .col-modal, #group-harga-modal { display: none !important; }
            #menu-pengaturan-link, #menu-pengaturan-garis { display: none !important; }
            .dev-only, .perm-kelola-pengguna, .perm-backup-data, .perm-email-otp, .perm-reset-data, .perm-system-section { display: none !important; }
        `;
    } else if (currentUser.role === 'kasir') {
        const rules = [
            '#nav-dashboard, #nav-mekanik { display: none !important; }',
            '.stok-header-action > div:last-child { display: none !important; }',
            '#tab-stok th:last-child, #tab-stok td:last-child { display: none !important; }',
            '#menu-pengaturan-link, #menu-pengaturan-garis { display: none !important; }',
            '.dev-only, .perm-kelola-pengguna, .perm-backup-data, .perm-email-otp, .perm-reset-data, .perm-system-section { display: none !important; }'
        ];
        if (!punyaIzin('lihatHargaModal')) {
            rules.push('#tab-stok .col-modal, #group-harga-modal { display: none !important; }');
        }
        style.innerHTML = rules.join('\n');
    } else if (currentUser.role === 'admin') {
        // Admin Toko: hak akses teknis diatur per-akun oleh Development
        const canUsers = punyaIzin('kelolaPengguna');
        const canBackup = punyaIzin('backupData');
        const canOtp = punyaIzin('kelolaEmailOtp');
        const canReset = punyaIzin('resetData');
        const canModal = punyaIzin('lihatHargaModal');
        const rules = ['.dev-only { display: none !important; }'];

        if (!canUsers) {
            rules.push('.perm-kelola-pengguna, #admin-acc-alert, #dropdown-pending-badge, #tab-pending-badge { display: none !important; }');
        }
        if (!canBackup) rules.push('.perm-backup-data { display: none !important; }');
        if (!canOtp) rules.push('.perm-email-otp { display: none !important; }');
        if (!canReset) rules.push('.perm-reset-data { display: none !important; }');
        if (!canBackup && !canOtp && !canReset) {
            rules.push('.perm-system-section { display: none !important; }');
        }
        if (!canModal) {
            rules.push('#tab-stok .col-modal, #group-harga-modal { display: none !important; }');
        }
        style.innerHTML = rules.join('\n');
    }
    // Developer (pengembang): akses penuh tanpa pembatasan CSS
}

// Sinkronkan perubahan role/status/izin akun yang sedang login secara real-time (misal saat diubah Developer)
function refreshSesiDariFirestore() {
    if (!currentUser || currentUser.username === 'tamu') return;
    if (typeof dataAkun === 'undefined' || !Array.isArray(dataAkun)) return;

    const latest = dataAkun.find(u => String(u.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
    if (!latest) return;

    // Pastikan akun utama selalu ber-role developer
    let roleTerbaru = latest.role;
    if (isAkunUtamaDev(latest) && roleTerbaru === 'admin') {
        roleTerbaru = 'developer';
    }

    const statusBaru = latest.status || (roleTerbaru === 'user' ? 'pending' : 'approved');
    const izinBaru = normalisasiPermissions(roleTerbaru, latest.izin);
    const izinBerubah = JSON.stringify(izinBaru) !== JSON.stringify(normalisasiPermissions(currentUser.role, currentUser.izin));
    const berubahRole = roleTerbaru !== currentUser.role || statusBaru !== currentUser.status;

    if (berubahRole || izinBerubah) {
        const duluPending = currentUser.role === 'user' || currentUser.status === 'pending';
        currentUser.role = roleTerbaru;
        currentUser.status = statusBaru;
        currentUser.name = latest.name;
        currentUser.izin = izinBaru;
        localStorage.setItem('pos_user', JSON.stringify(currentUser));

        updateUserIdentityUI();
        aturHakAkses();
        if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
        if (typeof renderStok === 'function') renderStok(document.getElementById('search-stok')?.value || '');

        if (berubahRole) {
            if (duluPending && statusBaru === 'approved' && (roleTerbaru === 'kasir' || roleTerbaru === 'admin' || roleTerbaru === 'developer')) {
                if (typeof switchTab === 'function') switchTab('penjualan', 'Menu Penjualan');
                if (typeof showToast === 'function') {
                    showToast(`Selamat! Akun Anda telah di-ACC sebagai ${roleTerbaru.toUpperCase()}.`, 'success', 5500);
                }
            } else if (roleTerbaru === 'user' || statusBaru === 'pending') {
                if (typeof switchTab === 'function') switchTab('stok', 'Katalog Harga (Menunggu ACC)');
                if (typeof showToast === 'function') {
                    showToast('Akses akun Anda diubah menjadi User (Menunggu ACC).', 'warning', 4500);
                }
            }
        } else if (izinBerubah && typeof showToast === 'function') {
            showToast('Hak akses khusus akun Anda diperbarui oleh Development.', 'info', 3500);
        }
    }
}

// ==========================================
// 7. PEMULIHAN PASSWORD (VERIFIKASI EMAIL OTP) & PULIHKAN ADMIN (MASTER KEY)
// ==========================================
let otpSession = null;

function switchResetTab(tab = 'email') {
    const isAdminTab = tab === 'admin';
    document.getElementById('reset-tab-btn-email')?.classList.toggle('active', !isAdminTab);
    document.getElementById('reset-tab-btn-admin')?.classList.toggle('active', isAdminTab);
    document.getElementById('reset-pane-email')?.classList.toggle('active', !isAdminTab);
    document.getElementById('reset-pane-admin')?.classList.toggle('active', isAdminTab);
    document.getElementById('reset-email-alert')?.classList.remove('show');
    document.getElementById('reset-otp-alert')?.classList.remove('show');
}

function bukaModalResetPassword(defaultTab = 'email') {
    otpSession = null;
    switchResetTab(defaultTab);
    kembaliKeStepEmail();

    const inputEmail = document.getElementById('reset-email-input');
    const inputMaster = document.getElementById('input-master-key');
    const inputAdminPass = document.getElementById('input-admin-new-pass');
    if (inputEmail) inputEmail.value = '';
    if (inputMaster) inputMaster.value = '';
    if (inputAdminPass) inputAdminPass.value = '';

    document.getElementById('modal-reset-password')?.classList.add('show');
    setTimeout(() => (defaultTab === 'admin' ? inputMaster?.focus() : inputEmail?.focus()), 100);
}

function tutupModalResetPassword() {
    document.getElementById('modal-reset-password')?.classList.remove('show');
    otpSession = null;
}

function lupaPassword() {
    bukaModalResetPassword('email');
}

function kembaliKeStepEmail() {
    const s1 = document.getElementById('reset-step-1');
    const s2 = document.getElementById('reset-step-2');
    if (s1) s1.style.display = 'block';
    if (s2) s2.style.display = 'none';
    document.getElementById('reset-email-alert')?.classList.remove('show');
    document.getElementById('reset-otp-alert')?.classList.remove('show');
}

let otpCooldownUntil = 0;

async function kirimKodeOTP() {
    const query = (document.getElementById('reset-email-input')?.value || '').trim().toLowerCase();
    document.getElementById('reset-email-alert')?.classList.remove('show');

    if (Date.now() < otpCooldownUntil) {
        const sisa = Math.ceil((otpCooldownUntil - Date.now()) / 1000);
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', `Tunggu ${sisa} detik sebelum mengirim ulang kode OTP.`);
    }

    if (!query) {
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', 'Masukkan email atau username Anda terlebih dahulu.');
    }

    const daftarAkun = getDaftarAkunAktif();
    const akun = daftarAkun.find(u =>
        (u.email && String(u.email).toLowerCase() === query) ||
        String(u.username || '').toLowerCase() === query
    );

    if (!akun) {
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', 'Akun dengan email atau username tersebut tidak ditemukan.');
    }

    if (!akun.email) {
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', 'Akun ini belum memiliki email terdaftar. Jika akun Admin, gunakan tab "Pulihkan Admin".');
    }

    const btn = document.getElementById('btn-send-reset-otp');
    const oldText = btn ? btn.textContent : '';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Mengirim OTP...';
    }

    // Generate kode OTP 6 digit (berlaku 5 menit)
    const kode = String(Math.floor(100000 + Math.random() * 900000));
    let hasilKirim = { sent: false, mode: 'demo' };
    if (typeof kirimEmailOtpAsli === 'function') {
        hasilKirim = await kirimEmailOtpAsli({
            toEmail: akun.email,
            toName: akun.name || akun.username,
            otpCode: kode,
            purpose: 'Reset Password Akun Kasirku'
        });
    }

    if (btn) {
        btn.disabled = false;
        btn.textContent = oldText || 'Kirim Kode OTP';
    }

    if (hasilKirim.mode === 'error') {
        return tampilkanAuthAlert('reset-email-alert', 'reset-email-alert-text', `Gagal mengirim email OTP: ${hasilKirim.error}`);
    }

    otpSession = {
        userId: akun.id,
        username: akun.username,
        email: akun.email,
        code: kode,
        expiresAt: Date.now() + 5 * 60 * 1000
    };
    otpCooldownUntil = Date.now() + 60 * 1000;

    const demoBox = document.getElementById('otp-demo-box');
    const realInfo = document.getElementById('otp-real-sent-box');
    const elCode = document.getElementById('otp-demo-code');
    const elTarget = document.getElementById('otp-target-email');
    const elRealTarget = document.getElementById('otp-real-target-email');

    if (elTarget) elTarget.textContent = akun.email;
    if (elRealTarget) elRealTarget.textContent = akun.email;

    if (hasilKirim.sent) {
        // Mode EmailJS asli: sembunyikan kode dari layar agar aman!
        if (demoBox) demoBox.classList.remove('show');
        if (realInfo) realInfo.classList.add('show');
        if (elCode) elCode.textContent = '••••••';
    } else {
        // Fallback mode simulasi lokal (EmailJS belum diaktifkan di Pengaturan)
        if (elCode) elCode.textContent = kode;
        if (demoBox) demoBox.classList.add('show');
        if (realInfo) realInfo.classList.remove('show');
    }

    document.getElementById('reset-otp-input').value = '';
    document.getElementById('reset-new-password').value = '';
    document.getElementById('reset-confirm-password').value = '';
    document.getElementById('reset-step-1').style.display = 'none';
    document.getElementById('reset-step-2').style.display = 'block';

    if (typeof showToast === 'function') {
        showToast(
            hasilKirim.sent
                ? `Kode OTP 6 digit telah dikirim ke ${akun.email}. Cek Inbox/Spam.`
                : `Kode OTP simulasi dibuat untuk ${akun.email} (aktifkan EmailJS di Pengaturan untuk kirim asli).`,
            hasilKirim.sent ? 'success' : 'info',
            5000
        );
    }
}

function verifikasiDanResetPassword() {
    document.getElementById('reset-otp-alert')?.classList.remove('show');

    if (!otpSession) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Sesi OTP tidak ditemukan. Silakan kirim ulang kode.');
    }

    if (Date.now() > otpSession.expiresAt) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Kode OTP sudah kedaluwarsa (melebihi 5 menit). Silakan kirim ulang.');
    }

    const inputOtp = (document.getElementById('reset-otp-input')?.value || '').trim();
    const passBaru = document.getElementById('reset-new-password')?.value || '';
    const confirmBaru = document.getElementById('reset-confirm-password')?.value || '';

    if (inputOtp !== otpSession.code) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Kode OTP 6 digit tidak sesuai.');
    }

    if (passBaru.length < 6) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Password baru minimal 6 karakter.');
    }

    if (passBaru !== confirmBaru) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Konfirmasi password baru tidak cocok.');
    }

    const daftarAkun = getDaftarAkunAktif();
    const idx = daftarAkun.findIndex(u => String(u.id) === String(otpSession.userId) || u.username === otpSession.username);
    if (idx === -1) {
        return tampilkanAuthAlert('reset-otp-alert', 'reset-otp-alert-text', 'Akun tidak ditemukan.');
    }

    daftarAkun[idx].password = passBaru;
    localStorage.setItem('pos_users', JSON.stringify(daftarAkun));
    if (typeof dataAkun !== 'undefined') dataAkun = daftarAkun;
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_users', daftarAkun[idx]);
    }

    const uname = daftarAkun[idx].username;
    otpSession = null;
    tutupModalResetPassword();

    const userEl = document.getElementById('username');
    const passEl = document.getElementById('password');
    if (userEl) userEl.value = uname;
    if (passEl) passEl.value = '';

    tampilkanAuthAlert('login-error', 'login-error-text', `Password untuk "${uname}" berhasil diubah! Silakan login dengan password baru.`, 'success');
    if (typeof showToast === 'function') {
        showToast('Password berhasil diperbarui melalui verifikasi OTP!', 'success', 4500);
    }
}

// Pulihkan akun Admin Utama TANPA menghapus data kasir/user/stok/riwayat lain
function eksekusiResetPassword() {
    const pinDarurat = document.getElementById('input-master-key')?.value || '';
    const passAdminBaru = document.getElementById('input-admin-new-pass')?.value || '';

    if (pinDarurat !== 'BENGKELTRISNO123') {
        if (typeof showToast === 'function') {
            showToast('PIN Darurat (Master Key) salah!', 'error');
        }
        return;
    }

    if (passAdminBaru && passAdminBaru.length < 3) {
        if (typeof showToast === 'function') {
            showToast('Password admin baru minimal 3 karakter.', 'warning');
        }
        return;
    }

    const passwordFinal = passAdminBaru || '123';
    const daftarAkun = [...getDaftarAkunAktif()];
    const existingIdx = daftarAkun.findIndex(u => Number(u.id) === 1 || String(u.username || '').toLowerCase() === 'admin');

    let adminPulih;
    if (existingIdx !== -1) {
        // Pulihkan hak akses Akun Utama sebagai Development (Pengembang)
        daftarAkun[existingIdx] = {
            ...daftarAkun[existingIdx],
            id: daftarAkun[existingIdx].id || 1,
            name: daftarAkun[existingIdx].name || 'Developer Utama',
            username: 'admin',
            password: passwordFinal,
            role: 'developer',
            status: 'approved',
            protected: true
        };
        adminPulih = daftarAkun[existingIdx];
    } else {
        // Jika sempat terhapus total, buat ulang akun Development Utama tanpa menyentuh akun lain
        adminPulih = {
            id: 1,
            name: 'Developer Utama',
            username: 'admin',
            email: '',
            password: passwordFinal,
            role: 'developer',
            status: 'approved',
            protected: true
        };
        daftarAkun.unshift(adminPulih);
    }

    localStorage.setItem('pos_users', JSON.stringify(daftarAkun));
    if (typeof dataAkun !== 'undefined') dataAkun = daftarAkun;
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_users', adminPulih);
    }

    const userEl = document.getElementById('username');
    const passEl = document.getElementById('password');
    if (userEl) userEl.value = 'admin';
    if (passEl) passEl.value = '';

    tutupModalResetPassword();
    tampilkanAuthAlert('login-error', 'login-error-text', `Admin Utama berhasil dipulihkan! Login: admin / ${passAdminBaru ? '(password baru Anda)' : '123'}`, 'success');
    if (typeof showToast === 'function') {
        showToast('Akun Admin Utama dipulihkan tanpa menghapus data user lain!', 'success', 5000);
    }
}

// ==========================================
// 8. AUTO-LOGOUT JIKA TIDAK AKTIF
// ==========================================
function resetWaktuAktivitas() {
    if (!currentUser) return;
    localStorage.setItem('pos_waktu_aktif', Date.now());
    clearTimeout(timerAktivitas);
    timerAktivitas = setTimeout(() => {
        if (typeof showToast === 'function') {
            showToast('Sesi berakhir (30 menit tanpa aktivitas). Silakan login kembali.', 'warning', 5000);
        }
        logout();
    }, WAKTU_KEDALUWARSA);
}

function jalankanSistemAktivitas() {
    if (!aktivitasListenerTerpasang) {
        ['mousemove', 'click', 'keydown', 'scroll'].forEach(evt => {
            window.addEventListener(evt, resetWaktuAktivitas, { passive: true });
        });
        aktivitasListenerTerpasang = true;
    }
    resetWaktuAktivitas();
}

// ==========================================
// 9. INISIALISASI SAAT HALAMAN DIMUAT
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const savedUser = localStorage.getItem('pos_user');
    const waktuAktifTerakhir = Number(localStorage.getItem('pos_waktu_aktif') || 0);
    const waktuSekarang = Date.now();
    const hash = window.location.hash;

    if (savedUser) {
        if (waktuAktifTerakhir && (waktuSekarang - waktuAktifTerakhir > WAKTU_KEDALUWARSA)) {
            logout();
            return;
        }
        currentUser = JSON.parse(savedUser);
        // Migrasi otomatis sesi tersimpan milik akun utama agar langsung mendapat role developer
        if (currentUser && isAkunUtamaDev(currentUser) && currentUser.role === 'admin') {
            currentUser.role = 'developer';
            currentUser.status = 'approved';
            localStorage.setItem('pos_user', JSON.stringify(currentUser));
        }
        if (hash === '#beranda') {
            showScreen('landing');
        } else {
            masukDashboard();
        }
        jalankanSistemAktivitas();
        return;
    }

    // Jika belum login, arahkan sesuai hash atau default ke Landing Page
    if (hash === '#masuk') {
        showScreen('auth');
        switchAuthTab('login');
    } else if (hash === '#daftar') {
        showScreen('auth');
        switchAuthTab('register');
    } else {
        showScreen('landing');
    }
});

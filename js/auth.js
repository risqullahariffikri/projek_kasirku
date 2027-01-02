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
    return akun.protected === true;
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
// 4. LOGIN TAMU
// ==========================================
function loginTamu() {
    if (firebase.auth().currentUser) firebase.auth().signOut();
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

function akhiriSesiLokal() {
    currentUser = null;
    bersihkanDataPrivat();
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

// ==========================================
// 7. LUPA PASSWORD
// ==========================================
function bukaModalResetPassword() {
    const input = document.getElementById('reset-email-input');
    if (input) input.value = '';
    document.getElementById('reset-email-alert')?.classList.remove('show');
    document.getElementById('modal-reset-password')?.classList.add('show');
}

function tutupModalResetPassword() {
    document.getElementById('modal-reset-password')?.classList.remove('show');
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

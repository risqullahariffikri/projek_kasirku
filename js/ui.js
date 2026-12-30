// js/ui.js — Screen Navigation, Toast System, Modals & Dashboard UI Helpers

const TAB_SUBTITLES = {
    dashboard: 'Analitik omzet barang, jasa servis, dan performa tim',
    penjualan: 'Pilih produk dan proses transaksi pelanggan',
    stok: 'Kelola inventaris barang, harga, dan import Excel',
    riwayat: 'Pantau omzet, filter periode, dan cetak ulang struk',
    pelanggan: 'Data pelanggan bengkel beserta nomor plat kendaraan',
    mekanik: 'Kelola daftar mekanik dan pantau performa mekanik & kasir',
    pengaturan: 'Konfigurasi profil akun, informasi bengkel, dan pengguna'
};

// ==========================================
// 1. TOAST NOTIFICATION SYSTEM
// ==========================================
function showToast(message, type = 'info', duration = 3400) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
        success: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>',
        warning: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>',
        info: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        ${icons[type] || icons.info}
        <div class="toast-body"></div>
        <button type="button" class="toast-close" aria-label="Tutup">×</button>
    `;
    toast.querySelector('.toast-body').textContent = message;

    const removeToast = () => {
        if (!toast.parentNode) return;
        toast.classList.add('toast-hide');
        setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('.toast-close').addEventListener('click', removeToast);
    container.appendChild(toast);

    if (duration > 0) {
        setTimeout(removeToast, duration);
    }
}

// ==========================================
// 2. SCREEN NAVIGATION (LANDING / AUTH / DASHBOARD)
// ==========================================
function showScreen(screenName) {
    const landingEl = document.getElementById('landing-screen');
    const authEl = document.getElementById('auth-screen');
    const dashEl = document.getElementById('dashboard-screen');

    [landingEl, authEl, dashEl].forEach(el => {
        if (el) el.classList.remove('active');
    });

    if (screenName === 'dashboard') {
        if (dashEl) dashEl.classList.add('active');
        document.body.classList.add('dashboard-mode');
        updateHeaderDate();
    } else if (screenName === 'auth') {
        if (authEl) authEl.classList.add('active');
        document.body.classList.remove('dashboard-mode');
        window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
        if (landingEl) landingEl.classList.add('active');
        document.body.classList.remove('dashboard-mode');
        window.scrollTo({ top: 0, behavior: 'auto' });
    }
}

function bukaAuth(tab = 'login') {
    showScreen('auth');
    if (typeof switchAuthTab === 'function') {
        switchAuthTab(tab);
    }
    window.location.hash = tab === 'register' ? '#daftar' : '#masuk';
}

function kembaliKeLanding() {
    showScreen('landing');
    window.location.hash = '#beranda';
}

function lihatLandingDariDashboard() {
    showScreen('landing');
    window.location.hash = '#beranda';
    showToast('Sesi Anda tetap aktif. Klik "Masuk ke Dashboard" untuk kembali.', 'info');
}

function scrollToSection(id) {
    const target = document.getElementById(id);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function toggleLandingMenu(forceState) {
    const nav = document.getElementById('lp-mobile-nav');
    if (!nav) return;
    if (typeof forceState === 'boolean') {
        nav.classList.toggle('open', forceState);
    } else {
        nav.classList.toggle('open');
    }
}

// Sticky navbar shadow on scroll
window.addEventListener('scroll', () => {
    const navbar = document.getElementById('lp-navbar');
    if (navbar) {
        navbar.classList.toggle('scrolled', window.scrollY > 12);
    }
});

// ==========================================
// 3. HELPERS (INITIALS, DATE, SYNC STATUS, SHOP INFO)
// ==========================================
function getInitials(name = '') {
    const clean = String(name).trim();
    if (!clean) return 'KP';
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
}

function updateHeaderDate() {
    const dateEl = document.getElementById('header-date');
    if (!dateEl) return;
    try {
        dateEl.textContent = new Intl.DateTimeFormat('id-ID', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        }).format(new Date());
    } catch (e) {
        dateEl.textContent = new Date().toLocaleDateString('id-ID');
    }
}

function setSyncStatus(isOnline, label) {
    const dot = document.getElementById('sync-status-dot');
    const text = document.getElementById('sync-status-text');
    if (dot) {
        dot.classList.toggle('online', !!isOnline);
        dot.classList.toggle('offline', !isOnline);
    }
    if (text && label) {
        text.textContent = label;
    }
}

function updatePendingBadgeUI() {
    const canManageUsers = (typeof punyaIzin === 'function')
        ? punyaIzin('kelolaPengguna')
        : (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer');
    const list = (typeof dataAkun !== 'undefined' && Array.isArray(dataAkun))
        ? dataAkun
        : (JSON.parse(localStorage.getItem('pos_users') || '[]'));

    const pendingCount = list.filter(u => u.status === 'pending' || u.role === 'user').length;
    const show = canManageUsers && pendingCount > 0;

    const alertBar = document.getElementById('admin-acc-alert');
    const alertText = document.getElementById('admin-acc-count-text');
    const dropBadge = document.getElementById('dropdown-pending-badge');
    const tabBadge = document.getElementById('tab-pending-badge');

    if (alertBar) alertBar.classList.toggle('show', show);
    if (alertText) alertText.textContent = `${pendingCount} akun User`;

    if (dropBadge) {
        dropBadge.textContent = pendingCount;
        dropBadge.classList.toggle('hidden', !show);
    }
    if (tabBadge) {
        tabBadge.textContent = pendingCount;
        tabBadge.classList.toggle('hidden', !show);
    }
}

function bukaPersetujuanPengguna() {
    switchTab('pengaturan', 'Pengaturan Profil');
    if (typeof switchSetTab === 'function') switchSetTab('pengguna');
    if (typeof setFilterPengguna === 'function') setFilterPengguna('pending');
}

function applyThemeMode(theme = 'light') {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    localStorage.setItem('pos_theme', isDark ? 'dark' : 'light');

    const labelEl = document.getElementById('theme-toggle-label');
    const pillEl = document.getElementById('theme-toggle-pill');
    const iconEl = document.getElementById('theme-toggle-icon');

    if (labelEl) labelEl.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    if (pillEl) pillEl.textContent = isDark ? 'Gelap' : 'Terang';
    if (iconEl) {
        iconEl.innerHTML = isDark
            ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
            : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }

    if (typeof renderDashboard === 'function') renderDashboard();
}

function toggleThemeMode() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyThemeMode(next);
    if (typeof showToast === 'function') {
        showToast(next === 'dark' ? 'Mode Gelap diaktifkan.' : 'Mode Terang diaktifkan.', 'info', 2000);
    }
}

function sinkronInfoBengkelKeUI() {
    const toko = (typeof dataToko !== 'undefined' && dataToko)
        ? dataToko
        : (JSON.parse(localStorage.getItem('pos_toko')) || {
            nama: 'BENGKEL MOTOR TRISNO',
            telp: '0858-8265-7403',
            alamat: 'Jl. H. Salim kelapa dua, Depok',
            pesan: 'Terima Kasih Atas Kunjungan Anda!'
        });

    const elNama = document.getElementById('lp-footer-nama');
    const elAlamat = document.getElementById('lp-footer-alamat');
    const elTelp = document.getElementById('lp-footer-telp');
    const elAuthShop = document.getElementById('auth-shop-name');
    if (elNama) elNama.textContent = toko.nama || 'BENGKEL MOTOR TRISNO';
    if (elAlamat) elAlamat.textContent = toko.alamat || '';
    if (elTelp) elTelp.textContent = toko.telp ? `Telp: ${toko.telp}` : '';
    if (elAuthShop) elAuthShop.textContent = toko.nama || 'Kasirku POS';

    const elIg = document.getElementById('lp-link-ig');
    const elFb = document.getElementById('lp-link-fb');
    const elMaps = document.getElementById('lp-link-maps');
    const defaultMaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(toko.alamat || 'Jl. H. Salim Kelapa Dua Depok')}`;

    if (elIg) elIg.href = toko.ig || 'https://instagram.com/';
    if (elFb) elFb.href = toko.fb || 'https://facebook.com/';
    if (elMaps) elMaps.href = toko.maps || defaultMaps;
}

// ==========================================
// 4. DASHBOARD TAB SWITCHING
// ==========================================
function switchTab(tabId, title) {
    const targetTab = document.getElementById('tab-' + tabId);
    if (!targetTab) return;

    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    targetTab.classList.add('active');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    const activeBtn = document.getElementById('nav-' + tabId);
    if (activeBtn) activeBtn.classList.add('active');

    if (title) {
        const titleEl = document.getElementById('header-title');
        if (titleEl) titleEl.innerText = title;
    }

    const subEl = document.getElementById('header-subtitle');
    if (subEl) {
        subEl.innerText = TAB_SUBTITLES[tabId] || '';
    }

    if (tabId === 'pengaturan' && typeof currentUser !== 'undefined' && currentUser) {
        const inputNama = document.getElementById('ganti-nama');
        const inputEmail = document.getElementById('ganti-email');
        const inputUsername = document.getElementById('ganti-username');
        if (inputNama) inputNama.value = currentUser.name;
        if (inputEmail) inputEmail.value = currentUser.email || '';
        if (inputUsername) inputUsername.value = currentUser.username || currentUser.role;
    }

    if (tabId !== 'penjualan' && typeof toggleKeranjangDrawer === 'function') {
        toggleKeranjangDrawer(false);
    }

    if (tabId === 'dashboard' && typeof renderDashboard === 'function') renderDashboard();
    if (tabId === 'riwayat' && typeof renderRiwayat === 'function') renderRiwayat();
    if (tabId === 'stok' && typeof renderStok === 'function') renderStok(document.getElementById('search-stok')?.value || '');
    if (tabId === 'pelanggan' && typeof renderPelanggan === 'function') renderPelanggan(document.getElementById('search-pelanggan')?.value || '');
    if (tabId === 'mekanik' && typeof renderMekanik === 'function') renderMekanik(document.getElementById('search-mekanik')?.value || '');

    localStorage.setItem('pos_active_tab', tabId);
    if (title) {
        localStorage.setItem('pos_active_title', title);
    }
}

// Header User Dropdown
function toggleHeaderMenu() {
    const dropdown = document.getElementById('header-dropdown');
    if (!dropdown) return;
    dropdown.style.display = (dropdown.style.display === 'none' || dropdown.style.display === '') ? 'block' : 'none';
}

document.addEventListener('click', function(e) {
    const container = document.getElementById('menu-pengaturan-container');
    const dropdown = document.getElementById('header-dropdown');
    if (container && dropdown && !container.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

// ==========================================
// 5. MODAL KONFIRMASI KUSTOM & GLOBAL UX
// ==========================================
let fungsiHapusGlobal = null;

function tampilkanKonfirmasi(pesan, fungsiEksekusi) {
    document.getElementById('teks-konfirmasi').innerText = pesan;
    fungsiHapusGlobal = fungsiEksekusi;
    document.getElementById('modal-konfirmasi').classList.add('show');
}

function tutupKonfirmasi() {
    document.getElementById('modal-konfirmasi').classList.remove('show');
    fungsiHapusGlobal = null;
}

document.getElementById('btn-eksekusi-hapus')?.addEventListener('click', function() {
    if (typeof fungsiHapusGlobal === 'function') {
        fungsiHapusGlobal();
    }
    tutupKonfirmasi();
});

// Close modal when clicking backdrop or pressing Escape
document.addEventListener('click', function(e) {
    if (e.target.classList && e.target.classList.contains('modal-overlay') && e.target.classList.contains('show')) {
        e.target.classList.remove('show');
    }
});

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.show').forEach(modal => modal.classList.remove('show'));
        const dropdown = document.getElementById('header-dropdown');
        if (dropdown) dropdown.style.display = 'none';
        if (typeof toggleKeranjangDrawer === 'function') toggleKeranjangDrawer(false);
    }
});

// ==========================================
// 6. SIDEBAR COLLAPSIBLE & KERANJANG HP
// ==========================================
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar) return;

    if (window.innerWidth <= 820) {
        const isOpen = sidebar.classList.toggle('mobile-open');
        if (backdrop) backdrop.classList.toggle('show', isOpen);
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

function tutupSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.remove('show');
}

function pilihMenu(tabId, title) {
    switchTab(tabId, title);
    tutupSidebar();
}

function isCartDrawerActive() {
    return window.innerWidth < 1100;
}

function toggleKeranjangDrawer(buka) {
    const panel = document.getElementById('keranjang-panel');
    const backdrop = document.getElementById('cart-backdrop');
    const fab = document.getElementById('cart-fab');
    if (!panel) return;

    if (!isCartDrawerActive()) {
        panel.classList.remove('drawer-open');
        if (backdrop) backdrop.classList.remove('show');
        if (fab) fab.classList.remove('fab-hidden');
        return;
    }

    const shouldOpen = typeof buka === 'boolean'
        ? buka
        : !panel.classList.contains('drawer-open');

    panel.classList.toggle('drawer-open', shouldOpen);
    if (backdrop) backdrop.classList.toggle('show', shouldOpen);
    if (fab) fab.classList.toggle('fab-hidden', shouldOpen);
}

function toggleKeranjangMobile(buka) {
    toggleKeranjangDrawer(buka);
}

function toggleExpandKeranjang() {
    const container = document.querySelector('#tab-penjualan .penjualan-container');
    const panel = document.getElementById('keranjang-panel');
    const icon = document.getElementById('expand-cart-icon');
    const btn = document.getElementById('btn-expand-cart');
    if (!panel) return;

    let expanded = false;
    if (isCartDrawerActive()) {
        expanded = panel.classList.toggle('drawer-expanded');
    } else if (container) {
        expanded = container.classList.toggle('cart-expanded');
    }

    if (icon) {
        icon.innerHTML = expanded
            ? '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>'
            : '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>';
    }
    if (btn) {
        btn.title = expanded ? 'Kembalikan ukuran normal' : 'Perbesar panel keranjang';
    }
}

window.addEventListener('resize', () => {
    if (window.innerWidth > 820) {
        tutupSidebar();
    }
    if (!isCartDrawerActive()) {
        toggleKeranjangDrawer(false);
    }
});

window.addEventListener('DOMContentLoaded', () => {
    const savedTheme = localStorage.getItem('pos_theme') || 'light';
    applyThemeMode(savedTheme);
    // Hapus state mode drawer lama agar desktop selalu menampilkan keranjang & tombol Bayar
    localStorage.removeItem('pos_cart_mode');
    const container = document.querySelector('#tab-penjualan .penjualan-container');
    if (container) container.classList.remove('cart-mode-drawer');
    updateHeaderDate();
    sinkronInfoBengkelKeUI();
});

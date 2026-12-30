// js/email-otp.js — Integrasi Pengiriman OTP Email Asli (EmailJS Browser SDK)

let dataEmailOtp = JSON.parse(localStorage.getItem('pos_emailjs') || 'null') || null;

function getEmailOtpConfig() {
    const fallback = (typeof window !== 'undefined' && window.EMAILJS_CONFIG) ? window.EMAILJS_CONFIG : {};
    const saved = dataEmailOtp || {};
    return {
        enabled: saved.enabled !== undefined ? !!saved.enabled : !!fallback.enabled,
        serviceId: String(saved.serviceId ?? fallback.serviceId ?? '').trim(),
        templateId: String(saved.templateId ?? fallback.templateId ?? '').trim(),
        publicKey: String(saved.publicKey ?? fallback.publicKey ?? '').trim()
    };
}

function isEmailOtpAktif(cfg = null) {
    const c = cfg || getEmailOtpConfig();
    return Boolean(c.enabled && c.serviceId && c.templateId && c.publicKey);
}

function simpanEmailOtpKeMemori(cfg) {
    dataEmailOtp = {
        enabled: !!cfg.enabled,
        serviceId: String(cfg.serviceId || '').trim(),
        templateId: String(cfg.templateId || '').trim(),
        publicKey: String(cfg.publicKey || '').trim()
    };
    localStorage.setItem('pos_emailjs', JSON.stringify(dataEmailOtp));
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('emailjs').set(dataEmailOtp)
            .catch(err => console.error('Gagal simpan konfigurasi EmailJS:', err));
    }
}

async function kirimEmailOtpAsli({ toEmail, toName, otpCode, purpose }) {
    const cfg = getEmailOtpConfig();
    if (!isEmailOtpAktif(cfg)) {
        return { sent: false, mode: 'demo', reason: 'not_configured' };
    }

    if (typeof emailjs === 'undefined' || typeof emailjs.send !== 'function') {
        return {
            sent: false,
            mode: 'error',
            error: 'Library EmailJS gagal dimuat. Pastikan perangkat terhubung ke internet lalu muat ulang halaman.'
        };
    }

    try {
        emailjs.init({ publicKey: cfg.publicKey });
        const appName = (typeof dataToko !== 'undefined' && dataToko && dataToko.nama) ? dataToko.nama : 'Kasirku POS';
        await emailjs.send(cfg.serviceId, cfg.templateId, {
            to_email: toEmail,
            email: toEmail,
            to_name: toName || 'Pengguna Kasirku',
            otp_code: String(otpCode),
            passcode: String(otpCode),
            purpose: purpose || 'Verifikasi Kode OTP',
            app_name: appName,
            expires_minutes: '5'
        });
        return { sent: true, mode: 'emailjs' };
    } catch (err) {
        const detail = (err && (err.text || err.message)) ? String(err.text || err.message) : 'Gagal menghubungi server EmailJS.';
        console.error('EmailJS OTP error:', err);
        return { sent: false, mode: 'error', error: detail };
    }
}

// ==========================================
// UI PENGATURAN EMAILJS (ADMIN)
// ==========================================
function loadPengaturanEmailOtp() {
    const cfg = getEmailOtpConfig();
    const chk = document.getElementById('otp-email-aktif');
    const elService = document.getElementById('otp-service-id');
    const elTemplate = document.getElementById('otp-template-id');
    const elPublic = document.getElementById('otp-public-key');
    const badge = document.getElementById('otp-status-badge');

    if (chk) chk.checked = !!cfg.enabled;
    if (elService) elService.value = cfg.serviceId;
    if (elTemplate) elTemplate.value = cfg.templateId;
    if (elPublic) elPublic.value = cfg.publicKey;

    if (badge) {
        if (isEmailOtpAktif(cfg)) {
            badge.className = 'badge-pill emerald';
            badge.textContent = 'Email OTP Aktif';
        } else {
            badge.className = 'badge-pill amber';
            badge.textContent = 'Mode Simulasi Lokal';
        }
    }
}

function simpanPengaturanEmailOtp() {
    const allowed = (typeof punyaIzin === 'function')
        ? punyaIzin('kelolaEmailOtp')
        : (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer');
    if (!allowed) {
        return showToast?.('Anda tidak memiliki izin untuk mengatur Email OTP.', 'warning');
    }
    const enabled = !!document.getElementById('otp-email-aktif')?.checked;
    const serviceId = (document.getElementById('otp-service-id')?.value || '').trim();
    const templateId = (document.getElementById('otp-template-id')?.value || '').trim();
    const publicKey = (document.getElementById('otp-public-key')?.value || '').trim();

    if (enabled && (!serviceId || !templateId || !publicKey)) {
        return showToast?.('Lengkapi Service ID, Template ID, dan Public Key EmailJS terlebih dahulu.', 'warning', 4500);
    }

    simpanEmailOtpKeMemori({ enabled, serviceId, templateId, publicKey });
    loadPengaturanEmailOtp();
    showToast?.(
        enabled
            ? 'Konfigurasi Email OTP disimpan! Gunakan tombol "Test Kirim OTP" untuk memastikan email masuk.'
            : 'Email OTP dinonaktifkan (kembali ke mode simulasi lokal).',
        enabled ? 'success' : 'info',
        4500
    );
}

async function testKirimEmailOtp() {
    const allowed = (typeof punyaIzin === 'function')
        ? punyaIzin('kelolaEmailOtp')
        : (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer');
    if (!allowed) {
        return showToast?.('Anda tidak memiliki izin untuk menguji Email OTP.', 'warning');
    }
    const enabled = !!document.getElementById('otp-email-aktif')?.checked;
    const serviceId = (document.getElementById('otp-service-id')?.value || '').trim();
    const templateId = (document.getElementById('otp-template-id')?.value || '').trim();
    const publicKey = (document.getElementById('otp-public-key')?.value || '').trim();

    if (!serviceId || !templateId || !publicKey) {
        return showToast?.('Isi Service ID, Template ID, dan Public Key dulu sebelum mengetes.', 'warning');
    }

    const emailAdmin = (typeof currentUser !== 'undefined' && currentUser && currentUser.email)
        ? String(currentUser.email).trim()
        : '';
    if (!emailAdmin) {
        return showToast?.('Isi email Anda terlebih dahulu di Pengaturan → Profil Akun untuk menerima email test.', 'warning', 4500);
    }

    const btn = document.getElementById('btn-test-email-otp');
    const oldText = btn ? btn.textContent : '';
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Mengirim...';
    }

    // Simpan sementara agar fungsi kirim membaca nilai terbaru
    simpanEmailOtpKeMemori({ enabled: true, serviceId, templateId, publicKey });
    loadPengaturanEmailOtp();

    const kodeTest = String(Math.floor(100000 + Math.random() * 900000));
    const res = await kirimEmailOtpAsli({
        toEmail: emailAdmin,
        toName: currentUser?.name || 'Admin',
        otpCode: kodeTest,
        purpose: 'Test Koneksi Email OTP Kasirku'
    });

    if (btn) {
        btn.disabled = false;
        btn.textContent = oldText || 'Test Kirim OTP';
    }

    if (res.sent) {
        showToast?.(`Email OTP test (${kodeTest}) berhasil dikirim ke ${emailAdmin}! Cek Inbox/Spam.`, 'success', 6000);
    } else {
        showToast?.(`Gagal kirim email test: ${res.error || 'Periksa kembali ID EmailJS Anda.'}`, 'error', 6500);
    }
}

// Helper keamanan escape HTML untuk mencegah kutip/HTML merusak tampilan
function escapeHtmlSafe(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

window.addEventListener('load', () => {
    loadPengaturanEmailOtp();
});

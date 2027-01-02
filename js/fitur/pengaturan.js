// js/fitur/pengaturan.js

let idPenggunaDiedit = null;
let idJasaDiedit = null;
let idKategoriDiedit = null;
let filterPenggunaAktif = 'semua';

function cekIzinPengaturan(permKey) {
    if (typeof punyaIzin === 'function') return punyaIzin(permKey);
    return typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer';
}

function getLabelBadgeIzin(akun) {
    if (!akun || akun.role === 'developer') return '';
    const izin = (typeof normalisasiPermissions === 'function')
        ? normalisasiPermissions(akun.role, akun.izin)
        : (akun.izin || {});
    const chips = [];
    if (akun.role === 'admin') {
        if (izin.resetData) chips.push('Reset');
        if (izin.kelolaPengguna) chips.push('User');
        if (izin.backupData) chips.push('Backup');
        if (izin.kelolaEmailOtp) chips.push('OTP');
        if (izin.lihatHargaModal === false) chips.push('Tanpa Modal');
    } else if (akun.role === 'kasir') {
        if (izin.lihatHargaModal) chips.push('Modal');
    }
    if (chips.length === 0) return '';
    return `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px;">${chips.map(c => `<span class="badge-pill slate" style="font-size:10px; padding:1px 6px;">${c}</span>`).join('')}</div>`;
}

function updateTampilanIzinModal() {
    const role = document.getElementById('modal-user-role')?.value || 'kasir';
    const wrap = document.getElementById('group-user-permissions');
    const devNote = document.getElementById('perm-dev-note');
    const listWrap = document.getElementById('perm-checkbox-list');
    const adminOnlyRows = document.querySelectorAll('#perm-checkbox-list .perm-admin-only');
    if (!wrap) return;

    if (role === 'user' || role === 'pelanggan') {
        wrap.style.display = 'none';
        return;
    }

    wrap.style.display = 'block';
    if (role === 'developer') {
        if (devNote) devNote.style.display = 'block';
        if (listWrap) listWrap.style.display = 'none';
        return;
    }

    if (devNote) devNote.style.display = 'none';
    if (listWrap) listWrap.style.display = 'flex';
    adminOnlyRows.forEach(el => {
        el.style.display = role === 'admin' ? 'flex' : 'none';
    });
}

function switchSetTab(tabId) {
    // Lindungi sub-tab Manajemen Pengguna berdasarkan izin per-akun
    if (tabId === 'pengguna' && !cekIzinPengaturan('kelolaPengguna')) {
        showToast?.('Anda tidak memiliki izin mengelola akun & hak akses.', 'warning');
        tabId = 'profil';
    }

    document.querySelectorAll('.set-content-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.set-menu-item').forEach(el => {
        el.classList.toggle('active', el.dataset.setTab === tabId);
    });

    document.getElementById('set-' + tabId)?.classList.add('active');

    if (tabId === 'kategori') renderKategoriMaster();
    if (tabId === 'jasa') renderJasaMaster();
    if (tabId === 'poin') loadPengaturanPoin();
    if (tabId === 'payment' && typeof loadPengaturanPayment === 'function') loadPengaturanPayment();
    if (tabId === 'struk') {
        loadPengaturanPos();
    }
    if (tabId === 'pengguna') renderPengguna();
}

let dataToko = JSON.parse(localStorage.getItem('pos_toko')) || {
    nama: "BENGKEL MOTOR TRISNO",
    telp: "0858-8265-7403",
    alamat: "Jl. H. Salim kelapa dua, Depok",
    pesan: "Terima Kasih Atas Kunjungan Anda!",
    ig: "",
    fb: "",
    maps: ""
};

async function simpanPengaturanProfil() {
    const namaBaru = document.getElementById('ganti-nama').value.trim();
    const usernameBaru = document.getElementById('ganti-username').value.trim().toLowerCase();
    const passwordBaru = document.getElementById('ganti-password').value;
    const user = firebase.auth().currentUser;

    if (!user) return showToast?.('Sesi login tidak valid, silakan login ulang.', 'error');
    if (!namaBaru || !usernameBaru) return showToast?.('Nama Profil dan Username tidak boleh kosong!', 'warning');
    if (passwordBaru && passwordBaru.length < 6) return showToast?.('Password minimal 6 karakter.', 'warning');

    try {
        await db.collection('pos_users').doc(user.uid).update({ name: namaBaru, username: usernameBaru });
        if (passwordBaru) await user.updatePassword(passwordBaru);
        document.getElementById('ganti-password').value = '';
        showToast?.('Profil berhasil diperbarui!', 'success');
    } catch (err) {
        console.error('Gagal simpan profil:', err);
        showToast?.(pesanErrorAuth(err), 'error', 5000);
    }
}

function loadPengaturanBengkel() {
    const elNama = document.getElementById('atur-toko-nama');
    const elTelp = document.getElementById('atur-toko-telp');
    const elAlamat = document.getElementById('atur-toko-alamat');
    const elPesan = document.getElementById('atur-toko-pesan');
    const elIg = document.getElementById('atur-toko-ig');
    const elFb = document.getElementById('atur-toko-fb');
    const elMaps = document.getElementById('atur-toko-maps');
    if (elNama) elNama.value = dataToko.nama || '';
    if (elTelp) elTelp.value = dataToko.telp || '';
    if (elAlamat) elAlamat.value = dataToko.alamat || '';
    if (elPesan) elPesan.value = dataToko.pesan || '';
    if (elIg) elIg.value = dataToko.ig || '';
    if (elFb) elFb.value = dataToko.fb || '';
    if (elMaps) elMaps.value = dataToko.maps || '';
    if (typeof sinkronInfoBengkelKeUI === 'function') sinkronInfoBengkelKeUI();
}

function simpanPengaturanBengkel() {
    dataToko.nama = document.getElementById('atur-toko-nama').value.trim();
    dataToko.telp = document.getElementById('atur-toko-telp').value.trim();
    dataToko.alamat = document.getElementById('atur-toko-alamat').value.trim();
    dataToko.pesan = document.getElementById('atur-toko-pesan').value.trim();
    dataToko.ig = (document.getElementById('atur-toko-ig')?.value || '').trim();
    dataToko.fb = (document.getElementById('atur-toko-fb')?.value || '').trim();
    dataToko.maps = (document.getElementById('atur-toko-maps')?.value || '').trim();
    localStorage.setItem('pos_toko', JSON.stringify(dataToko));

    // Fix: sync toko settings properly to Firestore
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('toko').set(dataToko)
            .catch(err => console.error('Gagal simpan pengaturan toko:', err));
    }
    if (typeof sinkronInfoBengkelKeUI === 'function') sinkronInfoBengkelKeUI();
    if (typeof showToast === 'function') showToast('Informasi bengkel berhasil disimpan!', 'success');
}

let dataAkun = [];

function isAkunPending(akun) {
    return akun.status === 'pending' || akun.role === 'user';
}

// Proteksi Admin Utama agar tidak terhapus / diturunkan aksesnya secara tidak sengaja
function isAdminUtama(akun) {
    if (!akun) return false;
    return akun.protected === true;
}

function setFilterPengguna(filter = 'semua') {
    filterPenggunaAktif = filter;
    document.querySelectorAll('#user-filter-pills .user-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    renderPengguna();
}

function simpanAkunKeMemori() {
    if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();
}

// Aksi 1-klik Admin untuk menyetujui (ACC) pendaftar User baru
function accPengguna(id, roleBaru) {
    if (!cekIzinPengaturan('kelolaPengguna')) {
        return showToast?.('Anda tidak memiliki izin menyetujui (ACC) akun.', 'warning');
    }
    if (roleBaru === 'developer' && typeof currentUser !== 'undefined' && currentUser && currentUser.role !== 'developer') {
        return showToast?.('Hanya Development yang dapat memberikan akses Development.', 'warning');
    }
    const index = dataAkun.findIndex(u => String(u.id) === String(id));
    if (index === -1) return;

    dataAkun[index].role = roleBaru;
    dataAkun[index].status = 'approved';
    dataAkun[index].approvedAt = new Date().toISOString();

    simpanAkunKeMemori();
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_users', dataAkun[index]);
    }
    renderPengguna();
    if (typeof showToast === 'function') {
        showToast(`Akun "${dataAkun[index].name}" di-ACC sebagai ${roleBaru.toUpperCase()}!`, 'success', 4000);
    }
}

function renderPengguna(keyword = '') {
    const tbody = document.getElementById('list-pengguna');
    if (typeof updatePendingBadgeUI === 'function') updatePendingBadgeUI();

    const totalSemua = dataAkun.length;
    const totalPending = dataAkun.filter(isAkunPending).length;
    const totalAktif = totalSemua - totalPending;

    const elSemua = document.getElementById('count-user-semua');
    const elPending = document.getElementById('count-user-pending');
    const elAktif = document.getElementById('count-user-aktif');
    if (elSemua) elSemua.textContent = totalSemua;
    if (elPending) elPending.textContent = totalPending;
    if (elAktif) elAktif.textContent = totalAktif;

    if (!tbody) return;
    tbody.innerHTML = '';

    const inputSearch = document.getElementById('search-pengguna');
    const kataKunci = (keyword || (inputSearch ? inputSearch.value : '')).toLowerCase();

    // Urutkan akun pending di paling atas agar Admin mudah melihat pendaftar baru
    const hasilCari = [...dataAkun]
        .sort((a, b) => Number(isAkunPending(b)) - Number(isAkunPending(a)))
        .filter(akun => {
            if (filterPenggunaAktif === 'pending' && !isAkunPending(akun)) return false;
            if (filterPenggunaAktif === 'aktif' && isAkunPending(akun)) return false;
            return (akun.name || '').toLowerCase().includes(kataKunci) ||
                   (akun.username || '').toLowerCase().includes(kataKunci);
        });

    if (hasilCari.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 26px; color: var(--slate-500);">Tidak ada akun pada filter ini.</td></tr>`;
    } else {
        hasilCari.forEach(akun => {
            const pending = isAkunPending(akun);
            const protectedAdmin = isAdminUtama(akun);
            const roleClass = akun.role === 'developer' ? 'dev' : (akun.role === 'admin' ? 'blue' : (akun.role === 'kasir' ? 'emerald' : (pending ? 'amber' : 'slate')));
            const roleLabel = pending ? 'USER · MENUNGGU ACC' : (akun.role === 'developer' ? 'DEVELOPMENT' : (akun.role || 'kasir').toUpperCase());
            const emailLine = akun.email ? `<div style="font-size: 11.5px; color: var(--slate-500); margin-top: 2px;">${akun.email}</div>` : '';
            const telpLine = akun.telp ? `<div style="font-size: 11.5px; color: var(--slate-400); margin-top: 1px;">WA: ${akun.telp}</div>` : '';
            const protectedBadge = protectedAdmin ? `<span class="badge-pill dev" style="margin-left: 6px; font-size: 10px; padding: 2px 7px;">UTAMA</span>` : '';
            const izinChips = pending ? '' : getLabelBadgeIzin(akun);

            const accButtons = pending ? `
                <button type="button" class="action-btn approve" onclick="accPengguna('${akun.id}', 'kasir')" title="Setujui sebagai Kasir">ACC Kasir</button>
                <button type="button" class="action-btn edit" onclick="accPengguna('${akun.id}', 'admin')" title="Setujui sebagai Admin">ACC Admin</button>
            ` : `
                <button type="button" class="action-btn edit" onclick="bukaFormEditPengguna('${akun.id}')">Edit</button>
            `;

            const deleteBtn = protectedAdmin
                ? `<span style="font-size: 11.5px; font-weight: 600; color: var(--slate-400); padding: 0 6px;" title="Admin Utama dilindungi agar tidak terhapus">Dilindungi</span>`
                : (pending
                    ? `<button type="button" class="action-btn delete" onclick="hapusPengguna('${akun.id}')">Tolak</button>`
                    : `<button type="button" class="action-btn delete" onclick="hapusPengguna('${akun.id}')">Hapus</button>`);

            tbody.innerHTML += `
                <tr>
                    <td>
                        <strong style="color: var(--slate-900);">${akun.name}</strong>${protectedBadge}
                        ${emailLine}
                        ${telpLine}
                    </td>
                    <td class="mono" style="font-size: 12.5px; color: var(--slate-600);">${akun.username}</td>
                    <td>
                        <span class="badge-pill ${roleClass}">${roleLabel}</span>
                        ${izinChips}
                    </td>
                    <td>
                        <div class="action-links" style="flex-wrap: wrap;">
                            ${accButtons}
                            ${deleteBtn}
                        </div>
                    </td>
                </tr>
            `;
        });
    }
}

function bukaFormPengguna() {
    idPenggunaDiedit = null;
    kunciEmailPassword(false);
    document.getElementById('modal-user-nama').value = '';
    document.getElementById('modal-user-username').value = '';
    const emailEl = document.getElementById('modal-user-email');
    if (emailEl) emailEl.value = '';
    document.getElementById('modal-user-password').value = '';
    document.getElementById('modal-user-role').value = 'kasir';
    const statusEl = document.getElementById('modal-user-status');
    if (statusEl) statusEl.value = 'approved';

    // Set checkbox izin default (Admin: lihatHargaModal aktif, lainnya nonaktif)
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
    setChk('perm-resetData', false);
    setChk('perm-kelolaPengguna', false);
    setChk('perm-backupData', false);
    setChk('perm-kelolaEmailOtp', false);
    setChk('perm-lihatHargaModal', false);
    updateTampilanIzinModal();

    const modalTitle = document.querySelector('#modal-pengguna h3');
    if (modalTitle) modalTitle.innerText = "Tambah Pengguna Baru";

    const inputPass = document.getElementById('modal-user-password');
    if (inputPass) inputPass.type = 'password';

    document.getElementById('modal-pengguna').classList.add('show');
}

function bukaFormEditPengguna(id) {
    const akun = dataAkun.find(u => String(u.id) === String(id));
    if (!akun) return;

    idPenggunaDiedit = akun.id;
    kunciEmailPassword(true);
    document.getElementById('modal-user-nama').value = akun.name;
    document.getElementById('modal-user-username').value = akun.username;
    const emailEl = document.getElementById('modal-user-email');
    if (emailEl) emailEl.value = akun.email || '';
    document.getElementById('modal-user-password').value = '';
    document.getElementById('modal-user-role').value = akun.role || 'kasir';
    const statusEl = document.getElementById('modal-user-status');
    if (statusEl) statusEl.value = isAkunPending(akun) ? 'pending' : 'approved';

    // Muat izin khusus per-akun
    const izinAktif = (typeof normalisasiPermissions === 'function')
        ? normalisasiPermissions(akun.role || 'kasir', akun.izin)
        : (akun.izin || {});
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
    setChk('perm-resetData', izinAktif.resetData);
    setChk('perm-kelolaPengguna', izinAktif.kelolaPengguna);
    setChk('perm-backupData', izinAktif.backupData);
    setChk('perm-kelolaEmailOtp', izinAktif.kelolaEmailOtp);
    setChk('perm-lihatHargaModal', izinAktif.lihatHargaModal);
    updateTampilanIzinModal();

    const modalTitle = document.querySelector('#modal-pengguna h3');
    if (modalTitle) modalTitle.innerText = "Edit Akses Pengguna";

    const inputPass = document.getElementById('modal-user-password');
    if (inputPass) inputPass.type = 'password';

    document.getElementById('modal-pengguna').classList.add('show');
}

function tutupFormPengguna() {
    document.getElementById('modal-pengguna').classList.remove('show');
    idPenggunaDiedit = null;
}

async function tambahPenggunaBaru() {
    if (!cekIzinPengaturan('kelolaPengguna')) {
        return showToast?.('Anda tidak memiliki izin mengelola akun pengguna.', 'warning');
    }
    const nameEl = document.getElementById('modal-user-nama');
    const userEl = document.getElementById('modal-user-username');
    const emailEl = document.getElementById('modal-user-email');
    const passEl = document.getElementById('modal-user-password');
    const roleEl = document.getElementById('modal-user-role');
    const statusEl = document.getElementById('modal-user-status');

    if (!nameEl || !userEl || !passEl || !roleEl) return;

    const name = nameEl.value.trim();
    const username = userEl.value.trim();
    const email = (emailEl?.value || '').trim().toLowerCase();
    const password = passEl.value;
    let role = roleEl.value;
    let status = role === 'user' ? 'pending' : (statusEl ? statusEl.value : 'approved');

    // Non-developer tidak boleh membuat/mengangkat akun menjadi Development
    const isCallerDev = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'developer';
    if (role === 'developer' && !isCallerDev) {
        return showToast?.('Hanya Development yang dapat memberikan role Development.', 'warning');
    }

    const izinForm = role === 'developer'
        ? { resetData: true, kelolaPengguna: true, backupData: true, kelolaEmailOtp: true, lihatHargaModal: true }
        : (role === 'admin'
            ? {
                resetData: !!document.getElementById('perm-resetData')?.checked,
                kelolaPengguna: !!document.getElementById('perm-kelolaPengguna')?.checked,
                backupData: !!document.getElementById('perm-backupData')?.checked,
                kelolaEmailOtp: !!document.getElementById('perm-kelolaEmailOtp')?.checked,
                lihatHargaModal: !!document.getElementById('perm-lihatHargaModal')?.checked
            }
            : (role === 'kasir'
                ? {
                    resetData: false,
                    kelolaPengguna: false,
                    backupData: false,
                    kelolaEmailOtp: false,
                    lihatHargaModal: !!document.getElementById('perm-lihatHargaModal')?.checked
                }
                : { resetData: false, kelolaPengguna: false, backupData: false, kelolaEmailOtp: false, lihatHargaModal: false }));

    if (!name || !username || (idPenggunaDiedit === null && (!email || password.length < 6))) {
        return showToast?.('Isi nama, username, email, dan password (minimal 6 karakter).', 'warning');
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return showToast?.('Format email tidak valid!', 'warning');
    }

    let akunTarget = null;
    if (idPenggunaDiedit !== null) {
        const index = dataAkun.findIndex(u => String(u.id) === String(idPenggunaDiedit));
        if (index !== -1) {
            const akunLama = dataAkun[index];
            const usernameLama = akunLama.username;

            if (isAdminUtama(akunLama) && !isCallerDev) {
                return showToast?.('Akun Development Utama hanya dapat diubah oleh Development.', 'warning');
            }
            // Jaga agar Akun Utama (Development) tidak bisa diturunkan perannya atau di-pending-kan secara tidak sengaja
            if (isAdminUtama(akunLama)) {
                role = 'developer';
                status = 'approved';
            }

            if (username !== usernameLama && dataAkun.some(u => u.username === username)) {
                return showToast?.('Username sudah dipakai akun lain!', 'warning');
            }

            if (email && dataAkun.some((u, i) => i !== index && u.email && String(u.email).toLowerCase() === email)) {
                return showToast?.('Email sudah dipakai akun lain!', 'warning');
            }

            const izinFinal = isAdminUtama(akunLama)
                ? { resetData: true, kelolaPengguna: true, backupData: true, kelolaEmailOtp: true, lihatHargaModal: true }
                : (isCallerDev ? izinForm : akunLama.izin);

            dataAkun[index] = { ...akunLama, name, username, role, status };
            if (izinFinal) dataAkun[index].izin = izinFinal;
            akunTarget = dataAkun[index];

            if (typeof showToast === 'function') showToast('Data & hak akses pengguna berhasil diperbarui!', 'success');
        }
    } else {
        if (dataAkun.some(u => u.username === username)) {
            return showToast?.('Username sudah dipakai, pilih yang lain!', 'warning');
        }
        if (email && dataAkun.some(u => u.email && String(u.email).toLowerCase() === email)) {
            return showToast?.('Email sudah dipakai akun lain!', 'warning');
        }
        try {
            await buatAkunLogin({ name, username, email, password, role, status, izin: izinForm });
            showToast?.('Akun pengguna berhasil ditambahkan!', 'success');
            tutupFormPengguna();
        } catch (err) {
            console.error('Gagal membuat akun:', err);
            showToast?.(pesanErrorAuth(err), 'error', 5000);
        }
        return;
    }

    simpanAkunKeMemori();
    if (akunTarget) {
        simpanDokumenFirestore('pos_users', akunTarget);
    }
    tutupFormPengguna();
    renderPengguna();
}

// Buat akun lewat koneksi Firebase kedua supaya sesi admin tidak ikut berganti
async function buatAkunLogin({ name, username, email, password, role, status, izin }) {
    const app2 = firebase.apps.find(a => a.name === 'pembuat-akun')
        || firebase.initializeApp(firebaseConfig, 'pembuat-akun');
    const auth2 = app2.auth();
    await auth2.setPersistence(firebase.auth.Auth.Persistence.NONE);
    const cred = await auth2.createUserWithEmailAndPassword(email, password);
    const uid = cred.user.uid;
    const profil = { id: uid, uid, name, username, email, role: 'user', status: 'pending', protected: false, createdAt: new Date().toISOString() };
    await app2.firestore().collection('pos_users').doc(uid).set(profil);
    await auth2.signOut();

    const akses = { role, status };
    if (isDeveloperAktif()) akses.izin = izin;
    await db.collection('pos_users').doc(uid).update(akses);
}

document.getElementById('search-pengguna')?.addEventListener('input', function(e) {
    renderPengguna(e.target.value);
});

function togglePasswordVisibility() {
    const btn = document.getElementById('toggle-password-icon');
    if (typeof toggleInputPassword === 'function') {
        toggleInputPassword('modal-user-password', btn);
    } else {
        const inputPass = document.getElementById('modal-user-password');
        if (inputPass) inputPass.type = inputPass.type === 'password' ? 'text' : 'password';
    }
}

// Email & password akun yang sudah ada hanya bisa diganti oleh pemiliknya
function kunciEmailPassword(terkunci) {
    const email = document.getElementById('modal-user-email');
    const pass = document.getElementById('modal-user-password');
    if (email) email.readOnly = terkunci;
    if (pass) {
        pass.disabled = terkunci;
        pass.placeholder = terkunci ? 'Hanya bisa diganti pemiliknya' : 'Minimal 6 karakter';
    }
}

function hapusPengguna(id) {
    if (!cekIzinPengaturan('kelolaPengguna')) {
        return showToast?.('Anda tidak memiliki izin menghapus akun pengguna.', 'warning');
    }
    if (dataAkun.length <= 1) {
        return showToast?.('Sistem harus memiliki minimal 1 akun aktif!', 'warning');
    }

    const akunHapus = dataAkun.find(u => String(u.id) === String(id));
    if (!akunHapus) return;

    if (isAdminUtama(akunHapus)) {
        return showToast?.('Akun Development Utama dilindungi dan tidak dapat dihapus!', 'warning', 4500);
    }

    const jumlahDevAktif = dataAkun.filter(u => (u.role === 'developer' || isAdminUtama(u)) && !isAkunPending(u)).length;
    if (akunHapus.role === 'developer' && jumlahDevAktif <= 1) {
        return showToast?.('Minimal harus ada 1 akun Development aktif di sistem!', 'warning', 4500);
    }

    const sesiSaatIni = JSON.parse(localStorage.getItem('pos_user'));
    if (sesiSaatIni && akunHapus.username === sesiSaatIni.username) {
        return showToast?.('Tidak dapat menghapus akun yang sedang digunakan!', 'warning');
    }

    tampilkanKonfirmasi("Yakin ingin menghapus akses akun ini?", function() {
        dataAkun = dataAkun.filter(u => u.id !== id);
        simpanAkunKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_users', id);
        }
        renderPengguna();
        if (typeof showToast === 'function') showToast('Akun pengguna telah dihapus.', 'info');
    });
}

window.addEventListener('load', () => {
    loadPengaturanBengkel();
    loadPengaturanPoin();
    loadPengaturanPos();
    renderJasaMaster();
    refreshSemuaUISinkronKategori();
});

// ==========================================
// 3b. MASTER KATEGORI PRODUK (CRUD & SINKRONISASI)
// ==========================================
function getDefaultKategori() {
    return [
        { id: 1, nama: "Sparepart" },
        { id: 2, nama: "Oli & Cairan" },
        { id: 3, nama: "Minuman" },
        { id: 4, nama: "Aksesoris" },
        { id: 5, nama: "Lainnya" }
    ];
}

let dataKategori = JSON.parse(localStorage.getItem('pos_kategori')) || getDefaultKategori();

function simpanKategoriKeMemori() {
    localStorage.setItem('pos_kategori', JSON.stringify(dataKategori));
}

function getDaftarNamaKategori() {
    const list = (Array.isArray(dataKategori) && dataKategori.length > 0) ? dataKategori : getDefaultKategori();
    return list.map(k => k.nama).filter(Boolean);
}

function refreshSemuaUISinkronKategori() {
    renderKategoriMaster();
    if (typeof isiDropdownKategoriStok === 'function') isiDropdownKategoriStok();
    if (typeof renderFilterKategoriKatalog === 'function') renderFilterKategoriKatalog();
    if (typeof renderStok === 'function') renderStok(document.getElementById('search-stok')?.value || '');
}

function renderKategoriMaster(keyword = '') {
    const tbody = document.getElementById('list-kategori-master');
    if (!tbody) return;
    tbody.innerHTML = '';

    const inputSearch = document.getElementById('search-kategori-master');
    const kataKunci = (keyword || (inputSearch ? inputSearch.value : '')).toLowerCase();

    const hasilCari = dataKategori.filter(k =>
        (k.nama || '').toLowerCase().includes(kataKunci)
    );

    if (hasilCari.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; padding: 24px; color: var(--slate-500);">Kategori tidak ditemukan. Klik <strong>+ Tambah Kategori</strong> untuk membuat baru.</td></tr>`;
        return;
    }

    const stokList = (typeof dataStok !== 'undefined' && Array.isArray(dataStok)) ? dataStok : [];

    hasilCari.forEach(k => {
        const jmlProduk = stokList.filter(s => String(s.kategori || 'Sparepart').toLowerCase() === String(k.nama || '').toLowerCase()).length;
        tbody.innerHTML += `
            <tr>
                <td><strong style="color: var(--slate-900);">${k.nama}</strong></td>
                <td><span class="badge-pill slate">${jmlProduk} produk</span></td>
                <td>
                    <div class="action-links">
                        <button type="button" class="action-btn edit" onclick="editKategoriMaster(${k.id})">Edit</button>
                        <button type="button" class="action-btn delete" onclick="hapusKategoriMaster(${k.id})">Hapus</button>
                    </div>
                </td>
            </tr>
        `;
    });
}

document.getElementById('search-kategori-master')?.addEventListener('input', function(e) {
    renderKategoriMaster(e.target.value);
});

function bukaFormKategori() {
    idKategoriDiedit = null;
    document.getElementById('modal-kategori-title').innerText = 'Tambah Kategori Produk';
    document.getElementById('btn-simpan-kategori').innerText = 'Simpan Kategori';
    document.getElementById('btn-simpan-kategori').className = 'btn-primary';
    document.getElementById('modal-kategori-nama').value = '';
    document.getElementById('modal-kategori').classList.add('show');
    setTimeout(() => document.getElementById('modal-kategori-nama')?.focus(), 80);
}

function editKategoriMaster(id) {
    const k = dataKategori.find(x => String(x.id) === String(id));
    if (!k) return;
    idKategoriDiedit = k.id;
    document.getElementById('modal-kategori-title').innerText = 'Edit Kategori Produk';
    document.getElementById('btn-simpan-kategori').innerText = 'Update Kategori';
    document.getElementById('btn-simpan-kategori').className = 'btn-success';
    document.getElementById('modal-kategori-nama').value = k.nama;
    document.getElementById('modal-kategori').classList.add('show');
    setTimeout(() => document.getElementById('modal-kategori-nama')?.focus(), 80);
}

function tutupFormKategori() {
    document.getElementById('modal-kategori').classList.remove('show');
    idKategoriDiedit = null;
}

function simpanKategoriMaster() {
    const nama = (document.getElementById('modal-kategori-nama')?.value || '').trim();
    if (!nama) {
        return showToast?.('Nama kategori tidak boleh kosong!', 'warning');
    }

    const duplikat = dataKategori.some(k =>
        String(k.nama || '').toLowerCase() === nama.toLowerCase() &&
        String(k.id) !== String(idKategoriDiedit)
    );
    if (duplikat) {
        return showToast?.(`Kategori "${nama}" sudah ada!`, 'warning');
    }

    let itemTersimpan = null;
    const isEdit = idKategoriDiedit !== null;

    if (isEdit) {
        const idx = dataKategori.findIndex(k => String(k.id) === String(idKategoriDiedit));
        if (idx !== -1) {
            const namaLama = dataKategori[idx].nama;
            dataKategori[idx].nama = nama;
            itemTersimpan = dataKategori[idx];

            // Ikut perbarui nama kategori pada barang yang sudah memakainya
            if (typeof dataStok !== 'undefined' && Array.isArray(dataStok)) {
                dataStok.forEach(s => {
                    if (String(s.kategori || '').toLowerCase() === String(namaLama).toLowerCase()) {
                        s.kategori = nama;
                        if (typeof simpanDokumenFirestore === 'function') simpanDokumenFirestore('pos_stok', s);
                    }
                });
                if (typeof simpanStokKeMemori === 'function') simpanStokKeMemori();
            }
        }
    } else {
        const newId = dataKategori.length > 0 ? Math.max(...dataKategori.map(k => Number(k.id) || 0)) + 1 : 1;
        itemTersimpan = { id: newId, nama };
        dataKategori.push(itemTersimpan);
    }

    simpanKategoriKeMemori();
    if (typeof simpanDokumenFirestore === 'function' && itemTersimpan) {
        simpanDokumenFirestore('pos_kategori', itemTersimpan);
    }
    tutupFormKategori();
    refreshSemuaUISinkronKategori();
    showToast?.(isEdit ? 'Kategori berhasil diperbarui.' : `Kategori "${nama}" ditambahkan.`, 'success');
}

function hapusKategoriMaster(id) {
    if (dataKategori.length <= 1) {
        return showToast?.('Minimal harus ada 1 kategori produk!', 'warning');
    }
    const target = dataKategori.find(k => String(k.id) === String(id));
    if (!target) return;

    tampilkanKonfirmasi(`Yakin ingin menghapus kategori "${target.nama}"? Produk dalam kategori ini akan tetap tersimpan.`, function() {
        dataKategori = dataKategori.filter(k => String(k.id) !== String(id));
        simpanKategoriKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_kategori', id);
        }
        refreshSemuaUISinkronKategori();
        showToast?.('Kategori berhasil dihapus.', 'info');
    });
}

// ==========================================
// 4. MASTER DAFTAR JASA / LAYANAN SERVIS
// ==========================================
function getDefaultJasa() {
    return [
        { id: 1, nama: "Ganti Oli", harga: 15000, kategori: "Servis" },
        { id: 2, nama: "Servis Ringan", harga: 25000, kategori: "Servis" },
        { id: 3, nama: "Servis Berat", harga: 50000, kategori: "Servis" },
        { id: 4, nama: "Bongkar CVT", harga: 35000, kategori: "Servis" },
        { id: 5, nama: "Ganti Kampas Rem", harga: 20000, kategori: "Ganti Part" }
    ];
}

let dataJasa = JSON.parse(localStorage.getItem('pos_jasa')) || getDefaultJasa();

function simpanJasaKeMemori() {
    localStorage.setItem('pos_jasa', JSON.stringify(dataJasa));
}

function renderJasaMaster(keyword = '') {
    const tbody = document.getElementById('list-jasa-master');
    if (!tbody) return;
    tbody.innerHTML = '';

    const inputSearch = document.getElementById('search-jasa-master');
    const kataKunci = (keyword || (inputSearch ? inputSearch.value : '')).toLowerCase();

    const hasilCari = dataJasa.filter(j =>
        (j.nama || '').toLowerCase().includes(kataKunci) ||
        (j.kategori || '').toLowerCase().includes(kataKunci)
    );

    if (hasilCari.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 26px; color: var(--slate-500);">Belum ada jasa yang cocok. Klik <strong>+ Tambah Jasa</strong> untuk menambahkan.</td></tr>`;
        return;
    }

    hasilCari.forEach(j => {
        tbody.innerHTML += `
            <tr>
                <td><strong style="color: var(--slate-900);">${j.nama}</strong></td>
                <td><span class="badge-pill slate">${j.kategori || 'Servis'}</span></td>
                <td class="tabular-nums" style="font-weight: 700; color: var(--primary);">Rp ${Number(j.harga).toLocaleString('id-ID')}</td>
                <td>
                    <div class="action-links">
                        <button type="button" class="action-btn edit" onclick="editJasaMaster(${j.id})">Edit</button>
                        <button type="button" class="action-btn delete" onclick="hapusJasaMaster(${j.id})">Hapus</button>
                    </div>
                </td>
            </tr>
        `;
    });
}

document.getElementById('search-jasa-master')?.addEventListener('input', function(e) {
    renderJasaMaster(e.target.value);
});

function bukaFormJasa() {
    idJasaDiedit = null;
    document.getElementById('modal-jasa-title').innerText = 'Tambah Jasa Baru';
    document.getElementById('btn-simpan-jasa').innerText = 'Simpan Jasa';
    document.getElementById('btn-simpan-jasa').className = 'btn-primary';
    document.getElementById('modal-jasa-nama').value = '';
    document.getElementById('modal-jasa-kategori').value = 'Servis';
    document.getElementById('modal-jasa-harga').value = '';
    document.getElementById('modal-jasa').classList.add('show');
}

function editJasaMaster(id) {
    const j = dataJasa.find(x => String(x.id) === String(id));
    if (!j) return;
    idJasaDiedit = j.id;
    document.getElementById('modal-jasa-title').innerText = 'Edit Jasa Servis';
    document.getElementById('btn-simpan-jasa').innerText = 'Update Jasa';
    document.getElementById('btn-simpan-jasa').className = 'btn-success';
    document.getElementById('modal-jasa-nama').value = j.nama;
    document.getElementById('modal-jasa-kategori').value = j.kategori || 'Servis';
    document.getElementById('modal-jasa-harga').value = j.harga;
    document.getElementById('modal-jasa').classList.add('show');
}

function tutupFormJasa() {
    document.getElementById('modal-jasa').classList.remove('show');
    idJasaDiedit = null;
}

function simpanJasaMaster() {
    const nama = document.getElementById('modal-jasa-nama').value.trim();
    const kategori = document.getElementById('modal-jasa-kategori').value;
    const harga = parseInt(document.getElementById('modal-jasa-harga').value, 10);

    if (!nama || isNaN(harga) || harga < 0) {
        return showToast?.('Nama jasa dan tarif wajib diisi dengan benar!', 'warning');
    }

    let itemTersimpan = null;
    const isEdit = idJasaDiedit !== null;

    if (isEdit) {
        const idx = dataJasa.findIndex(j => String(j.id) === String(idJasaDiedit));
        if (idx !== -1) {
            dataJasa[idx] = { id: idJasaDiedit, nama, kategori, harga };
            itemTersimpan = dataJasa[idx];
        }
    } else {
        const newId = dataJasa.length > 0 ? Math.max(...dataJasa.map(j => Number(j.id) || 0)) + 1 : 1;
        itemTersimpan = { id: newId, nama, kategori, harga };
        dataJasa.push(itemTersimpan);
    }

    simpanJasaKeMemori();
    if (typeof simpanDokumenFirestore === 'function' && itemTersimpan) {
        simpanDokumenFirestore('pos_jasa', itemTersimpan);
    }
    tutupFormJasa();
    renderJasaMaster();
    showToast?.(isEdit ? 'Daftar jasa berhasil diperbarui.' : 'Jasa baru ditambahkan & siap dipakai di kasir.', 'success');
}

function hapusJasaMaster(id) {
    tampilkanKonfirmasi('Yakin ingin menghapus jasa ini dari daftar master?', function() {
        dataJasa = dataJasa.filter(j => String(j.id) !== String(id));
        simpanJasaKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_jasa', id);
        }
        renderJasaMaster();
        showToast?.('Jasa berhasil dihapus.', 'info');
    });
}

// ==========================================
// 5. PENGATURAN POIN & LOYALITAS PELANGGAN
// ==========================================
let dataPoin = JSON.parse(localStorage.getItem('pos_poin')) || {
    aktif: true,
    termasukJasa: true,
    kelipatan: 10000,
    jumlahPoin: 1,
    nilaiTukar: 500
};

function loadPengaturanPoin() {
    const elAktif = document.getElementById('poin-aktif');
    const elJasa = document.getElementById('poin-termasuk-jasa');
    const elKel = document.getElementById('poin-kelipatan');
    const elJml = document.getElementById('poin-jumlah');
    const elNilai = document.getElementById('poin-nilai-tukar');

    if (elAktif) elAktif.checked = dataPoin.aktif !== false;
    if (elJasa) elJasa.checked = dataPoin.termasukJasa !== false;
    if (elKel) elKel.value = dataPoin.kelipatan || 10000;
    if (elJml) elJml.value = dataPoin.jumlahPoin || 1;
    if (elNilai) elNilai.value = dataPoin.nilaiTukar ?? 500;
    updatePreviewPoin();
}

function updatePreviewPoin() {
    const box = document.getElementById('poin-preview-box');
    if (!box) return;
    const aktif = document.getElementById('poin-aktif')?.checked;
    const kelipatan = Math.max(1, parseInt(document.getElementById('poin-kelipatan')?.value || '10000', 10));
    const jumlahPoin = Math.max(1, parseInt(document.getElementById('poin-jumlah')?.value || '1', 10));
    const nilaiTukar = Math.max(0, parseInt(document.getElementById('poin-nilai-tukar')?.value || '0', 10));

    if (!aktif) {
        box.innerHTML = 'Sistem poin sedang <strong>nonaktif</strong>. Pelanggan tidak akan memperoleh poin saat bertransaksi.';
        return;
    }

    const contohBelanja = 100000;
    const poinDidapat = Math.floor(contohBelanja / kelipatan) * jumlahPoin;
    const nilaiRp = poinDidapat * nilaiTukar;
    box.innerHTML = `Contoh: Pelanggan berbelanja <strong>Rp ${contohBelanja.toLocaleString('id-ID')}</strong> akan mendapatkan <strong>${poinDidapat} poin</strong> (estimasi nilai tukar <strong>Rp ${nilaiRp.toLocaleString('id-ID')}</strong>).`;
}

function simpanPengaturanPoin() {
    dataPoin = {
        aktif: !!document.getElementById('poin-aktif')?.checked,
        termasukJasa: !!document.getElementById('poin-termasuk-jasa')?.checked,
        kelipatan: Math.max(1000, parseInt(document.getElementById('poin-kelipatan')?.value || '10000', 10)),
        jumlahPoin: Math.max(1, parseInt(document.getElementById('poin-jumlah')?.value || '1', 10)),
        nilaiTukar: Math.max(0, parseInt(document.getElementById('poin-nilai-tukar')?.value || '500', 10))
    };
    localStorage.setItem('pos_poin', JSON.stringify(dataPoin));
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('poin').set(dataPoin)
            .catch(err => console.error('Gagal simpan pengaturan poin:', err));
    }
    if (typeof renderKeranjang === 'function') renderKeranjang();
    showToast?.('Pengaturan poin & loyalitas berhasil disimpan!', 'success');
}

// ==========================================
// 6. PENGATURAN STRUK, PAJAK & BACKUP JSON
// ==========================================
let dataPosConfig = JSON.parse(localStorage.getItem('pos_config')) || {
    pajakAktif: false,
    pajakPersen: 11,
    lebarKertas: '58mm',
    tampilPoinStruk: true
};

function loadPengaturanPos() {
    const elAktif = document.getElementById('pos-pajak-aktif');
    const elPersen = document.getElementById('pos-pajak-persen');
    const elKertas = document.getElementById('pos-lebar-kertas');
    const elTampil = document.getElementById('pos-tampil-poin');

    if (elAktif) elAktif.checked = !!dataPosConfig.pajakAktif;
    if (elPersen) elPersen.value = dataPosConfig.pajakPersen ?? 11;
    if (elKertas) elKertas.value = dataPosConfig.lebarKertas || '58mm';
    if (elTampil) elTampil.checked = dataPosConfig.tampilPoinStruk !== false;
}

function simpanPengaturanPos() {
    dataPosConfig = {
        pajakAktif: !!document.getElementById('pos-pajak-aktif')?.checked,
        pajakPersen: Math.max(0, Math.min(50, parseFloat(document.getElementById('pos-pajak-persen')?.value || '0'))),
        lebarKertas: document.getElementById('pos-lebar-kertas')?.value || '58mm',
        tampilPoinStruk: !!document.getElementById('pos-tampil-poin')?.checked
    };
    localStorage.setItem('pos_config', JSON.stringify(dataPosConfig));
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('pos').set(dataPosConfig)
            .catch(err => console.error('Gagal simpan pengaturan POS:', err));
    }
    if (typeof renderKeranjang === 'function') renderKeranjang();
    showToast?.('Pengaturan struk & pajak berhasil disimpan!', 'success');
}

function exportBackupJSON() {
    if (!cekIzinPengaturan('backupData')) {
        return showToast?.('Anda tidak memiliki izin melakukan Backup data.', 'warning');
    }
    const backup = {
        exportedAt: new Date().toISOString(),
        app: 'Kasirku POS',
        pos_stok: typeof dataStok !== 'undefined' ? dataStok : [],
        pos_riwayat: typeof dataRiwayat !== 'undefined' ? dataRiwayat : [],
        pos_pelanggan: typeof dataPelanggan !== 'undefined' ? dataPelanggan : [],
        pos_mekanik: typeof dataMekanik !== 'undefined' ? dataMekanik : [],
        pos_jasa: dataJasa,
        pos_kategori: typeof dataKategori !== 'undefined' ? dataKategori : [],
        pos_toko: dataToko,
        pos_poin: dataPoin,
        pos_config: dataPosConfig,
        pos_payment: typeof dataPayment !== 'undefined' ? dataPayment : null
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const tgl = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Backup_Kasirku_${tgl}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast?.('Backup JSON berhasil diunduh.', 'success');
}

function importBackupJSON(event) {
    if (!cekIzinPengaturan('backupData')) {
        if (event && event.target) event.target.value = '';
        return showToast?.('Anda tidak memiliki izin melakukan Restore backup data.', 'warning');
    }
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const parsed = bersihkanData(JSON.parse(e.target.result));
            if (Array.isArray(parsed.pos_stok)) {
                dataStok = parsed.pos_stok;
                localStorage.setItem('pos_stok', JSON.stringify(dataStok));
                if (typeof simpanDokumenFirestore === 'function') dataStok.forEach(item => simpanDokumenFirestore('pos_stok', item));
            }
            if (Array.isArray(parsed.pos_riwayat)) {
                dataRiwayat = parsed.pos_riwayat;
                localStorage.setItem('pos_riwayat', JSON.stringify(dataRiwayat));
                if (typeof simpanDokumenFirestore === 'function') dataRiwayat.forEach(item => simpanDokumenFirestore('pos_riwayat', item));
            }
            if (Array.isArray(parsed.pos_pelanggan)) {
                dataPelanggan = parsed.pos_pelanggan;
                localStorage.setItem('pos_pelanggan', JSON.stringify(dataPelanggan));
                if (typeof simpanDokumenFirestore === 'function') dataPelanggan.forEach(item => simpanDokumenFirestore('pos_pelanggan', item));
            }
            if (Array.isArray(parsed.pos_mekanik) && typeof dataMekanik !== 'undefined') {
                dataMekanik = parsed.pos_mekanik;
                localStorage.setItem('pos_mekanik', JSON.stringify(dataMekanik));
                if (typeof simpanDokumenFirestore === 'function') dataMekanik.forEach(item => simpanDokumenFirestore('pos_mekanik', item));
                if (typeof renderMekanik === 'function') renderMekanik();
            }
            if (Array.isArray(parsed.pos_jasa)) {
                dataJasa = parsed.pos_jasa;
                simpanJasaKeMemori();
                if (typeof simpanDokumenFirestore === 'function') dataJasa.forEach(item => simpanDokumenFirestore('pos_jasa', item));
            }
            if (Array.isArray(parsed.pos_kategori)) {
                dataKategori = parsed.pos_kategori;
                simpanKategoriKeMemori();
                if (typeof simpanDokumenFirestore === 'function') dataKategori.forEach(item => simpanDokumenFirestore('pos_kategori', item));
            }
            if (parsed.pos_toko) {
                dataToko = parsed.pos_toko;
                localStorage.setItem('pos_toko', JSON.stringify(dataToko));
                if (typeof db !== 'undefined') db.collection('pos_pengaturan').doc('toko').set(dataToko);
            }
            if (parsed.pos_poin) {
                dataPoin = parsed.pos_poin;
                localStorage.setItem('pos_poin', JSON.stringify(dataPoin));
                if (typeof db !== 'undefined') db.collection('pos_pengaturan').doc('poin').set(dataPoin);
            }
            if (parsed.pos_config) {
                dataPosConfig = parsed.pos_config;
                localStorage.setItem('pos_config', JSON.stringify(dataPosConfig));
                if (typeof db !== 'undefined') db.collection('pos_pengaturan').doc('pos').set(dataPosConfig);
            }
            if (parsed.pos_payment && typeof dataPayment !== 'undefined') {
                dataPayment = parsed.pos_payment;
                localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
                if (typeof db !== 'undefined') db.collection('pos_pengaturan').doc('payment').set(dataPayment);
                if (typeof loadPengaturanPayment === 'function') loadPengaturanPayment();
            }

            loadPengaturanBengkel();
            loadPengaturanPoin();
            loadPengaturanPos();
            renderJasaMaster();
            refreshSemuaUISinkronKategori();
            if (typeof renderStok === 'function') renderStok();
            if (typeof renderRiwayat === 'function') renderRiwayat();
            if (typeof renderPelanggan === 'function') renderPelanggan();
            if (typeof renderDashboard === 'function') renderDashboard();
            showToast?.('Data berhasil dipulihkan dari file backup!', 'success', 4500);
        } catch (err) {
            console.error('Restore backup error:', err);
            showToast?.('File backup tidak valid. Pastikan format JSON benar.', 'error');
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

// ==========================================
// 7. FACTORY RESET SEMUA DATA (DENGAN PERINGATAN & OTP EMAIL)
// ==========================================
function bukaModalFactoryReset() {
    if (!cekIzinPengaturan('resetData')) {
        return showToast?.('Akun Anda tidak diizinkan melakukan Reset Semua Data. Hubungi Development.', 'warning', 4500);
    }
    const chk = document.getElementById('fr-confirm-check');
    if (chk) chk.checked = false;
    ['fr-password', 'fr-word-confirm'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    document.getElementById('fr-otp-alert')?.classList.remove('show');

    document.getElementById('modal-factory-reset')?.classList.add('show');
}

function tutupModalFactoryReset() {
    document.getElementById('modal-factory-reset')?.classList.remove('show');
}

async function hapusSemuaDokumenKoleksi(namaKoleksi) {
    if (typeof db === 'undefined') return;
    try {
        const snap = await db.collection(namaKoleksi).get();
        if (snap.empty) return;
        // Firestore batch limit = 500 dokumen per commit; chunk per 400 agar aman untuk data besar
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
            const batch = db.batch();
            docs.slice(i, i + 400).forEach(doc => batch.delete(doc.ref));
            await batch.commit();
        }
    } catch (err) {
        console.error(`Gagal hapus koleksi ${namaKoleksi}:`, err);
    }
}

async function eksekusiFactoryReset() {
    const alertBox = document.getElementById('fr-otp-alert');
    const alertText = document.getElementById('fr-otp-alert-text');
    const showErr = (msg) => {
        if (alertBox && alertText) {
            alertText.textContent = msg;
            alertBox.classList.add('show');
        }
    };
    if (alertBox) alertBox.classList.remove('show');

    const user = firebase.auth().currentUser;
    const password = document.getElementById('fr-password')?.value || '';
    const word = (document.getElementById('fr-word-confirm')?.value || '').trim().toUpperCase();

    if (!cekIzinPengaturan('resetData') || !user) return showErr('Akun ini tidak diizinkan.');
    if (!document.getElementById('fr-confirm-check')?.checked) return showErr('Centang kotak konfirmasi dulu.');
    if (word !== 'RESET') return showErr('Ketik kata RESET dengan huruf kapital untuk mengonfirmasi.');
    try {
        await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, password));
    } catch (err) {
        return showErr(pesanErrorAuth(err));
    }

    // 1. Kosongkan seluruh data operasional lokal & reset ke setelan awal
    const keysToClear = [
        'pos_stok', 'pos_riwayat', 'pos_pelanggan', 'pos_mekanik', 'pos_shift_aktif',
        'pos_riwayat_shift', 'pos_jasa', 'pos_kategori', 'pos_payment',
        'pos_poin', 'pos_config', 'pos_toko'
    ];
    keysToClear.forEach(k => localStorage.removeItem(k));

    if (typeof dataStok !== 'undefined') dataStok = [];
    if (typeof dataRiwayat !== 'undefined') dataRiwayat = [];
    if (typeof dataPelanggan !== 'undefined') dataPelanggan = [];
    if (typeof dataMekanik !== 'undefined') dataMekanik = [];
    if (typeof dataShiftAktif !== 'undefined') dataShiftAktif = null;
    if (typeof dataRiwayatShift !== 'undefined') dataRiwayatShift = [];
    if (typeof keranjang !== 'undefined') keranjang = [];

    dataJasa = getDefaultJasa();
    simpanJasaKeMemori();

    dataKategori = getDefaultKategori();
    simpanKategoriKeMemori();

    dataToko = {
        nama: "BENGKEL MOTOR TRISNO",
        telp: "0858-8265-7403",
        alamat: "Jl. H. Salim kelapa dua, Depok",
        pesan: "Terima Kasih Atas Kunjungan Anda!",
        ig: "",
        fb: "",
        maps: ""
    };
    localStorage.setItem('pos_toko', JSON.stringify(dataToko));

    dataPoin = { aktif: true, termasukJasa: true, kelipatan: 10000, jumlahPoin: 1, nilaiTukar: 500 };
    localStorage.setItem('pos_poin', JSON.stringify(dataPoin));

    dataPosConfig = { pajakAktif: false, pajakPersen: 11, lebarKertas: '58mm', tampilPoinStruk: true };
    localStorage.setItem('pos_config', JSON.stringify(dataPosConfig));

    if (typeof dataPayment !== 'undefined') {
        dataPayment = { rekening: [], qrisNama: '', qrisKota: '', qrisPayload: '', qrisImage: '' };
        localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
    }

    // 2. Bersihkan Cloud Firestore (tetap jaga akun Admin Utama)
    if (typeof db !== 'undefined') {
        await Promise.all([
            hapusSemuaDokumenKoleksi('pos_stok'),
            hapusSemuaDokumenKoleksi('pos_riwayat'),
            hapusSemuaDokumenKoleksi('pos_pelanggan'),
            hapusSemuaDokumenKoleksi('pos_mekanik'),
            hapusSemuaDokumenKoleksi('pos_shift')
        ]);
        db.collection('pos_pengaturan').doc('shift_aktif').delete().catch(() => {});
        db.collection('pos_pengaturan').doc('toko').set(dataToko).catch(() => {});
        db.collection('pos_pengaturan').doc('poin').set(dataPoin).catch(() => {});
        db.collection('pos_pengaturan').doc('pos').set(dataPosConfig).catch(() => {});
        if (typeof dataPayment !== 'undefined') {
            db.collection('pos_pengaturan').doc('payment').set(dataPayment).catch(() => {});
        }
        await hapusSemuaDokumenKoleksi('pos_jasa');
        dataJasa.forEach(j => simpanDokumenFirestore('pos_jasa', j));
        await hapusSemuaDokumenKoleksi('pos_kategori');
        dataKategori.forEach(k => simpanDokumenFirestore('pos_kategori', k));
    }

    // 3. Refresh seluruh tampilan UI
    tutupModalFactoryReset();
    loadPengaturanBengkel();
    loadPengaturanPoin();
    loadPengaturanPos();
    if (typeof loadPengaturanPayment === 'function') loadPengaturanPayment();
    renderJasaMaster();
    refreshSemuaUISinkronKategori();
    if (typeof renderStok === 'function') renderStok();
    if (typeof renderRiwayat === 'function') renderRiwayat();
    if (typeof renderPelanggan === 'function') renderPelanggan();
    if (typeof renderMekanik === 'function') renderMekanik();
    if (typeof renderKeranjang === 'function') renderKeranjang();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof updateShiftHeaderUI === 'function') updateShiftHeaderUI();

    showToast?.('Semua data berhasil di-reset ke setelan awal.', 'success', 5000);
}

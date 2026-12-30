// js/fitur/mekanik.js — Manajemen Mekanik & Performa Karyawan (Mekanik + Kasir)

let dataMekanik = JSON.parse(localStorage.getItem('pos_mekanik')) || [];
let idMekanikDiedit = null;
let filterPeriodeMekanik = 'semua';

function escMekanik(val) {
    if (typeof escapeHtmlSafe === 'function') return escapeHtmlSafe(val);
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function simpanMekanikKeMemori() {
    localStorage.setItem('pos_mekanik', JSON.stringify(dataMekanik));
}

function setPeriodeMekanik(periode = 'semua') {
    filterPeriodeMekanik = periode;
    document.querySelectorAll('#mekanik-period-pills .dash-period-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.period === periode);
    });
    renderMekanik();
}

function parseTanggalTrxMek(strDate) {
    if (typeof parseTanggal === 'function') return parseTanggal(strDate);
    if (!strDate) return new Date(0);
    const parts = String(strDate).split(' ');
    const tgl = (parts[0] || '').split('/');
    if (tgl.length < 3) return new Date(0);
    return new Date(Number(tgl[2]), Number(tgl[1]) - 1, Number(tgl[0]));
}

function filterRiwayatByPeriodeKaryawan(periode = 'semua', sourceList = null) {
    const list = Array.isArray(sourceList)
        ? sourceList
        : ((typeof dataRiwayat !== 'undefined' && Array.isArray(dataRiwayat))
            ? dataRiwayat
            : (JSON.parse(localStorage.getItem('pos_riwayat') || '[]')));

    if (periode === 'semua') return list;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return list.filter(trx => {
        const d = parseTanggalTrxMek(trx.tanggal);
        if (periode === 'hari_ini') {
            return d.getTime() === today.getTime();
        }
        if (periode === 'minggu_ini' || periode === '7_hari') {
            const diffDays = (today - d) / (1000 * 60 * 60 * 24);
            return diffDays >= 0 && diffDays <= 7;
        }
        if (periode === 'bulan_ini') {
            return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
        }
        return true;
    });
}

function hitungOmzetJasaDariTrx(trx) {
    let omzetJasa = 0;
    const items = Array.isArray(trx.items) ? trx.items : [];
    items.forEach(it => {
        const isJasa = !!it.isJasa || String(it.nama || '').toLowerCase().startsWith('jasa:');
        if (isJasa) {
            omzetJasa += (Number(it.harga) || 0) * (Number(it.qty) || 1);
        }
    });
    return omzetJasa;
}

// Hitung performa Mekanik & Kasir sekaligus (bisa dipakai tab Mekanik & Dashboard)
function hitungPerformaKaryawan(trxList) {
    const list = Array.isArray(trxList) ? trxList : [];
    const mekStats = new Map();
    const kasirStats = new Map();

    // Seed dari master mekanik agar mekanik yang belum punya transaksi tetap tampil di tabel
    (Array.isArray(dataMekanik) ? dataMekanik : []).forEach(m => {
        const key = String(m.nama || '').trim().toLowerCase();
        if (!key) return;
        mekStats.set(key, {
            id: m.id,
            nama: m.nama,
            telp: m.telp || '',
            spesialisasi: m.spesialisasi || 'Servis Umum',
            status: m.status || 'aktif',
            komisiPersen: Math.max(0, Number(m.komisiPersen) || 0),
            jumlahCustomer: 0,
            totalOmzet: 0,
            omzetJasa: 0,
            estimasiKomisi: 0,
            terdaftar: true
        });
    });

    // Seed dari daftar akun kasir/admin/dev agar karyawan aktif terlihat
    if (typeof dataAkun !== 'undefined' && Array.isArray(dataAkun)) {
        dataAkun.forEach(u => {
            if (!u || u.status === 'pending' || u.role === 'user' || u.role === 'pelanggan') return;
            const key = String(u.name || u.username || '').trim().toLowerCase();
            if (!key) return;
            if (!kasirStats.has(key)) {
                kasirStats.set(key, {
                    nama: u.name || u.username,
                    role: u.role || 'kasir',
                    jumlahCustomer: 0,
                    totalOmzet: 0,
                    lunasCount: 0,
                    dpCount: 0
                });
            }
        });
    }

    list.forEach(trx => {
        const total = Number(trx.total) || 0;
        const omzetJasa = hitungOmzetJasaDariTrx(trx);
        const isDp = trx.statusBayar === 'belum_lunas';

        // Performa Kasir
        const kasirNama = String(trx.kasir || 'Admin').trim() || 'Admin';
        const kasirKey = kasirNama.toLowerCase();
        if (!kasirStats.has(kasirKey)) {
            kasirStats.set(kasirKey, {
                nama: kasirNama,
                role: 'kasir',
                jumlahCustomer: 0,
                totalOmzet: 0,
                lunasCount: 0,
                dpCount: 0
            });
        }
        const kEntry = kasirStats.get(kasirKey);
        kEntry.jumlahCustomer += 1;
        kEntry.totalOmzet += total;
        if (isDp) kEntry.dpCount += 1;
        else kEntry.lunasCount += 1;

        // Performa Mekanik
        const mekNama = String(trx.mekanik || '').trim();
        if (mekNama) {
            const mekKey = mekNama.toLowerCase();
            if (!mekStats.has(mekKey)) {
                mekStats.set(mekKey, {
                    id: null,
                    nama: mekNama,
                    telp: '',
                    spesialisasi: 'Manual / Luar Daftar',
                    status: 'aktif',
                    komisiPersen: 0,
                    jumlahCustomer: 0,
                    totalOmzet: 0,
                    omzetJasa: 0,
                    estimasiKomisi: 0,
                    terdaftar: false
                });
            }
            const mEntry = mekStats.get(mekKey);
            mEntry.jumlahCustomer += 1;
            mEntry.totalOmzet += total;
            mEntry.omzetJasa += omzetJasa;
            if (mEntry.komisiPersen > 0) {
                const basis = omzetJasa > 0 ? omzetJasa : total;
                mEntry.estimasiKomisi += Math.round((basis * mEntry.komisiPersen) / 100);
            }
        }
    });

    const mekanikList = [...mekStats.values()].sort((a, b) =>
        b.jumlahCustomer - a.jumlahCustomer || b.totalOmzet - a.totalOmzet || a.nama.localeCompare(b.nama)
    );
    const kasirList = [...kasirStats.values()].sort((a, b) =>
        b.jumlahCustomer - a.jumlahCustomer || b.totalOmzet - a.totalOmzet || a.nama.localeCompare(b.nama)
    );

    return { mekanikList, kasirList };
}

function renderMekanik(keyword = '') {
    const tbodyMek = document.getElementById('list-performa-mekanik');
    const tbodyKasir = document.getElementById('list-performa-kasir');

    const inputSearch = document.getElementById('search-mekanik');
    const kw = (keyword || (inputSearch ? inputSearch.value : '')).trim().toLowerCase();

    const trxFiltered = filterRiwayatByPeriodeKaryawan(filterPeriodeMekanik);
    const { mekanikList, kasirList } = hitungPerformaKaryawan(trxFiltered);

    // KPI Ringkasan
    const aktifCount = (dataMekanik || []).filter(m => (m.status || 'aktif') === 'aktif').length;
    const totalServisMek = mekanikList.reduce((s, m) => s + m.jumlahCustomer, 0);
    const totalCustKasir = trxFiltered.length;
    const totalJasaMek = mekanikList.reduce((s, m) => s + m.omzetJasa, 0);

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('kpi-mekanik-aktif', aktifCount.toLocaleString('id-ID'));
    setTxt('kpi-mekanik-servis', totalServisMek.toLocaleString('id-ID'));
    setTxt('kpi-kasir-dilayani', totalCustKasir.toLocaleString('id-ID'));
    setTxt('kpi-mekanik-jasa', 'Rp ' + totalJasaMek.toLocaleString('id-ID'));

    // Render Tabel Mekanik
    if (tbodyMek) {
        const filteredMek = mekanikList.filter(m =>
            !kw ||
            (m.nama || '').toLowerCase().includes(kw) ||
            (m.spesialisasi || '').toLowerCase().includes(kw)
        );

        if (filteredMek.length === 0) {
            tbodyMek.innerHTML = `
                <tr>
                    <td colspan="6">
                        <div class="empty-state" style="padding: 26px 12px;">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
                            <strong>Belum ada data mekanik</strong>
                            <span>Tambahkan mekanik bengkel lewat tombol <strong>+ Tambah Mekanik</strong> untuk memantau performa.</span>
                        </div>
                    </td>
                </tr>`;
        } else {
            tbodyMek.innerHTML = filteredMek.map(m => {
                const statusClass = m.status === 'aktif' ? 'emerald' : (m.status === 'libur' ? 'amber' : 'slate');
                const statusLabel = m.status === 'aktif' ? 'Aktif' : (m.status === 'libur' ? 'Libur' : 'Nonaktif');
                const hpLine = m.telp ? `<div style="font-size:11.5px; color:var(--slate-500); margin-top:2px;">WA: ${escMekanik(m.telp)}</div>` : '';
                const komisiInfo = m.komisiPersen > 0
                    ? `<div style="font-size:11.5px; color:var(--emerald); margin-top:2px;">Komisi ${m.komisiPersen}%: Rp ${m.estimasiKomisi.toLocaleString('id-ID')}</div>`
                    : '';
                const actionHtml = m.terdaftar
                    ? `<div class="action-links">
                            <button type="button" class="action-btn edit" onclick="editMekanik(${Number(m.id)})">Edit</button>
                            <button type="button" class="action-btn delete" onclick="hapusMekanik(${Number(m.id)})">Hapus</button>
                       </div>`
                    : `<span class="badge-pill slate" style="font-size:10.5px;">Input Manual</span>`;

                return `
                    <tr>
                        <td>
                            <strong style="color:var(--ink);">${escMekanik(m.nama)}</strong>
                            ${hpLine}
                        </td>
                        <td><span class="badge-pill blue">${escMekanik(m.spesialisasi)}</span></td>
                        <td><span class="badge-pill ${statusClass}">${statusLabel}</span></td>
                        <td>
                            <strong style="font-size:14px; color:var(--ink);">${m.jumlahCustomer.toLocaleString('id-ID')}</strong>
                            <span style="font-size:11.5px; color:var(--slate-500);"> customer</span>
                        </td>
                        <td class="tabular-nums">
                            <strong style="color:var(--primary);">Rp ${m.totalOmzet.toLocaleString('id-ID')}</strong>
                            <div style="font-size:11.5px; color:var(--slate-500);">Jasa: Rp ${m.omzetJasa.toLocaleString('id-ID')}</div>
                            ${komisiInfo}
                        </td>
                        <td>${actionHtml}</td>
                    </tr>
                `;
            }).join('');
        }
    }

    // Render Tabel Performa Kasir
    if (tbodyKasir) {
        const filteredKasir = kasirList.filter(k =>
            !kw || (k.nama || '').toLowerCase().includes(kw)
        );

        if (filteredKasir.length === 0) {
            tbodyKasir.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 24px; color: var(--slate-500);">Belum ada data pelayanan kasir pada periode ini.</td></tr>`;
        } else {
            tbodyKasir.innerHTML = filteredKasir.map(k => {
                const avg = k.jumlahCustomer > 0 ? Math.round(k.totalOmzet / k.jumlahCustomer) : 0;
                const roleLabel = k.role === 'developer' ? 'DEV' : (k.role === 'admin' ? 'ADMIN' : 'KASIR');
                const roleClass = k.role === 'developer' ? 'dev' : (k.role === 'admin' ? 'blue' : 'emerald');
                return `
                    <tr>
                        <td><strong style="color:var(--ink);">${escMekanik(k.nama)}</strong></td>
                        <td><span class="badge-pill ${roleClass}">${roleLabel}</span></td>
                        <td>
                            <strong style="font-size:14px; color:var(--ink);">${k.jumlahCustomer.toLocaleString('id-ID')}</strong>
                            <span style="font-size:11.5px; color:var(--slate-500);"> customer</span>
                        </td>
                        <td class="tabular-nums">
                            <span style="color:var(--emerald); font-weight:600;">${k.lunasCount} Lunas</span>
                            ${k.dpCount > 0 ? ` · <span style="color:var(--amber); font-weight:600;">${k.dpCount} DP</span>` : ''}
                        </td>
                        <td class="tabular-nums">
                            <strong style="color:var(--primary);">Rp ${k.totalOmzet.toLocaleString('id-ID')}</strong>
                            <div style="font-size:11.5px; color:var(--slate-500);">Rata-rata: Rp ${avg.toLocaleString('id-ID')}</div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }

    setupAutocompleteMekanik();
}

document.getElementById('search-mekanik')?.addEventListener('input', function(e) {
    renderMekanik(e.target.value);
});

// ==========================================
// CRUD MODAL MEKANIK
// ==========================================
function bukaFormMekanik() {
    idMekanikDiedit = null;
    document.getElementById('modal-mekanik-title').innerText = 'Tambah Mekanik Baru';
    document.getElementById('btn-simpan-mekanik').innerText = 'Simpan Mekanik';
    document.getElementById('btn-simpan-mekanik').className = 'btn-primary';
    document.getElementById('mek-nama').value = '';
    document.getElementById('mek-telp').value = '';
    document.getElementById('mek-spesialisasi').value = 'Servis Umum';
    document.getElementById('mek-status').value = 'aktif';
    document.getElementById('mek-komisi').value = '0';
    document.getElementById('modal-mekanik').classList.add('show');
    setTimeout(() => document.getElementById('mek-nama')?.focus(), 80);
}

function editMekanik(id) {
    const m = dataMekanik.find(x => String(x.id) === String(id));
    if (!m) return;
    idMekanikDiedit = m.id;
    document.getElementById('modal-mekanik-title').innerText = 'Edit Data Mekanik';
    document.getElementById('btn-simpan-mekanik').innerText = 'Update Mekanik';
    document.getElementById('btn-simpan-mekanik').className = 'btn-success';
    document.getElementById('mek-nama').value = m.nama || '';
    document.getElementById('mek-telp').value = m.telp || '';
    document.getElementById('mek-spesialisasi').value = m.spesialisasi || 'Servis Umum';
    document.getElementById('mek-status').value = m.status || 'aktif';
    document.getElementById('mek-komisi').value = Number(m.komisiPersen) || 0;
    document.getElementById('modal-mekanik').classList.add('show');
}

function tutupFormMekanik() {
    document.getElementById('modal-mekanik')?.classList.remove('show');
    idMekanikDiedit = null;
}

function simpanMekanik() {
    const nama = (document.getElementById('mek-nama')?.value || '').trim();
    const telp = (document.getElementById('mek-telp')?.value || '').trim();
    const spesialisasi = (document.getElementById('mek-spesialisasi')?.value || 'Servis Umum').trim();
    const status = document.getElementById('mek-status')?.value || 'aktif';
    const komisiPersen = Math.max(0, Math.min(100, Number(document.getElementById('mek-komisi')?.value || 0)));

    if (!nama) {
        return showToast?.('Nama mekanik wajib diisi!', 'warning');
    }

    const duplikat = dataMekanik.some(m =>
        String(m.nama || '').toLowerCase() === nama.toLowerCase() &&
        String(m.id) !== String(idMekanikDiedit)
    );
    if (duplikat) {
        return showToast?.(`Mekanik bernama "${nama}" sudah terdaftar!`, 'warning');
    }

    let itemTersimpan = null;
    const isEdit = idMekanikDiedit !== null;

    if (isEdit) {
        const idx = dataMekanik.findIndex(m => String(m.id) === String(idMekanikDiedit));
        if (idx !== -1) {
            dataMekanik[idx] = { id: idMekanikDiedit, nama, telp, spesialisasi, status, komisiPersen };
            itemTersimpan = dataMekanik[idx];
        }
    } else {
        itemTersimpan = { id: Date.now(), nama, telp, spesialisasi, status, komisiPersen };
        dataMekanik.push(itemTersimpan);
    }

    simpanMekanikKeMemori();
    if (typeof simpanDokumenFirestore === 'function' && itemTersimpan) {
        simpanDokumenFirestore('pos_mekanik', itemTersimpan);
    }
    tutupFormMekanik();
    renderMekanik();
    if (typeof renderDashboard === 'function') renderDashboard();
    showToast?.(isEdit ? 'Data mekanik diperbarui.' : `Mekanik "${nama}" berhasil ditambahkan.`, 'success');
}

function hapusMekanik(id) {
    const m = dataMekanik.find(x => String(x.id) === String(id));
    if (!m) return;
    tampilkanKonfirmasi(`Yakin ingin menghapus mekanik "${m.nama}"? Riwayat transaksi lama tetap tersimpan.`, function() {
        dataMekanik = dataMekanik.filter(x => String(x.id) !== String(id));
        simpanMekanikKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_mekanik', id);
        }
        renderMekanik();
        if (typeof renderDashboard === 'function') renderDashboard();
        showToast?.('Data mekanik dihapus.', 'info');
    });
}

// ==========================================
// AUTOCOMPLETE MEKANIK DI MODAL CHECKOUT
// ==========================================
let autocompleteMekanikTerpasang = false;

function setupAutocompleteMekanik() {
    if (autocompleteMekanikTerpasang) return;
    const inputEl = document.getElementById('input-nama-mekanik');
    const dropdownEl = document.getElementById('custom-dropdown-mekanik');
    if (!inputEl || !dropdownEl) return;

    function renderDropdown(keyword = '') {
        const kw = String(keyword || '').trim().toLowerCase();
        const aktifList = (dataMekanik || []).filter(m =>
            (m.status || 'aktif') === 'aktif' &&
            (!kw || (m.nama || '').toLowerCase().includes(kw) || (m.spesialisasi || '').toLowerCase().includes(kw))
        );

        if (aktifList.length === 0) {
            dropdownEl.style.display = 'none';
            return;
        }

        dropdownEl.innerHTML = aktifList.map(m => `
            <div class="custom-dropdown-item" data-mek="${escMekanik(m.nama)}">
                <span><strong>${escMekanik(m.nama)}</strong> <small class="dd-sub">${escMekanik(m.spesialisasi || 'Servis Umum')}</small></span>
            </div>
        `).join('');

        dropdownEl.querySelectorAll('.custom-dropdown-item').forEach(el => {
            el.addEventListener('click', function() {
                inputEl.value = this.getAttribute('data-mek') || '';
                dropdownEl.style.display = 'none';
            });
        });
        dropdownEl.style.display = 'block';
    }

    inputEl.addEventListener('focus', () => renderDropdown(inputEl.value));
    inputEl.addEventListener('click', () => renderDropdown(''));
    inputEl.addEventListener('input', (e) => renderDropdown(e.target.value));
    document.addEventListener('click', (e) => {
        if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
            dropdownEl.style.display = 'none';
        }
    });

    autocompleteMekanikTerpasang = true;
}

window.addEventListener('load', () => {
    renderMekanik();
    setupAutocompleteMekanik();
});

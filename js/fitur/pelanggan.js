// js/fitur/pelanggan.js

let dataPelanggan = JSON.parse(localStorage.getItem('pos_pelanggan')) || [];

let idPelangganDiedit = null;
let idPelangganTukarPoin = null;

function simpanPelangganKeMemori() {
    localStorage.setItem('pos_pelanggan', JSON.stringify(dataPelanggan));
}

// Cocokkan teks di kolom Nama Pelanggan kasir ("Nama (Plat)" atau "Nama")
function cariPelangganDariNama(teks = '') {
    const clean = String(teks || '').trim().toLowerCase();
    if (!clean || clean === 'umum') return null;

    return dataPelanggan.find(p => {
        const formatLengkap = p.plat ? `${p.nama} (${p.plat})`.toLowerCase() : String(p.nama || '').toLowerCase();
        return formatLengkap === clean || String(p.nama || '').toLowerCase() === clean;
    }) || null;
}

function tambahPoinPelanggan(id, delta) {
    const idx = dataPelanggan.findIndex(p => String(p.id) === String(id));
    if (idx === -1) return 0;

    const poinLama = Number(dataPelanggan[idx].poin) || 0;
    const poinBaru = Math.max(0, poinLama + Number(delta || 0));
    dataPelanggan[idx].poin = poinBaru;

    simpanPelangganKeMemori();
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_pelanggan', dataPelanggan[idx]);
    }
    renderPelanggan(document.getElementById('search-pelanggan')?.value || '');
    return poinBaru;
}

function updateKPIPelanggan() {
    const elCount = document.getElementById('kpi-pelanggan-count');
    const elPlat = document.getElementById('kpi-pelanggan-plat');
    const elPoin = document.getElementById('kpi-pelanggan-poin');

    if (elCount) elCount.textContent = dataPelanggan.length.toLocaleString('id-ID');
    if (elPlat) elPlat.textContent = dataPelanggan.filter(p => (p.plat || '').trim() !== '').length.toLocaleString('id-ID');
    if (elPoin) {
        const totalPoin = dataPelanggan.reduce((sum, p) => sum + (Number(p.poin) || 0), 0);
        elPoin.textContent = totalPoin.toLocaleString('id-ID');
    }
}

function bukaFormPelanggan() {
    idPelangganDiedit = null;
    document.getElementById('modal-pelanggan-title').innerText = "Tambah Pelanggan Baru";
    document.getElementById('btn-simpan-pel').innerText = "Simpan Pelanggan";
    document.getElementById('btn-simpan-pel').className = "btn-primary";

    document.getElementById('pel-nama').value = '';
    document.getElementById('pel-telp').value = '';
    document.getElementById('pel-motor').value = '';
    document.getElementById('pel-plat').value = '';
    document.getElementById('pel-alamat').value = '';
    const elPoin = document.getElementById('pel-poin');
    if (elPoin) elPoin.value = 0;

    document.getElementById('modal-pelanggan').classList.add('show');
}

function tutupFormPelanggan() {
    document.getElementById('modal-pelanggan').classList.remove('show');
    idPelangganDiedit = null;
}

function renderPelanggan(keyword = '') {
    const tbody = document.getElementById('pelanggan-list');
    updateKPIPelanggan();
    if (!tbody) return;
    tbody.innerHTML = '';

    const hasilCari = dataPelanggan.filter(p =>
        (p.nama || '').toLowerCase().includes(keyword.toLowerCase()) ||
        (p.plat || '').toLowerCase().includes(keyword.toLowerCase())
    );

    if (hasilCari.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state" style="padding: 30px 12px;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                        <strong>Data pelanggan tidak ditemukan</strong>
                        <span>Tambahkan pelanggan baru agar tercatat lengkap dengan plat kendaraan &amp; poin.</span>
                    </div>
                </td>
            </tr>`;
    } else {
        hasilCari.forEach((p) => {
            const poinNum = Number(p.poin) || 0;
            const tukarBtn = poinNum > 0
                ? `<button type="button" class="action-btn approve" onclick="bukaModalTukarPoin(${p.id})">Tukar</button>`
                : '';

            tbody.innerHTML += `
                <tr>
                    <td>
                        <strong style="color: var(--slate-900);">${p.nama}</strong><br>
                        <span style="font-size: 12px; color: var(--slate-500);">${p.telp || '-'}</span>
                    </td>
                    <td>
                        <strong style="color: var(--slate-800);">${p.motor || '-'}</strong><br>
                        <span class="plate-badge">${p.plat || '-'}</span>
                    </td>
                    <td>
                        <span class="poin-badge">
                            <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                            ${poinNum.toLocaleString('id-ID')} poin
                        </span>
                    </td>
                    <td style="font-size: 13px; color: var(--slate-600);">${p.alamat || '-'}</td>
                    <td>
                        <div class="action-links">
                            <button type="button" class="action-btn edit" onclick="bukaModalRiwayatServis(${p.id})" title="Lihat riwayat servis">Riwayat</button>
                            ${tukarBtn}
                            <button type="button" class="action-btn edit" onclick="editPelanggan(${p.id})">Edit</button>
                            <button type="button" class="action-btn delete" onclick="hapusPelanggan(${p.id})">Hapus</button>
                        </div>
                    </td>
                </tr>
            `;
        });
    }

    setupAutocompletePelanggan();
}

function tambahPelanggan() {
    const nama = document.getElementById('pel-nama').value.trim();
    const telp = document.getElementById('pel-telp').value.trim();
    const motor = document.getElementById('pel-motor').value.trim();
    const plat = document.getElementById('pel-plat').value.trim().toUpperCase();
    const alamat = document.getElementById('pel-alamat').value.trim();
    const poin = Math.max(0, parseInt(document.getElementById('pel-poin')?.value || '0', 10) || 0);

    if (!nama || !motor || !plat) {
        if (typeof showToast === 'function') showToast('Nama, Jenis Motor, dan Plat Nomor wajib diisi!', 'warning');
        return;
    }

    if (idPelangganDiedit) {
        const index = dataPelanggan.findIndex(p => p.id === idPelangganDiedit);
        if (index !== -1) {
            dataPelanggan[index] = { id: idPelangganDiedit, nama, telp, motor, plat, alamat, poin };
            if (typeof simpanDokumenFirestore === 'function') {
                simpanDokumenFirestore('pos_pelanggan', dataPelanggan[index]);
            }
        }
        if (typeof showToast === 'function') showToast('Data pelanggan berhasil diperbarui.', 'success');
    } else {
        const pelBaru = { id: Date.now(), nama, telp, motor, plat, alamat, poin };
        dataPelanggan.push(pelBaru);
        if (typeof simpanDokumenFirestore === 'function') {
            simpanDokumenFirestore('pos_pelanggan', pelBaru);
        }
        if (typeof showToast === 'function') showToast('Pelanggan baru berhasil ditambahkan.', 'success');
    }

    simpanPelangganKeMemori();
    tutupFormPelanggan();
    renderPelanggan();
}

function editPelanggan(id) {
    const p = dataPelanggan.find(x => x.id === id);
    if (!p) return;

    document.getElementById('pel-nama').value = p.nama;
    document.getElementById('pel-telp').value = p.telp;
    document.getElementById('pel-motor').value = p.motor;
    document.getElementById('pel-plat').value = p.plat;
    document.getElementById('pel-alamat').value = p.alamat;
    const elPoin = document.getElementById('pel-poin');
    if (elPoin) elPoin.value = Number(p.poin) || 0;

    idPelangganDiedit = id;

    document.getElementById('modal-pelanggan-title').innerText = "Edit Data Pelanggan";
    document.getElementById('btn-simpan-pel').innerText = "Update Pelanggan";
    document.getElementById('btn-simpan-pel').className = "btn-success";

    document.getElementById('modal-pelanggan').classList.add('show');
}

// ==========================================
// MODAL TUKAR POIN PELANGGAN
// ==========================================
function bukaModalTukarPoin(id) {
    const p = dataPelanggan.find(x => String(x.id) === String(id));
    if (!p) return;
    idPelangganTukarPoin = p.id;
    document.getElementById('tukar-poin-nama').innerText = p.nama;
    document.getElementById('tukar-poin-saldo').innerText = `${Number(p.poin) || 0} poin`;
    const input = document.getElementById('input-jumlah-tukar');
    if (input) {
        input.value = '';
        input.max = Number(p.poin) || 0;
    }
    updateEstimasiTukarPoin();
    document.getElementById('modal-tukar-poin').classList.add('show');
}

function tutupModalTukarPoin() {
    document.getElementById('modal-tukar-poin').classList.remove('show');
    idPelangganTukarPoin = null;
}

function updateEstimasiTukarPoin() {
    const el = document.getElementById('tukar-poin-estimasi');
    if (!el) return;
    const jml = Math.max(0, parseInt(document.getElementById('input-jumlah-tukar')?.value || '0', 10) || 0);
    const cfg = (typeof dataPoin !== 'undefined' && dataPoin)
        ? dataPoin
        : (JSON.parse(localStorage.getItem('pos_poin')) || { nilaiTukar: 500 });
    const nilaiRp = jml * (Number(cfg.nilaiTukar) || 0);
    el.textContent = `Estimasi nilai diskon: Rp ${nilaiRp.toLocaleString('id-ID')}`;
}

function eksekusiTukarPoin() {
    if (!idPelangganTukarPoin) return;
    const p = dataPelanggan.find(x => String(x.id) === String(idPelangganTukarPoin));
    if (!p) return;

    const jml = parseInt(document.getElementById('input-jumlah-tukar')?.value || '0', 10);
    const saldo = Number(p.poin) || 0;

    if (isNaN(jml) || jml <= 0) {
        return showToast?.('Masukkan jumlah poin yang valid!', 'warning');
    }
    if (jml > saldo) {
        return showToast?.(`Saldo poin tidak cukup (tersedia ${saldo} poin).`, 'warning');
    }

    const cfg = (typeof dataPoin !== 'undefined' && dataPoin)
        ? dataPoin
        : (JSON.parse(localStorage.getItem('pos_poin')) || { nilaiTukar: 500 });
    const diskonRp = jml * (Number(cfg.nilaiTukar) || 0);

    const sisa = tambahPoinPelanggan(p.id, -jml);
    tutupModalTukarPoin();
    showToast?.(`${jml} poin ${p.nama} ditukar (diskon Rp ${diskonRp.toLocaleString('id-ID')}). Sisa: ${sisa} poin.`, 'success', 4500);
}

// ==========================================
// MODAL RIWAYAT SERVIS PER KENDARAAN & PENGINGAT WA
// ==========================================
let pelangganServisAktif = null;

function bukaModalRiwayatServis(id) {
    const p = dataPelanggan.find(x => String(x.id) === String(id));
    if (!p) return;
    pelangganServisAktif = p;

    document.getElementById('srv-hist-nama').textContent = p.nama;
    document.getElementById('srv-hist-motor').textContent = `${p.motor || '-'} · ${p.plat || '-'}`;

    const listAll = (typeof dataRiwayat !== 'undefined' && Array.isArray(dataRiwayat))
        ? dataRiwayat
        : (JSON.parse(localStorage.getItem('pos_riwayat') || '[]'));

    const riwayatPel = listAll.filter(trx => {
        if (trx.pelangganId && String(trx.pelangganId) === String(p.id)) return true;
        const namaTrx = String(trx.pelanggan || '').toLowerCase();
        const namaP = String(p.nama || '').toLowerCase();
        const platP = String(p.plat || '').toLowerCase();
        return (platP && namaTrx.includes(platP)) || (namaP && namaTrx === namaP);
    }).reverse();

    const totalSpend = riwayatPel.reduce((sum, t) => sum + (Number(t.total) || 0), 0);
    document.getElementById('srv-hist-count').textContent = `${riwayatPel.length}×`;
    document.getElementById('srv-hist-total').textContent = 'Rp ' + totalSpend.toLocaleString('id-ID');

    const wrap = document.getElementById('srv-hist-list');
    if (wrap) {
        if (riwayatPel.length === 0) {
            wrap.innerHTML = `<div class="empty-state" style="padding:26px 12px;"><strong>Belum ada riwayat servis</strong><span>Transaksi atas nama ${p.nama} akan tampil otomatis di sini.</span></div>`;
        } else {
            wrap.innerHTML = riwayatPel.map(trx => {
                const itemsText = trx.detailCustom
                    ? trx.detailCustom.replace(/\n/g, '<br>')
                    : (trx.items || []).map(i => `• ${i.nama} (x${i.qty})`).join('<br>');
                const statusBadge = trx.statusBayar === 'belum_lunas'
                    ? `<span class="badge-pill amber" style="font-size:10.5px;">DP · Sisa Rp ${Number(trx.sisaPiutang || 0).toLocaleString('id-ID')}</span>`
                    : `<span class="badge-pill emerald" style="font-size:10.5px;">Lunas</span>`;
                return `
                    <div class="service-history-card">
                        <div class="service-history-head">
                            <span class="mono" style="font-size:11.5px; color:var(--slate-500); font-weight:600;">${trx.tanggal}</span>
                            ${statusBadge}
                        </div>
                        <div class="service-history-items">${itemsText}</div>
                        <div class="service-history-foot">
                            <span>${trx.mekanik ? `Mekanik: <strong>${trx.mekanik}</strong>` : `Kasir: ${trx.kasir || 'Admin'}`}</span>
                            <strong style="color:var(--primary);">Rp ${Number(trx.total).toLocaleString('id-ID')}</strong>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    document.getElementById('modal-riwayat-servis')?.classList.add('show');
}

function tutupModalRiwayatServis() {
    document.getElementById('modal-riwayat-servis')?.classList.remove('show');
    pelangganServisAktif = null;
}

function kirimPengingatServisWA() {
    const p = pelangganServisAktif;
    if (!p) return;
    const toko = (typeof ambilInfoToko === 'function') ? ambilInfoToko() : { nama: 'BENGKEL MOTOR TRISNO', alamat: '', telp: '' };
    const listAll = (typeof dataRiwayat !== 'undefined' && Array.isArray(dataRiwayat)) ? dataRiwayat : [];
    const last = [...listAll].reverse().find(trx =>
        (trx.pelangganId && String(trx.pelangganId) === String(p.id)) ||
        (p.plat && String(trx.pelanggan || '').toLowerCase().includes(String(p.plat).toLowerCase()))
    );

    const lastDate = last ? String(last.tanggal || '').split(' ')[0] : null;
    let pesan = `Halo Kak *${p.nama}*,\n\n`;
    pesan += `Kami dari *${toko.nama}* ingin mengingatkan jadwal pengecekan/servis berkala untuk kendaraan:\n`;
    pesan += `• Motor: ${p.motor || '-'}\n• Plat: ${p.plat || '-'}\n`;
    if (lastDate) pesan += `• Servis terakhir: ${lastDate}\n`;
    if (Number(p.poin) > 0) pesan += `• Poin loyalitas aktif Anda: *${p.poin} poin*\n`;
    pesan += `\nSilakan mampir kapan saja agar motor tetap nyaman & prima. Terima kasih!\n${toko.alamat || ''}`;

    const waDigits = (typeof formatNomorWA === 'function') ? formatNomorWA(p.telp || '') : String(p.telp || '').replace(/[^0-9]/g, '');
    const url = waDigits
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(pesan)}`
        : `https://wa.me/?text=${encodeURIComponent(pesan)}`;
    window.open(url, '_blank');
}

function hapusPelanggan(id) {
    tampilkanKonfirmasi('Yakin ingin menghapus data pelanggan ini?', function() {
        dataPelanggan = dataPelanggan.filter(p => p.id !== id);
        simpanPelangganKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_pelanggan', id);
        }
        if (idPelangganDiedit === id) tutupFormPelanggan();
        renderPelanggan();
        if (typeof showToast === 'function') showToast('Data pelanggan dihapus.', 'info');
    });
}

document.getElementById('search-pelanggan')?.addEventListener('input', function(e) {
    renderPelanggan(e.target.value);
});

let autocompletePelangganTerpasang = false;

function bukaTutupDropdownPelanggan(forceState) {
    const dropdownEl = document.getElementById('custom-dropdown-pelanggan');
    if (!dropdownEl) return;
    const isOpen = dropdownEl.style.display === 'block';
    const next = typeof forceState === 'boolean' ? forceState : !isOpen;
    if (next) {
        if (typeof window._renderDropdownPelanggan === 'function') {
            window._renderDropdownPelanggan('');
        }
        dropdownEl.style.display = 'block';
        setTimeout(() => document.getElementById('pel-dd-search')?.focus(), 40);
    } else {
        dropdownEl.style.display = 'none';
    }
}

function setupAutocompletePelanggan() {
    if (autocompletePelangganTerpasang) return;

    const inputEl = document.getElementById('nama-pelanggan');
    const dropdownEl = document.getElementById('custom-dropdown-pelanggan');
    const groupEl = inputEl ? inputEl.closest('.cart-customer-group') : null;
    if (!inputEl || !dropdownEl) return;

    const esc = (v) => (typeof escapeHtmlSafe === 'function')
        ? escapeHtmlSafe(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    function ensureStructure() {
        if (!dropdownEl.querySelector('#pel-dd-search')) {
            dropdownEl.innerHTML = `
                <div class="dd-search-wrap">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                    <input type="text" id="pel-dd-search" class="dd-search-input" placeholder="Cari nama, plat, atau HP..." autocomplete="off">
                </div>
                <div id="pel-dd-list" class="dd-list-scroll"></div>
            `;
            const searchIn = dropdownEl.querySelector('#pel-dd-search');
            searchIn.addEventListener('input', function(e) {
                renderList(e.target.value);
            });
            searchIn.addEventListener('click', function(e) {
                e.stopPropagation();
            });
        }
    }

    function pilihPelanggan(valueText) {
        inputEl.value = valueText;
        dropdownEl.style.display = 'none';
        if (typeof renderKeranjang === 'function') renderKeranjang();
        else if (typeof updateEstimasiPoinKeranjang === 'function') updateEstimasiPoinKeranjang();
    }

    function renderList(keyword = '') {
        ensureStructure();
        const listWrap = dropdownEl.querySelector('#pel-dd-list');
        if (!listWrap) return;

        const cleanKw = String(keyword || '').trim().toLowerCase();
        const kwSearch = cleanKw === 'umum' ? '' : cleanKw;
        const selectedVal = String(inputEl.value || '').trim().toLowerCase();

        // "Umum" SELALU paling atas
        let html = `
            <div class="custom-dropdown-item dd-item-umum ${selectedVal === 'umum' || !selectedVal ? 'is-selected' : ''}" data-val="Umum">
                <span><strong>Umum</strong> <small class="dd-sub">Pembeli langsung / non-member</small></span>
                ${selectedVal === 'umum' || !selectedVal ? '<span class="dd-check">✓</span>' : ''}
            </div>
        `;

        const filterPelanggan = (dataPelanggan || []).filter(p => {
            if (!kwSearch) return true;
            return (p.nama || '').toLowerCase().includes(kwSearch)
                || (p.plat || '').toLowerCase().includes(kwSearch)
                || (p.telp || '').toLowerCase().includes(kwSearch);
        });

        if (filterPelanggan.length === 0 && kwSearch) {
            html += `<div class="dd-empty-hint">Pelanggan "${esc(keyword)}" tidak ditemukan.</div>`;
        } else if (filterPelanggan.length === 0) {
            html += `<div class="dd-empty-hint">Belum ada pelanggan terdaftar.</div>`;
        } else {
            html += filterPelanggan.map(p => {
                const valueText = p.plat ? `${p.nama} (${p.plat})` : p.nama;
                const isSel = selectedVal === valueText.toLowerCase();
                const poinNum = Number(p.poin) || 0;
                const poinChip = poinNum > 0 ? `<span class="dd-poin">${poinNum} poin</span>` : '';
                const platSub = p.plat ? `<small class="dd-sub mono">${esc(p.plat)}</small>` : '';
                return `
                    <div class="custom-dropdown-item ${isSel ? 'is-selected' : ''}" data-val="${esc(valueText)}">
                        <span><strong>${esc(p.nama)}</strong> ${platSub}</span>
                        <span>${poinChip}${isSel ? '<span class="dd-check">✓</span>' : ''}</span>
                    </div>
                `;
            }).join('');
        }

        listWrap.innerHTML = html;
        listWrap.querySelectorAll('.custom-dropdown-item').forEach(item => {
            item.addEventListener('click', function() {
                pilihPelanggan(this.getAttribute('data-val') || 'Umum');
            });
        });

        dropdownEl.style.display = 'block';
    }

    window._renderDropdownPelanggan = renderList;

    // Saat klik/fokus kolom "Umum": tampilkan semua pilihan dengan "Umum" tetap di paling atas + fokus kotak cari
    inputEl.addEventListener('focus', function() {
        const searchIn = dropdownEl.querySelector('#pel-dd-search');
        if (searchIn) searchIn.value = '';
        renderList('');
    });
    inputEl.addEventListener('click', function() {
        const searchIn = dropdownEl.querySelector('#pel-dd-search');
        if (searchIn) searchIn.value = '';
        renderList('');
    });
    inputEl.addEventListener('input', function(e) {
        renderList(e.target.value);
    });

    document.addEventListener('click', function(e) {
        const insideGroup = groupEl ? groupEl.contains(e.target) : (inputEl.contains(e.target) || dropdownEl.contains(e.target));
        if (!insideGroup) {
            dropdownEl.style.display = 'none';
        }
    });

    autocompletePelangganTerpasang = true;
}

window.addEventListener('load', () => {
    renderPelanggan();
});

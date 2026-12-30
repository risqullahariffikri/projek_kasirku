// js/fitur/stock.js — Manajemen Stok, Harga Modal (Admin Only) & Kategori Produk

let dataStok = JSON.parse(localStorage.getItem('pos_stok')) || [];
let idStokDiedit = null;
let filterStokAktif = 'semua';

function isRoleAdminAktif() {
    if (typeof punyaIzin === 'function') return punyaIzin('lihatHargaModal');
    return typeof currentUser !== 'undefined' && currentUser && (currentUser.role === 'admin' || currentUser.role === 'developer');
}

function getKategoriStokList() {
    if (typeof getDaftarNamaKategori === 'function') return getDaftarNamaKategori();
    try {
        const stored = JSON.parse(localStorage.getItem('pos_kategori'));
        if (Array.isArray(stored) && stored.length > 0) return stored.map(k => k.nama).filter(Boolean);
    } catch (e) {}
    return ['Sparepart', 'Oli & Cairan', 'Minuman', 'Aksesoris', 'Lainnya'];
}

function isiDropdownKategoriStok() {
    const list = getKategoriStokList();

    // 1. Dropdown filter di toolbar Stok
    const filterEl = document.getElementById('filter-kategori-stok');
    if (filterEl) {
        const prev = filterEl.value || 'semua';
        filterEl.innerHTML = `<option value="semua">Semua Kategori</option>` +
            list.map(nama => `<option value="${nama}">${nama}</option>`).join('');
        filterEl.value = list.includes(prev) ? prev : 'semua';
    }

    // 2. Dropdown input di Modal Tambah/Edit Barang
    const formEl = document.getElementById('modal-kategori-barang');
    if (formEl) {
        const prevForm = formEl.value;
        formEl.innerHTML = list.map(nama => `<option value="${nama}">${nama}</option>`).join('');
        if (prevForm && list.includes(prevForm)) {
            formEl.value = prevForm;
        }
    }
}

function setFilterStok(filter = 'semua') {
    filterStokAktif = filter;
    document.querySelectorAll('#stok-filter-group .stok-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    const kw = document.getElementById('search-stok')?.value || '';
    renderStok(kw);
}

function simpanStokKeMemori() {
    localStorage.setItem('pos_stok', JSON.stringify(dataStok));
}

function updateKPIStok() {
    const elProduk = document.getElementById('kpi-stok-produk');
    const elUnit = document.getElementById('kpi-stok-unit');
    const elLow = document.getElementById('kpi-stok-low');

    const totalProduk = dataStok.length;
    const totalUnit = dataStok.reduce((sum, item) => sum + (Number(item.stok) || 0), 0);
    const totalLow = dataStok.filter(item => (Number(item.stok) || 0) <= 5).length;

    if (elProduk) elProduk.textContent = totalProduk.toLocaleString('id-ID');
    if (elUnit) elUnit.textContent = totalUnit.toLocaleString('id-ID');
    if (elLow) elLow.textContent = totalLow.toLocaleString('id-ID');
}

function renderStok(keyword = '') {
    const tbody = document.getElementById('stok-list');
    updateKPIStok();
    if (!tbody) return;
    tbody.innerHTML = '';

    const isAdmin = isRoleAdminAktif();
    const katFilter = document.getElementById('filter-kategori-stok')?.value || 'semua';

    const hasilCari = dataStok.filter(item => {
        const matchNama = (item.nama || '').toLowerCase().includes(keyword.toLowerCase());
        if (!matchNama) return false;

        const katItem = item.kategori || 'Sparepart';
        if (katFilter !== 'semua' && String(katItem).toLowerCase() !== String(katFilter).toLowerCase()) {
            return false;
        }

        const stokNum = Number(item.stok) || 0;
        if (filterStokAktif === 'low') return stokNum > 0 && stokNum <= 5;
        if (filterStokAktif === 'empty') return stokNum <= 0;
        return true;
    });

    if (hasilCari.length === 0) {
        const colSpan = isAdmin ? 7 : 6;
        tbody.innerHTML = `
            <tr>
                <td colspan="${colSpan}">
                    <div class="empty-state" style="padding: 30px 12px;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/></svg>
                        <strong>Barang tidak ditemukan</strong>
                        <span>Belum ada data stok atau coba kata kunci / kategori lain.</span>
                    </div>
                </td>
            </tr>`;
    } else {
        hasilCari.forEach((item) => {
            const stokNum = Number(item.stok) || 0;
            const hargaJual = Number(item.harga) || 0;
            const hargaModal = Number(item.hargaModal) || 0;
            const katLabel = item.kategori || 'Sparepart';
            const badgeClass = stokNum <= 0 ? 'danger' : (stokNum <= 5 ? 'amber' : 'emerald');
            const badgeLabel = stokNum <= 0 ? 'Habis' : `${stokNum} unit`;

            // Harga Modal HANYA dirender jika Admin (kasir/tamu tidak pernah menerima nilainya di DOM)
            let modalCellHTML = '';
            if (isAdmin) {
                if (hargaModal > 0) {
                    const margin = hargaJual - hargaModal;
                    const marginText = margin >= 0
                        ? `<span class="margin-hint">Laba +Rp ${margin.toLocaleString('id-ID')}</span>`
                        : `<span class="margin-hint minus">Rugi Rp ${Math.abs(margin).toLocaleString('id-ID')}</span>`;
                    modalCellHTML = `<td class="col-modal tabular-nums" style="color: var(--slate-600); font-weight: 500;">Rp ${hargaModal.toLocaleString('id-ID')}${marginText}</td>`;
                } else {
                    modalCellHTML = `<td class="col-modal" style="color: var(--slate-400); font-size: 12px;">Belum diisi</td>`;
                }
            }

            tbody.innerHTML += `
                <tr>
                    <td><span class="mono" style="color: var(--slate-400); font-size: 12px;">#${item.id}</span></td>
                    <td><strong style="color: var(--slate-900);">${item.nama}</strong></td>
                    <td><span class="badge-pill slate">${katLabel}</span></td>
                    ${modalCellHTML}
                    <td class="tabular-nums" style="font-weight: 700; color: var(--primary);">Rp ${hargaJual.toLocaleString('id-ID')}</td>
                    <td><span class="badge-pill ${badgeClass}">${badgeLabel}</span></td>
                    <td>
                        <div class="action-links">
                            <button type="button" class="action-btn edit" onclick="editStok(${item.id})">Edit</button>
                            <button type="button" class="action-btn delete" onclick="hapusStok(${item.id})">Hapus</button>
                        </div>
                    </td>
                </tr>
            `;
        });
    }

    if (typeof renderKatalog === 'function') {
        const kwKatalog = document.getElementById('search-item')?.value || '';
        renderKatalog(kwKatalog);
    }
}

document.getElementById('search-stok')?.addEventListener('input', function(e) {
    renderStok(e.target.value);
});

// Import Excel / CSV — mendukung 3 kolom (Nama | Harga Jual | Stok) atau 5 kolom (+ Harga Modal | Kategori)
function parseAngkaExcel(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val) : NaN;
    const cleaned = String(val ?? '').replace(/[^0-9-]/g, '');
    if (!cleaned || cleaned === '-') return NaN;
    const num = parseInt(cleaned, 10);
    return Number.isNaN(num) ? NaN : num;
}

function normalisasiKunciBarang(str) {
    return String(str ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

function importCSV(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const namaSheetPertama = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[namaSheetPertama];
            const baris = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

            let jumlahBaru = 0;
            let jumlahUpdate = 0;
            let maxId = dataStok.length > 0
                ? Math.max(...dataStok.map(s => Number(s.id) || 0))
                : 0;

            const isAdmin = isRoleAdminAktif();

            for (let i = 0; i < baris.length; i++) {
                const kolom = baris[i];
                if (!kolom || kolom.length < 3) continue;

                const col0 = String(kolom[0] ?? '').trim();
                const col1 = String(kolom[1] ?? '').trim();
                const col2 = String(kolom[2] ?? '').trim();
                const col4 = String(kolom[4] ?? '').trim();

                const isHeader =
                    /^(kode|id|nama|barang)$/i.test(col0) &&
                    /^(nama|barang|harga|kategori)$/i.test(col1);
                if (isHeader) continue;

                let kodeBarang = '';
                let nama = '';
                let kategori = 'Sparepart';
                let hargaModal = 0;
                let harga = NaN;
                let stok = NaN;

                const looksLike6Cols =
                    kolom.length >= 6 &&
                    col1 !== '' &&
                    !Number.isNaN(parseAngkaExcel(kolom[4])) &&
                    !Number.isNaN(parseAngkaExcel(kolom[5]));

                if (looksLike6Cols) {
                    kodeBarang = col0;
                    nama = col1;
                    kategori = col2 || 'Sparepart';
                    hargaModal = Math.max(0, parseAngkaExcel(kolom[3]) || 0);
                    harga = parseAngkaExcel(kolom[4]);
                    stok = parseAngkaExcel(kolom[5]);
                } else {
                    nama = col0;
                    harga = parseAngkaExcel(kolom[1]);
                    stok = parseAngkaExcel(kolom[2]);

                    const rawModal = parseAngkaExcel(kolom[3]);
                    hargaModal = Number.isNaN(rawModal) ? 0 : Math.max(0, rawModal);
                    kategori = col4 || 'Sparepart';
                }

                if (!nama || Number.isNaN(harga) || Number.isNaN(stok)) continue;

                const kodeKey = kodeBarang ? normalisasiKunciBarang(kodeBarang) : '';
                const namaKey = normalisasiKunciBarang(nama);

                // Cari barang yang sudah ada (prioritas kode, lalu nama)
                const existing = dataStok.find(item => {
                    const itemKode = item.kode ? normalisasiKunciBarang(item.kode) : '';
                    const itemNama = item.nama ? normalisasiKunciBarang(item.nama) : '';
                    return (kodeKey && itemKode === kodeKey) || (namaKey && itemNama === namaKey);
                });

                if (existing) {
                    // Opsi aman: tambah stok (kalau mau ditimpa total, ganti jadi existing.stok = stok)
                    existing.stok = (Number(existing.stok) || 0) + stok;
                    existing.harga = harga;
                    existing.kategori = kategori || existing.kategori || 'Sparepart';
                    if (kodeBarang) existing.kode = kodeBarang;
                    if (isAdmin && hargaModal > 0) existing.hargaModal = hargaModal;

                    if (typeof simpanDokumenFirestore === 'function') {
                        simpanDokumenFirestore('pos_stok', existing);
                    }
                    jumlahUpdate++;
                } else {
                    maxId++;
                    const barangBaru = {
                        id: maxId,
                        kode: kodeBarang || `BRG-${String(maxId).padStart(3, '0')}`,
                        nama,
                        kategori,
                        hargaModal: isAdmin ? hargaModal : 0,
                        harga,
                        stok
                    };

                    dataStok.push(barangBaru);
                    if (typeof simpanDokumenFirestore === 'function') {
                        simpanDokumenFirestore('pos_stok', barangBaru);
                    }
                    jumlahBaru++;
                }
            }

            const totalDiproses = jumlahBaru + jumlahUpdate;
            if (totalDiproses > 0) {
                simpanStokKeMemori();
                renderStok();
                if (typeof showToast === 'function') {
                    showToast(
                        `Import selesai: ${jumlahBaru} baru, ${jumlahUpdate} di-update.`,
                        'success'
                    );
                }
            } else if (typeof showToast === 'function') {
                showToast('Format: Kode | Nama | Kategori | Harga Modal | Harga Jual | Stok.', 'warning', 4500);
            }
        } catch (err) {
            console.error('Error import file:', err);
            if (typeof showToast === 'function') {
                showToast('Format file tidak valid. Gunakan .xlsx, .xls, atau .csv.', 'error');
            }
        }

        event.target.value = '';
    };

    reader.readAsArrayBuffer(file);
}

function updatePreviewMarginBarang() {
    const el = document.getElementById('preview-margin-barang');
    if (!el) return;
    if (!isRoleAdminAktif()) {
        el.style.display = 'none';
        return;
    }

    const modal = parseInt(document.getElementById('modal-harga-modal-barang')?.value || '0', 10) || 0;
    const jual = parseInt(document.getElementById('modal-harga-barang')?.value || '0', 10) || 0;
    if (modal <= 0 || jual <= 0) {
        el.style.display = 'none';
        return;
    }

    const margin = jual - modal;
    const pct = Math.round((margin / modal) * 100);
    el.style.display = 'block';
    if (margin >= 0) {
        el.style.color = 'var(--emerald)';
        el.textContent = `Estimasi laba per unit: +Rp ${margin.toLocaleString('id-ID')} (${pct}%)`;
    } else {
        el.style.color = 'var(--danger)';
        el.textContent = `Perhatian: Harga jual di bawah modal (-Rp ${Math.abs(margin).toLocaleString('id-ID')})`;
    }
}

function bukaFormStok() {
    idStokDiedit = null;
    isiDropdownKategoriStok();
    document.getElementById('modal-stok-title').innerText = "Tambah Stok Barang Baru";
    document.getElementById('btn-simpan-stok').innerText = "Simpan Barang";
    document.getElementById('btn-simpan-stok').className = "btn-primary";
    document.getElementById('modal-nama-barang').value = '';
    const elModal = document.getElementById('modal-harga-modal-barang');
    if (elModal) elModal.value = '';
    document.getElementById('modal-harga-barang').value = '';
    document.getElementById('modal-stok-barang').value = '';
    updatePreviewMarginBarang();
    document.getElementById('modal-stok').classList.add('show');
}

function editStok(id) {
    const item = dataStok.find(s => Number(s.id) === Number(id));
    if (!item) return;
    isiDropdownKategoriStok();
    idStokDiedit = item.id;
    document.getElementById('modal-nama-barang').value = item.nama;
    const katEl = document.getElementById('modal-kategori-barang');
    if (katEl) {
        const val = item.kategori || 'Sparepart';
        if (![...katEl.options].some(o => o.value === val)) {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = val;
            katEl.appendChild(opt);
        }
        katEl.value = val;
    }
    const elModal = document.getElementById('modal-harga-modal-barang');
    if (elModal) elModal.value = item.hargaModal || '';
    document.getElementById('modal-harga-barang').value = item.harga;
    document.getElementById('modal-stok-barang').value = item.stok;
    document.getElementById('modal-stok-title').innerText = "Edit Data Stok Barang";
    document.getElementById('btn-simpan-stok').innerText = "Update Barang";
    document.getElementById('btn-simpan-stok').className = "btn-success";
    updatePreviewMarginBarang();
    document.getElementById('modal-stok').classList.add('show');
}

function tutupFormStok() {
    document.getElementById('modal-stok').classList.remove('show');
    document.getElementById('modal-nama-barang').value = '';
    const elModal = document.getElementById('modal-harga-modal-barang');
    if (elModal) elModal.value = '';
    document.getElementById('modal-harga-barang').value = '';
    document.getElementById('modal-stok-barang').value = '';
    idStokDiedit = null;
}

function simpanStok() {
    const nama = document.getElementById('modal-nama-barang').value.trim();
    const kategori = document.getElementById('modal-kategori-barang')?.value || 'Sparepart';
    const hargaModalInput = parseInt(document.getElementById('modal-harga-modal-barang')?.value || '0', 10) || 0;
    const harga = parseInt(document.getElementById('modal-harga-barang').value, 10);
    const stok = parseInt(document.getElementById('modal-stok-barang').value, 10);

    if (!nama || isNaN(harga) || isNaN(stok)) {
        if (typeof showToast === 'function') showToast('Nama, Harga Jual, dan Stok wajib diisi dengan benar!', 'warning');
        return;
    }

    let itemTersimpan = null;
    const isEdit = idStokDiedit !== null;

    if (isEdit) {
        const item = dataStok.find(s => Number(s.id) === Number(idStokDiedit));
        if (item) {
            item.nama = nama;
            item.kategori = kategori;
            if (isRoleAdminAktif()) item.hargaModal = Math.max(0, hargaModalInput);
            item.harga = harga;
            item.stok = stok;
            itemTersimpan = item;
        }
    } else {
        const newId = dataStok.length > 0 ? Math.max(...dataStok.map(s => Number(s.id))) + 1 : 1;
        itemTersimpan = {
            id: newId,
            nama,
            kategori,
            hargaModal: isRoleAdminAktif() ? Math.max(0, hargaModalInput) : 0,
            harga,
            stok
        };
        dataStok.push(itemTersimpan);
    }

    simpanStokKeMemori();
    if (typeof simpanDokumenFirestore === 'function' && itemTersimpan) {
        simpanDokumenFirestore('pos_stok', itemTersimpan);
    }

    document.getElementById('search-stok').value = '';
    renderStok();
    if (typeof renderKategoriMaster === 'function') renderKategoriMaster();
    tutupFormStok();
    if (typeof showToast === 'function') {
        showToast(isEdit ? 'Data barang berhasil diperbarui.' : 'Barang baru berhasil ditambahkan.', 'success');
    }
}

function hapusStok(id) {
    tampilkanKonfirmasi('Yakin ingin menghapus barang ini dari inventaris?', function() {
        dataStok = dataStok.filter(item => Number(item.id) !== Number(id));
        simpanStokKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_stok', id);
        }
        const keyword = document.getElementById('search-stok')?.value || '';
        renderStok(keyword);
        if (typeof renderKategoriMaster === 'function') renderKategoriMaster();
        if (typeof showToast === 'function') showToast('Barang berhasil dihapus.', 'info');
    });
}

window.addEventListener('load', () => {
    isiDropdownKategoriStok();
});

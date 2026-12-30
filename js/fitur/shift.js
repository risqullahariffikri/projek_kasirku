// js/fitur/shift.js — Manajemen Shift Kasir, Kas Keluar Laci & Laporan Tutup Kas

let dataShiftAktif = JSON.parse(localStorage.getItem('pos_shift_aktif')) || null;
let dataRiwayatShift = JSON.parse(localStorage.getItem('pos_riwayat_shift')) || [];

function simpanShiftKeMemori() {
    if (dataShiftAktif) {
        localStorage.setItem('pos_shift_aktif', JSON.stringify(dataShiftAktif));
    } else {
        localStorage.removeItem('pos_shift_aktif');
    }
    localStorage.setItem('pos_riwayat_shift', JSON.stringify(dataRiwayatShift));
}

function updateShiftHeaderUI() {
    const pill = document.getElementById('btn-shift-pill');
    const dot = document.getElementById('shift-status-dot');
    const txt = document.getElementById('shift-status-text');
    if (!pill || !dot || !txt) return;

    const aktif = !!(dataShiftAktif && dataShiftAktif.status === 'open');
    dot.classList.toggle('online', aktif);
    dot.classList.toggle('offline', !aktif);
    txt.textContent = aktif ? 'Shift Aktif' : 'Buka Shift';
    pill.classList.toggle('shift-open', aktif);
}

function hitungRingkasanShift(shift) {
    if (!shift) {
        return {
            trxCount: 0,
            tunaiPenjualan: 0,
            nonTunaiPenjualan: 0,
            pelunasanTunai: 0,
            totalKasKeluar: 0,
            uangSeharusnya: 0
        };
    }

    const mulaiMs = Number(shift.bukaAtMs) || 0;
    const selesaiMs = Number(shift.tutupAtMs) || Date.now();
    const listTrx = (typeof dataRiwayat !== 'undefined' && Array.isArray(dataRiwayat))
        ? dataRiwayat
        : (JSON.parse(localStorage.getItem('pos_riwayat') || '[]'));

    let trxCount = 0;
    let tunaiPenjualan = 0;
    let nonTunaiPenjualan = 0;
    let pelunasanTunai = 0;

    listTrx.forEach(trx => {
        const trxMs = Number(trx.id) || 0;
        if (trxMs >= mulaiMs && trxMs <= selesaiMs) {
            trxCount++;
            const metode = String(trx.metode || 'Cash').toLowerCase();
            // Uang masuk saat transaksi awal = uangDiterima - kembalian (atau dp jika belum lunas)
            let masukAwal = Number(trx.total) || 0;
            if (trx.statusBayar === 'belum_lunas') {
                masukAwal = Number(trx.dp) || 0;
            } else if (trx.pelunasanAtMs && trx.pelunasanAtMs > trxMs) {
                // Jika awalnya DP lalu dilunasi kemudian, pisahkan DP & pelunasan
                masukAwal = Number(trx.dp) || 0;
            }

            if (metode === 'cash') {
                tunaiPenjualan += masukAwal;
            } else {
                nonTunaiPenjualan += masukAwal;
            }
        }

        // Cek jika ada pelunasan piutang yang terjadi di dalam rentang shift ini
        if (trx.pelunasanAtMs && trx.pelunasanAtMs >= mulaiMs && trx.pelunasanAtMs <= selesaiMs && trx.pelunasanAtMs !== Number(trx.id)) {
            const sisa = Number(trx.pelunasanNominal) || 0;
            const mPel = String(trx.pelunasanMetode || 'Cash').toLowerCase();
            if (mPel === 'cash') {
                pelunasanTunai += sisa;
            } else {
                nonTunaiPenjualan += sisa;
            }
        }
    });

    const pengeluaranList = Array.isArray(shift.kasKeluar) ? shift.kasKeluar : [];
    const totalKasKeluar = pengeluaranList.reduce((sum, item) => sum + (Number(item.nominal) || 0), 0);
    const modalAwal = Number(shift.modalAwal) || 0;
    const uangSeharusnya = modalAwal + tunaiPenjualan + pelunasanTunai - totalKasKeluar;

    return {
        trxCount,
        tunaiPenjualan,
        nonTunaiPenjualan,
        pelunasanTunai,
        totalKasKeluar,
        uangSeharusnya
    };
}

function bukaModalShift() {
    updateShiftHeaderUI();
    renderIsiModalShift();
    document.getElementById('modal-shift')?.classList.add('show');
}

function tutupModalShift() {
    document.getElementById('modal-shift')?.classList.remove('show');
}

function renderIsiModalShift() {
    const viewBuka = document.getElementById('shift-view-buka');
    const viewAktif = document.getElementById('shift-view-aktif');
    if (!viewBuka || !viewAktif) return;

    const isOpen = !!(dataShiftAktif && dataShiftAktif.status === 'open');
    viewBuka.style.display = isOpen ? 'none' : 'block';
    viewAktif.style.display = isOpen ? 'block' : 'none';

    if (isOpen) {
        const ring = hitungRingkasanShift(dataShiftAktif);
        const setTxt = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        setTxt('shift-info-kasir', dataShiftAktif.kasir || 'Admin');
        setTxt('shift-info-waktu', dataShiftAktif.bukaTanggal || '-');
        setTxt('shift-sum-modal', 'Rp ' + (Number(dataShiftAktif.modalAwal) || 0).toLocaleString('id-ID'));
        setTxt('shift-sum-tunai', 'Rp ' + ring.tunaiPenjualan.toLocaleString('id-ID'));
        setTxt('shift-sum-pelunasan', 'Rp ' + ring.pelunasanTunai.toLocaleString('id-ID'));
        setTxt('shift-sum-nontunai', 'Rp ' + ring.nonTunaiPenjualan.toLocaleString('id-ID'));
        setTxt('shift-sum-keluar', '-Rp ' + ring.totalKasKeluar.toLocaleString('id-ID'));
        setTxt('shift-sum-seharusnya', 'Rp ' + ring.uangSeharusnya.toLocaleString('id-ID'));
        setTxt('shift-sum-trx', `${ring.trxCount} transaksi`);

        const inputAktual = document.getElementById('shift-uang-aktual');
        if (inputAktual && inputAktual.value === '') {
            inputAktual.value = ring.uangSeharusnya;
        }
        hitungSelisihShift();
        renderListKasKeluar();
    }

    renderRiwayatShiftMini();
}

function bukaShiftKasir() {
    const modalAwal = Math.max(0, parseInt(document.getElementById('shift-modal-awal')?.value || '0', 10) || 0);
    const catatan = (document.getElementById('shift-catatan-buka')?.value || '').trim();
    const kasir = (typeof currentUser !== 'undefined' && currentUser) ? currentUser.name : 'Admin';
    const now = new Date();
    const fmt = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}.${now.getMinutes().toString().padStart(2, '0')}`;

    dataShiftAktif = {
        id: Date.now(),
        status: 'open',
        kasir: kasir,
        modalAwal: modalAwal,
        catatanBuka: catatan,
        bukaAtMs: Date.now(),
        bukaTanggal: fmt,
        kasKeluar: []
    };

    simpanShiftKeMemori();
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('shift_aktif').set(dataShiftAktif)
            .catch(err => console.error('Gagal simpan shift aktif:', err));
    }

    const inputModal = document.getElementById('shift-modal-awal');
    const inputCat = document.getElementById('shift-catatan-buka');
    if (inputModal) inputModal.value = '';
    if (inputCat) inputCat.value = '';

    updateShiftHeaderUI();
    renderIsiModalShift();
    if (typeof showToast === 'function') {
        showToast(`Shift dibuka dengan modal awal Rp ${modalAwal.toLocaleString('id-ID')}.`, 'success');
    }
}

function tambahKasKeluarShift() {
    if (!dataShiftAktif || dataShiftAktif.status !== 'open') return;
    const ketEl = document.getElementById('shift-keluar-ket');
    const nomEl = document.getElementById('shift-keluar-nom');
    const ket = (ketEl?.value || '').trim();
    const nominal = parseInt(nomEl?.value || '0', 10);

    if (!ket || isNaN(nominal) || nominal <= 0) {
        return showToast?.('Isi keterangan dan nominal pengeluaran kas yang valid!', 'warning');
    }

    if (!Array.isArray(dataShiftAktif.kasKeluar)) dataShiftAktif.kasKeluar = [];
    const now = new Date();
    const jam = `${now.getHours().toString().padStart(2, '0')}.${now.getMinutes().toString().padStart(2, '0')}`;
    dataShiftAktif.kasKeluar.push({
        id: Date.now(),
        ket,
        nominal,
        jam
    });

    simpanShiftKeMemori();
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('shift_aktif').set(dataShiftAktif)
            .catch(err => console.error('Gagal update kas keluar:', err));
    }

    if (ketEl) ketEl.value = '';
    if (nomEl) nomEl.value = '';

    const inputAktual = document.getElementById('shift-uang-aktual');
    if (inputAktual) inputAktual.value = '';
    renderIsiModalShift();
    if (typeof showToast === 'function') showToast(`Kas keluar "${ket}" dicatat.`, 'info');
}

function hapusKasKeluarShift(id) {
    if (!dataShiftAktif || !Array.isArray(dataShiftAktif.kasKeluar)) return;
    dataShiftAktif.kasKeluar = dataShiftAktif.kasKeluar.filter(k => String(k.id) !== String(id));
    simpanShiftKeMemori();
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('shift_aktif').set(dataShiftAktif)
            .catch(err => console.error('Gagal hapus kas keluar:', err));
    }
    const inputAktual = document.getElementById('shift-uang-aktual');
    if (inputAktual) inputAktual.value = '';
    renderIsiModalShift();
}

function renderListKasKeluar() {
    const wrap = document.getElementById('shift-keluar-list');
    if (!wrap) return;
    const list = (dataShiftAktif && Array.isArray(dataShiftAktif.kasKeluar)) ? dataShiftAktif.kasKeluar : [];

    if (list.length === 0) {
        wrap.innerHTML = `<div style="font-size:12px; color:var(--slate-400); text-align:center; padding:8px 0;">Belum ada pengeluaran kas laci.</div>`;
        return;
    }

    wrap.innerHTML = list.map(k => `
        <div class="shift-expense-row">
            <div>
                <strong>${k.ket}</strong>
                <small>${k.jam || ''}</small>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
                <span class="mono" style="font-weight:700; color:var(--danger-hover);">-Rp ${Number(k.nominal).toLocaleString('id-ID')}</span>
                <button type="button" class="btn-remove-item" onclick="hapusKasKeluarShift(${k.id})" title="Hapus">×</button>
            </div>
        </div>
    `).join('');
}

function hitungSelisihShift() {
    const bar = document.getElementById('shift-selisih-bar');
    const lbl = document.getElementById('shift-selisih-label');
    const valEl = document.getElementById('shift-selisih-nilai');
    if (!bar || !lbl || !valEl || !dataShiftAktif) return;

    const ring = hitungRingkasanShift(dataShiftAktif);
    const aktual = Number(document.getElementById('shift-uang-aktual')?.value || 0);
    const selisih = aktual - ring.uangSeharusnya;

    bar.classList.remove('kurang', 'lebih');
    if (selisih === 0) {
        lbl.textContent = 'Selisih Kas (Pas)';
        valEl.textContent = 'Rp 0';
    } else if (selisih > 0) {
        bar.classList.add('lebih');
        lbl.textContent = 'Selisih Kas (Lebih)';
        valEl.textContent = '+Rp ' + selisih.toLocaleString('id-ID');
    } else {
        bar.classList.add('kurang');
        lbl.textContent = 'Selisih Kas (Kurang)';
        valEl.textContent = '-Rp ' + Math.abs(selisih).toLocaleString('id-ID');
    }
}

function tutupShiftKasir(cetak = true) {
    if (!dataShiftAktif || dataShiftAktif.status !== 'open') return;
    const aktual = Math.max(0, Number(document.getElementById('shift-uang-aktual')?.value || 0));
    const now = new Date();
    const fmt = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}.${now.getMinutes().toString().padStart(2, '0')}`;

    const shiftFinal = {
        ...dataShiftAktif,
        status: 'closed',
        tutupAtMs: Date.now(),
        tutupTanggal: fmt
    };
    const ring = hitungRingkasanShift(shiftFinal);
    shiftFinal.ringkasan = ring;
    shiftFinal.uangAktual = aktual;
    shiftFinal.selisih = aktual - ring.uangSeharusnya;

    dataRiwayatShift.unshift(shiftFinal);
    if (dataRiwayatShift.length > 50) dataRiwayatShift = dataRiwayatShift.slice(0, 50);
    dataShiftAktif = null;

    simpanShiftKeMemori();
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_shift', shiftFinal);
    }
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('shift_aktif').delete()
            .catch(err => console.error('Gagal clear shift aktif:', err));
    }

    updateShiftHeaderUI();
    renderIsiModalShift();
    if (cetak) cetakLaporanShift(shiftFinal);
    if (typeof showToast === 'function') {
        showToast('Shift berhasil ditutup dan laporan tersimpan.', 'success', 4200);
    }
}

function cetakLaporanShift(shift) {
    if (!shift) return;
    const toko = (typeof ambilInfoToko === 'function') ? ambilInfoToko() : { nama: 'BENGKEL MOTOR TRISNO', alamat: '', telp: '' };
    const ring = shift.ringkasan || hitungRingkasanShift(shift);
    const selisih = Number(shift.selisih ?? ((shift.uangAktual || 0) - ring.uangSeharusnya));
    const labelSelisih = selisih === 0 ? 'PAS' : (selisih > 0 ? `+Rp ${selisih.toLocaleString('id-ID')}` : `-Rp ${Math.abs(selisih).toLocaleString('id-ID')}`);

    const html = `
        <html>
        <head>
            <title>Laporan Tutup Kas Shift</title>
            <style>
                body { font-family: 'Courier New', Courier, monospace; width: 280px; margin: auto; padding: 16px; font-size: 12.5px; }
                h2 { text-align: center; margin-bottom: 4px; font-size: 15px; }
                p { text-align: center; margin-top: 0; font-size: 11px; }
                hr { border-top: 1px dashed #000; }
                .flex { display: flex; justify-content: space-between; margin: 3px 0; }
                .bold { font-weight: bold; }
            </style>
        </head>
        <body>
            <h2>${toko.nama}</h2>
            <p>LAPORAN TUTUP KAS (SHIFT)</p>
            <hr>
            <div class="flex"><span>Kasir:</span><span>${shift.kasir}</span></div>
            <div class="flex"><span>Buka:</span><span>${shift.bukaTanggal}</span></div>
            <div class="flex"><span>Tutup:</span><span>${shift.tutupTanggal || '-'}</span></div>
            <div class="flex"><span>Jml Trx:</span><span>${ring.trxCount} nota</span></div>
            <hr>
            <div class="flex"><span>Modal Awal:</span><span>Rp ${Number(shift.modalAwal || 0).toLocaleString('id-ID')}</span></div>
            <div class="flex"><span>Penjualan Tunai:</span><span>Rp ${ring.tunaiPenjualan.toLocaleString('id-ID')}</span></div>
            <div class="flex"><span>Pelunasan Tunai:</span><span>Rp ${ring.pelunasanTunai.toLocaleString('id-ID')}</span></div>
            <div class="flex"><span>Non-Tunai (Bank/QR):</span><span>Rp ${ring.nonTunaiPenjualan.toLocaleString('id-ID')}</span></div>
            <div class="flex"><span>Kas Keluar:</span><span>-Rp ${ring.totalKasKeluar.toLocaleString('id-ID')}</span></div>
            <hr>
            <div class="flex bold"><span>Kas Sistem:</span><span>Rp ${ring.uangSeharusnya.toLocaleString('id-ID')}</span></div>
            <div class="flex bold"><span>Uang Fisik:</span><span>Rp ${Number(shift.uangAktual || 0).toLocaleString('id-ID')}</span></div>
            <div class="flex bold"><span>Selisih:</span><span>${labelSelisih}</span></div>
            <hr>
            <p style="margin-top: 10px;">Dicetak otomatis oleh Kasirku</p>
            <script>window.onload = function() { window.print(); window.close(); }<\/script>
        </body>
        </html>
    `;

    const w = window.open('', '_blank', 'width=400,height=600');
    if (w) {
        w.document.write(html);
        w.document.close();
    }
}

function cetakShiftDariRiwayat(id) {
    const s = dataRiwayatShift.find(x => String(x.id) === String(id));
    if (s) cetakLaporanShift(s);
}

function renderRiwayatShiftMini() {
    const container = document.getElementById('shift-history-list');
    if (!container) return;

    if (dataRiwayatShift.length === 0) {
        container.innerHTML = `<div style="font-size:12px; color:var(--slate-400); text-align:center; padding:12px 0;">Belum ada riwayat tutup shift.</div>`;
        return;
    }

    container.innerHTML = dataRiwayatShift.slice(0, 5).map(s => {
        const sel = Number(s.selisih || 0);
        const selBadge = sel === 0
            ? `<span class="badge-pill emerald">Pas</span>`
            : (sel > 0 ? `<span class="badge-pill blue">+Rp ${sel.toLocaleString('id-ID')}</span>` : `<span class="badge-pill danger">-Rp ${Math.abs(sel).toLocaleString('id-ID')}</span>`);
        return `
            <div class="shift-history-row">
                <div>
                    <strong>${s.kasir || 'Admin'}</strong> · <small>${s.tutupTanggal || s.bukaTanggal}</small>
                    <div style="font-size:11.5px; color:var(--slate-500);">Fisik: <strong>Rp ${Number(s.uangAktual || 0).toLocaleString('id-ID')}</strong></div>
                </div>
                <div style="display:flex; align-items:center; gap:6px;">
                    ${selBadge}
                    <button type="button" class="btn-copy-mini" onclick="cetakShiftDariRiwayat(${s.id})">Cetak</button>
                </div>
            </div>
        `;
    }).join('');
}

window.addEventListener('load', () => {
    updateShiftHeaderUI();
});

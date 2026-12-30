// js/fitur/riwayat.js

let dataRiwayat = JSON.parse(localStorage.getItem('pos_riwayat')) || [];
let idRiwayatDiedit = null;
let idRiwayatLunasi = null;

function simpanRiwayatKeMemori() {
    localStorage.setItem('pos_riwayat', JSON.stringify(dataRiwayat));
}

function parseTanggal(strDate) {
    if (!strDate) return new Date(0);
    const parts = String(strDate).split(' ');
    const tanggalPart = (parts[0] || '').split('/');
    if (tanggalPart.length < 3) return new Date(0);
    return new Date(Number(tanggalPart[2]), Number(tanggalPart[1]) - 1, Number(tanggalPart[0]));
}

function normalisasiMetode(metode = '') {
    const m = metode.toLowerCase();
    if (m.includes('debit')) return 'Debit';
    if (m.includes('qris')) return 'QRIS';
    return 'Cash';
}

function filterDataRiwayat(filterValue) {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);

    return dataRiwayat.filter(trx => {
        if (filterValue === 'semua') return true;
        const trxDate = parseTanggal(trx.tanggal);

        if (filterValue === 'hari_ini') {
            return trxDate.getTime() === hariIni.getTime();
        }
        if (filterValue === 'minggu_ini') {
            const selisihHari = (hariIni - trxDate) / (1000 * 60 * 60 * 24);
            return selisihHari >= 0 && selisihHari <= 7;
        }
        if (filterValue === 'bulan_ini') {
            return trxDate.getMonth() === hariIni.getMonth() &&
                   trxDate.getFullYear() === hariIni.getFullYear();
        }
        return true;
    });
}

function updateKPIRiwayat(dataFiltered) {
    const elCount = document.getElementById('kpi-riwayat-count');
    const elOmzet = document.getElementById('kpi-riwayat-omzet');
    const elAvg = document.getElementById('kpi-riwayat-avg');
    const elPiutang = document.getElementById('kpi-riwayat-piutang');

    const count = dataFiltered.length;
    const totalOmzet = dataFiltered.reduce((sum, trx) => sum + (Number(trx.total) || 0), 0);
    const avg = count > 0 ? Math.round(totalOmzet / count) : 0;
    const totalPiutang = dataRiwayat
        .filter(trx => trx.statusBayar === 'belum_lunas')
        .reduce((sum, trx) => sum + (Number(trx.sisaPiutang) || 0), 0);

    if (elCount) elCount.textContent = count.toLocaleString('id-ID');
    if (elOmzet) elOmzet.textContent = 'Rp ' + totalOmzet.toLocaleString('id-ID');
    if (elAvg) elAvg.textContent = 'Rp ' + avg.toLocaleString('id-ID');
    if (elPiutang) elPiutang.textContent = 'Rp ' + totalPiutang.toLocaleString('id-ID');
}

function tambahRiwayat(pelanggan, metode, itemsBeli, total, kasir = '', meta = {}) {
    const now = new Date();
    const formatWaktu = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}.${now.getMinutes().toString().padStart(2, '0')}.${now.getSeconds().toString().padStart(2, '0')}`;
    const metodeSingkat = normalisasiMetode(metode);
    const namaKasir = kasir || ((typeof currentUser !== 'undefined' && currentUser) ? currentUser.name : 'Admin');

    const trxBaru = {
        id: Date.now(),
        tanggal: formatWaktu,
        pelanggan: pelanggan,
        pelangganId: meta.pelangganId || null,
        pelangganTelp: meta.pelangganTelp || '',
        kasir: namaKasir,
        metode: metodeSingkat,
        items: itemsBeli.map(item => ({ ...item })),
        subtotal: meta.subtotal ?? total,
        diskon: meta.diskon || 0,
        poinDipakai: meta.poinDipakai || 0,
        potonganPoin: meta.potonganPoin || 0,
        pajak: meta.pajak || 0,
        pajakPersen: meta.pajakPersen || 0,
        poinDidapat: meta.poinDidapat || 0,
        poinSaldoAkhir: meta.poinSaldoAkhir,
        mekanik: meta.mekanik || '',
        statusBayar: meta.statusBayar || 'lunas',
        dp: meta.dp ?? total,
        sisaPiutang: meta.sisaPiutang || 0,
        uangDiterima: meta.uangDiterima ?? total,
        kembalian: meta.kembalian || 0,
        total: total,
        detailCustom: null
    };

    dataRiwayat.push(trxBaru);
    simpanRiwayatKeMemori();

    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_riwayat', trxBaru);
    }

    renderRiwayat();
    if (typeof renderDashboard === 'function') renderDashboard();
}

function getRiwayatTersaring() {
    const dropdown = document.getElementById('filter-waktu');
    const statusDrop = document.getElementById('filter-status-bayar');
    const searchEl = document.getElementById('search-riwayat');
    const filterValue = dropdown ? dropdown.value : 'semua';
    const filterStatus = statusDrop ? statusDrop.value : 'semua';
    const keyword = (searchEl ? searchEl.value : '').trim().toLowerCase();

    let dataFiltered = filterDataRiwayat(filterValue);

    if (filterStatus === 'lunas') {
        dataFiltered = dataFiltered.filter(trx => trx.statusBayar !== 'belum_lunas');
    } else if (filterStatus === 'belum_lunas') {
        dataFiltered = dataFiltered.filter(trx => trx.statusBayar === 'belum_lunas');
    }

    if (keyword) {
        dataFiltered = dataFiltered.filter(trx => {
            const idStr = `trx-${trx.id} ${trx.id}`.toLowerCase();
            const pel = String(trx.pelanggan || '').toLowerCase();
            const mek = String(trx.mekanik || '').toLowerCase();
            const kasir = String(trx.kasir || '').toLowerCase();
            const metode = String(trx.metode || '').toLowerCase();
            const tgl = String(trx.tanggal || '').toLowerCase();
            const barang = trx.detailCustom
                ? String(trx.detailCustom).toLowerCase()
                : (trx.items || []).map(i => i.nama || '').join(' ').toLowerCase();
            return idStr.includes(keyword) || pel.includes(keyword) || mek.includes(keyword) ||
                   kasir.includes(keyword) || metode.includes(keyword) || tgl.includes(keyword) ||
                   barang.includes(keyword);
        });
    }

    return dataFiltered;
}

function renderRiwayat() {
    const tbody = document.getElementById('riwayat-list-table');
    const dataFiltered = getRiwayatTersaring();

    updateKPIRiwayat(dataFiltered);
    if (!tbody) return;
    tbody.innerHTML = '';

    if (dataFiltered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state" style="padding: 30px 12px;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        <strong>Belum ada transaksi</strong>
                        <span>Tidak ada riwayat transaksi pada filter yang dipilih.</span>
                    </div>
                </td>
            </tr>`;
        return;
    }

    const riwayatTerbaru = [...dataFiltered].reverse();

    riwayatTerbaru.forEach(trx => {
        const detailBarang = trx.detailCustom
            ? trx.detailCustom.replace(/\n/g, '<br>')
            : (trx.items || []).map(i => `${i.nama} (x${i.qty})`).join('<br>');

        const namaKasir = trx.kasir || 'Admin';
        const metodeClass = trx.metode === 'QRIS' ? 'emerald' : (trx.metode === 'Debit' ? 'blue' : 'slate');
        const isBelum = trx.statusBayar === 'belum_lunas';
        const statusBadge = isBelum
            ? `<span class="badge-pill amber" style="display:inline-flex;">DP · Sisa Rp ${Number(trx.sisaPiutang || 0).toLocaleString('id-ID')}</span>`
            : `<span class="badge-pill emerald">Lunas</span>`;
        const mekanikSub = trx.mekanik ? `<div style="font-size:11px; color:var(--slate-500); margin-top:2px;">Mek: ${trx.mekanik}</div>` : '';
        const lunasiBtn = isBelum ? `<button type="button" class="action-btn approve" onclick="bukaModalLunasi(${trx.id})">Lunasi</button>` : '';

        tbody.innerHTML += `
            <tr>
                <td class="mono" style="color: var(--slate-500); font-size: 12px; white-space: nowrap;">${trx.tanggal}</td>
                <td><strong style="color: var(--slate-900);">${trx.pelanggan}</strong>${mekanikSub}</td>
                <td style="font-size: 13px; line-height: 1.5;">${detailBarang}</td>
                <td class="tabular-nums" style="color: var(--primary); font-weight: 800; white-space: nowrap;">Rp ${Number(trx.total).toLocaleString('id-ID')}</td>
                <td>${statusBadge}</td>
                <td><span class="badge-pill ${metodeClass}">${trx.metode}</span></td>
                <td><span class="badge-pill blue">${namaKasir}</span></td>
                <td>
                    <div class="action-links">
                        ${lunasiBtn}
                        <button type="button" class="action-btn edit" onclick="bukaFormRiwayat(${trx.id})">Detail</button>
                        <button type="button" class="action-btn delete" onclick="hapusRiwayat(${trx.id})">Hapus</button>
                    </div>
                </td>
            </tr>
        `;
    });
}

// ==========================================
// PELUNASAN PIUTANG / SISA DP
// ==========================================
function bukaModalLunasi(id) {
    const trx = dataRiwayat.find(t => Number(t.id) === Number(id));
    if (!trx) return;
    idRiwayatLunasi = trx.id;
    document.getElementById('lunasi-pelanggan').textContent = trx.pelanggan;
    document.getElementById('lunasi-total').textContent = 'Rp ' + Number(trx.total).toLocaleString('id-ID');
    document.getElementById('lunasi-dp').textContent = 'Rp ' + Number(trx.dp || 0).toLocaleString('id-ID');
    document.getElementById('lunasi-sisa').textContent = 'Rp ' + Number(trx.sisaPiutang || 0).toLocaleString('id-ID');
    document.getElementById('lunasi-metode').value = 'Cash';
    document.getElementById('modal-lunasi')?.classList.add('show');
}

function tutupModalLunasi() {
    document.getElementById('modal-lunasi')?.classList.remove('show');
    idRiwayatLunasi = null;
}

function eksekusiLunasi() {
    if (!idRiwayatLunasi) return;
    const trx = dataRiwayat.find(t => Number(t.id) === Number(idRiwayatLunasi));
    if (!trx) return;

    const metodePelunasan = document.getElementById('lunasi-metode')?.value || 'Cash';
    const nominalSisa = Number(trx.sisaPiutang) || 0;

    trx.statusBayar = 'lunas';
    trx.pelunasanNominal = nominalSisa;
    trx.pelunasanMetode = metodePelunasan;
    trx.pelunasanAtMs = Date.now();
    trx.sisaPiutang = 0;

    simpanRiwayatKeMemori();
    if (typeof simpanDokumenFirestore === 'function') {
        simpanDokumenFirestore('pos_riwayat', trx);
    }

    tutupModalLunasi();
    renderRiwayat();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof showToast === 'function') {
        showToast(`Piutang ${trx.pelanggan} (Rp ${nominalSisa.toLocaleString('id-ID')}) ditandai LUNAS via ${metodePelunasan}!`, 'success', 4200);
    }
}

function exportRiwayatCSV() {
    const dropdown = document.getElementById('filter-waktu');
    const filterValue = dropdown ? dropdown.value : 'semua';
    const dataFiltered = getRiwayatTersaring();

    if (dataFiltered.length === 0) {
        if (typeof showToast === 'function') showToast('Tidak ada data untuk diekspor pada filter ini.', 'warning');
        return;
    }

    let csvContent = "ID Transaksi,Waktu,Pelanggan,Mekanik,Kasir,Status,Metode Pembayaran,Total (Rp),DP (Rp),Sisa Piutang (Rp),Rincian Barang\n";

    dataFiltered.forEach(trx => {
        const pelangganAman = String(trx.pelanggan || '').replace(/"/g, '""');
        const mekanikAman = String(trx.mekanik || '').replace(/"/g, '""');
        const kasirAman = String(trx.kasir || 'Admin').replace(/"/g, '""');
        const statusLabel = trx.statusBayar === 'belum_lunas' ? 'Belum Lunas (DP)' : 'Lunas';
        const rincian = (trx.detailCustom
            ? trx.detailCustom.replace(/\n/g, ' | ')
            : (trx.items || []).map(i => `${i.nama} (x${i.qty})`).join(' | ')
        ).replace(/"/g, '""');

        csvContent += `${trx.id},${trx.tanggal},"${pelangganAman}","${mekanikAman}","${kasirAman}","${statusLabel}",${trx.metode},${trx.total},${trx.dp ?? trx.total},${trx.sisaPiutang || 0},"${rincian}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Data_Penjualan_${filterValue}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    if (typeof showToast === 'function') showToast('File CSV berhasil diunduh.', 'success');
}

function hapusRiwayat(id) {
    tampilkanKonfirmasi('Yakin ingin menghapus riwayat transaksi ini? Stok barang akan dikembalikan.', function() {
        const trx = dataRiwayat.find(t => Number(t.id) === Number(id));

        if (trx && typeof dataStok !== 'undefined') {
            (trx.items || []).forEach(itemBeli => {
                if (itemBeli.isJasa) return;
                const stokItem = dataStok.find(s =>
                    String(s.id) === String(itemBeli.id) || s.nama === itemBeli.nama
                );
                if (stokItem) {
                    stokItem.stok += itemBeli.qty;
                    if (typeof simpanDokumenFirestore === 'function') {
                        simpanDokumenFirestore('pos_stok', stokItem);
                    }
                }
            });
        }

        // Kembalikan/sesuaikan poin pelanggan saat transaksi dihapus (tarik poin didapat & kembalikan poin dipakai)
        if (trx && trx.pelangganId && typeof tambahPoinPelanggan === 'function') {
            const deltaKembali = (Number(trx.poinDipakai) || 0) - (Number(trx.poinDidapat) || 0);
            if (deltaKembali !== 0) {
                tambahPoinPelanggan(trx.pelangganId, deltaKembali);
            }
        }

        dataRiwayat = dataRiwayat.filter(t => Number(t.id) !== Number(id));

        simpanRiwayatKeMemori();
        if (typeof simpanStokKeMemori === 'function') simpanStokKeMemori();
        if (typeof hapusDokumenFirestore === 'function') {
            hapusDokumenFirestore('pos_riwayat', id);
        }

        renderRiwayat();
        if (typeof renderStok === 'function') renderStok();
        if (typeof renderDashboard === 'function') renderDashboard();
        if (typeof showToast === 'function') showToast('Riwayat dihapus & stok barang dikembalikan.', 'info');
    });
}

function bukaFormRiwayat(id) {
    const trx = dataRiwayat.find(t => Number(t.id) === Number(id));
    if (!trx) return;
    idRiwayatDiedit = trx.id;
    document.getElementById('modal-riwayat-pelanggan').value = trx.pelanggan;
    document.getElementById('modal-riwayat-metode').value = normalisasiMetode(trx.metode);

    const teksBarang = trx.detailCustom
        ? trx.detailCustom
        : (trx.items || []).map(i => `${i.nama} (x${i.qty})`).join('\n');
    document.getElementById('modal-riwayat-barang').value = teksBarang;
    document.getElementById('modal-riwayat').classList.add('show');
}

function tutupFormRiwayat() {
    document.getElementById('modal-riwayat').classList.remove('show');
    idRiwayatDiedit = null;
}

function simpanRiwayat() {
    if (!idRiwayatDiedit) return;
    const trx = dataRiwayat.find(t => Number(t.id) === Number(idRiwayatDiedit));
    if (trx) {
        trx.pelanggan = document.getElementById('modal-riwayat-pelanggan').value;
        trx.metode = document.getElementById('modal-riwayat-metode').value;
        trx.detailCustom = document.getElementById('modal-riwayat-barang').value;

        if (typeof simpanDokumenFirestore === 'function') {
            simpanDokumenFirestore('pos_riwayat', trx);
        }
    }

    simpanRiwayatKeMemori();
    renderRiwayat();
    if (typeof renderDashboard === 'function') renderDashboard();
    tutupFormRiwayat();
    if (typeof showToast === 'function') showToast('Data transaksi berhasil diperbarui.', 'success');
}

function printNota() {
    if (!idRiwayatDiedit) return;
    const trx = dataRiwayat.find(t => Number(t.id) === Number(idRiwayatDiedit));
    if (!trx) return;
    if (typeof cetakNotaObj === 'function') {
        cetakNotaObj(trx);
    }
}

function kirimWhatsAppRiwayat() {
    if (!idRiwayatDiedit) return;
    const trx = dataRiwayat.find(t => Number(t.id) === Number(idRiwayatDiedit));
    if (!trx) return;
    if (typeof kirimWhatsAppNota === 'function') {
        kirimWhatsAppNota(trx);
    }
}

document.getElementById('search-riwayat')?.addEventListener('input', function() {
    renderRiwayat();
});

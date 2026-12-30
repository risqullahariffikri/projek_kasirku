// js/fitur/penjualan.js

let keranjang = [];
let totalBelanja = 0;
let subtotalBelanja = 0;
let nominalDiskonBelanja = 0;
let tipeDiskonCart = 'rp';
let poinDipakaiBelanja = 0;
let potonganPoinBelanja = 0;
let nominalPajakBelanja = 0;
let transaksiTerakhirObj = null;
let statusBayarCheckout = 'lunas';
let filterKategoriKatalog = 'semua';

function setFilterKategoriKatalog(kat = 'semua') {
    filterKategoriKatalog = kat;
    renderFilterKategoriKatalog();
    const kw = document.getElementById('search-item')?.value || '';
    renderKatalog(kw);
}

function renderFilterKategoriKatalog() {
    const wrap = document.getElementById('katalog-kategori-pills');
    if (!wrap) return;

    const listKat = (typeof getDaftarNamaKategori === 'function')
        ? getDaftarNamaKategori()
        : ['Sparepart', 'Oli & Cairan', 'Minuman', 'Aksesoris', 'Lainnya'];

    // Jika kategori terpilih baru dihapus di Pengaturan, kembalikan ke Semua
    if (filterKategoriKatalog !== 'semua' && !listKat.some(k => k.toLowerCase() === filterKategoriKatalog.toLowerCase())) {
        filterKategoriKatalog = 'semua';
    }

    const pills = ['semua', ...listKat];
    wrap.innerHTML = pills.map(kat => {
        const isActive = kat.toLowerCase() === filterKategoriKatalog.toLowerCase();
        const label = kat === 'semua' ? 'Semua' : kat;
        const safeKat = kat.replace(/'/g, "\\'");
        return `<button type="button" class="kat-pill-btn ${isActive ? 'active' : ''}" onclick="setFilterKategoriKatalog('${safeKat}')">${label}</button>`;
    }).join('');
}

function setStatusBayarCheckout(status = 'lunas') {
    statusBayarCheckout = status;
    const isDp = status === 'belum_lunas';
    document.getElementById('btn-status-lunas')?.classList.toggle('active', !isDp);
    document.getElementById('btn-status-dp')?.classList.toggle('active', isDp);
    document.getElementById('checkout-dp-box')?.classList.toggle('show', isDp);

    // Sembunyikan panel kembalian tunai saat mode DP agar tidak membingungkan
    const metodeVal = document.getElementById('metode-bayar')?.value || 'cash';
    const pCash = document.getElementById('checkout-panel-cash');
    if (pCash && metodeVal === 'cash') {
        pCash.classList.toggle('show', !isDp);
    }

    if (isDp) {
        hitungSisaPiutangCheckout();
    }
}

function hitungSisaPiutangCheckout() {
    const dpInput = document.getElementById('input-nominal-dp');
    const sisaEl = document.getElementById('checkout-sisa-piutang');
    if (!sisaEl) return;
    const dp = Math.max(0, Math.min(totalBelanja, Number(dpInput?.value || 0)));
    const sisa = Math.max(0, totalBelanja - dp);
    sisaEl.textContent = 'Rp ' + sisa.toLocaleString('id-ID');
}

function ambilInfoToko() {
    if (typeof dataToko !== 'undefined' && dataToko) return dataToko;
    return JSON.parse(localStorage.getItem('pos_toko')) || {
        nama: "BENGKEL MOTOR TRISNO",
        telp: "0858-8265-7403",
        alamat: "Jl. H. Salim kelapa dua, Depok",
        pesan: "Terima Kasih Atas Kunjungan Anda!"
    };
}

function ambilConfigPoin() {
    if (typeof dataPoin !== 'undefined' && dataPoin) return dataPoin;
    return JSON.parse(localStorage.getItem('pos_poin')) || {
        aktif: true,
        termasukJasa: true,
        kelipatan: 10000,
        jumlahPoin: 1,
        nilaiTukar: 500
    };
}

function ambilConfigPos() {
    if (typeof dataPosConfig !== 'undefined' && dataPosConfig) return dataPosConfig;
    return JSON.parse(localStorage.getItem('pos_config')) || {
        pajakAktif: false,
        pajakPersen: 11,
        lebarKertas: '58mm',
        tampilPoinStruk: true
    };
}

function ambilDaftarJasaAktif() {
    if (typeof dataJasa !== 'undefined' && Array.isArray(dataJasa)) return dataJasa;
    try {
        const stored = JSON.parse(localStorage.getItem('pos_jasa'));
        if (Array.isArray(stored) && stored.length > 0) return stored;
    } catch (e) {}
    return [
        { id: 1, nama: "Ganti Oli", harga: 15000, kategori: "Servis" },
        { id: 2, nama: "Servis Ringan", harga: 25000, kategori: "Servis" },
        { id: 3, nama: "Servis Berat", harga: 50000, kategori: "Servis" },
        { id: 4, nama: "Bongkar CVT", harga: 35000, kategori: "Servis" },
        { id: 5, nama: "Ganti Kampas Rem", harga: 20000, kategori: "Ganti Part" }
    ];
}

function setDiskonTipe(tipe = 'rp') {
    tipeDiskonCart = tipe;
    document.getElementById('disc-btn-rp')?.classList.toggle('active', tipe === 'rp');
    document.getElementById('disc-btn-pct')?.classList.toggle('active', tipe === 'pct');
    renderKeranjang();
}

function hitungPoinTransaksi(items = [], namaPelangganText = '') {
    const cfg = ambilConfigPoin();
    if (!cfg.aktif) return 0;

    const pel = (typeof cariPelangganDariNama === 'function') ? cariPelangganDariNama(namaPelangganText) : null;
    if (!pel) return 0;

    const nominalDasar = items.reduce((sum, item) => {
        if (!cfg.termasukJasa && item.isJasa) return sum;
        return sum + ((Number(item.harga) || 0) * (Number(item.qty) || 1));
    }, 0);

    const kelipatan = Math.max(1, Number(cfg.kelipatan) || 10000);
    const jmlPoin = Math.max(1, Number(cfg.jumlahPoin) || 1);
    return Math.floor(nominalDasar / kelipatan) * jmlPoin;
}

function notifPenjualan(pesan, type = 'warning') {
    if (typeof showToast === 'function') {
        showToast(pesan, type);
    } else {
        console.warn('[Penjualan]', pesan);
    }
}

function toggleJasaForm() {
    const container = document.getElementById('form-jasa-container');
    const icon = document.getElementById('jasa-toggle-icon');
    const btn = document.getElementById('btn-tool-jasa');
    if (!container || !icon) return;
    const isHidden = container.style.display === 'none' || container.style.display === '';
    container.style.display = isHidden ? 'block' : 'none';
    icon.innerText = isHidden ? '▲' : '▼';
    if (btn) btn.classList.toggle('active', isHidden);
    if (isHidden) {
        // Tutup drawer diskon biar tinggi daftar item tetap lega
        const discBox = document.getElementById('form-diskon-container');
        const discIcon = document.getElementById('diskon-toggle-icon');
        const discBtn = document.getElementById('btn-tool-diskon');
        if (discBox) discBox.style.display = 'none';
        if (discIcon) discIcon.innerText = '▼';
        if (discBtn) discBtn.classList.remove('active');
    }
}

function toggleDiskonForm() {
    const container = document.getElementById('form-diskon-container');
    const icon = document.getElementById('diskon-toggle-icon');
    const btn = document.getElementById('btn-tool-diskon');
    if (!container || !icon) return;
    const isHidden = container.style.display === 'none' || container.style.display === '';
    container.style.display = isHidden ? 'block' : 'none';
    icon.innerText = isHidden ? '▲' : '▼';
    if (btn) btn.classList.toggle('active', isHidden);
    if (isHidden) {
        const jasaBox = document.getElementById('form-jasa-container');
        const jasaIcon = document.getElementById('jasa-toggle-icon');
        const jasaBtn = document.getElementById('btn-tool-jasa');
        if (jasaBox) jasaBox.style.display = 'none';
        if (jasaIcon) jasaIcon.innerText = '▼';
        if (jasaBtn) jasaBtn.classList.remove('active');
        setTimeout(() => document.getElementById('input-diskon-cart')?.focus(), 50);
    }
}

function pilihMetodeBayar(val) {
    const select = document.getElementById('metode-bayar');
    if (select) select.value = val;
    document.querySelectorAll('#payment-pills .payment-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === val);
    });
}

function kosongkanKeranjang() {
    if (keranjang.length === 0) return;
    keranjang = [];
    const discEl = document.getElementById('input-diskon-cart');
    if (discEl) discEl.value = '';
    const chk = document.getElementById('chk-pakai-poin');
    if (chk) chk.checked = false;
    renderKeranjang();
    notifPenjualan('Keranjang telah dikosongkan.', 'info');
}

function hapusItemKeranjang(id) {
    keranjang = keranjang.filter(k => String(k.id) !== String(id));
    renderKeranjang();
}

function animateCartFab() {
    const fab = document.getElementById('cart-fab');
    if (!fab) return;
    fab.classList.remove('fab-pop');
    void fab.offsetWidth;
    fab.classList.add('fab-pop');
}

function tambahJasaKeKeranjang() {
    const namaInput = document.getElementById('nama-jasa');
    const hargaInput = document.getElementById('harga-jasa');
    const nama = namaInput.value.trim();
    const harga = parseInt(hargaInput.value, 10);

    if (!nama || isNaN(harga) || harga <= 0) {
        return notifPenjualan('Masukkan nama jasa dan tarif yang valid!', 'warning');
    }

    keranjang.push({
        id: 'JASA_' + Date.now(),
        nama: 'Jasa: ' + nama,
        harga: harga,
        qty: 1,
        isJasa: true
    });

    namaInput.value = '';
    hargaInput.value = '';
    renderKeranjang();
    animateCartFab();
    notifPenjualan(`Jasa "${nama}" ditambahkan ke keranjang.`, 'success');
}

function renderKatalog(keyword = '') {
    const grid = document.getElementById('katalog-produk');
    const countChip = document.getElementById('katalog-count-chip');
    if (!grid) return;
    grid.innerHTML = '';

    const hasilCari = (dataStok || []).filter(item => {
        const matchNama = (item.nama || '').toLowerCase().includes(keyword.toLowerCase());
        if (!matchNama) return false;
        if (filterKategoriKatalog !== 'semua') {
            const katItem = item.kategori || 'Sparepart';
            if (String(katItem).toLowerCase() !== String(filterKategoriKatalog).toLowerCase()) {
                return false;
            }
        }
        return true;
    });

    if (countChip) countChip.textContent = `${hasilCari.length} Produk`;

    if (hasilCari.length === 0) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; background: var(--white); border: 1px dashed var(--slate-300); border-radius: 10px; padding: 48px 20px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <strong>Produk tidak ditemukan</strong>
                <span>Coba kata kunci lain atau tambahkan barang baru di menu Stok.</span>
            </div>
        `;
        return;
    }

    hasilCari.forEach(item => {
        const stokNum = Number(item.stok) || 0;
        const badgeClass = stokNum <= 0 ? 'empty' : (stokNum <= 5 ? 'low' : 'ok');
        const badgeText = stokNum <= 0 ? 'Habis' : `Stok ${stokNum}`;
        const inCart = keranjang.find(k => String(k.id) === String(item.id));
        const btnText = inCart ? `+ Tambah (${inCart.qty})` : '+ Tambah';

        grid.innerHTML += `
            <div class="produk-card ${stokNum <= 0 ? 'out-of-stock' : ''}">
                <div>
                    <div class="produk-card-top">
                        <span class="produk-id">#${item.id}</span>
                        <span class="stok-badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <h4 style="margin-top: 8px;">${item.nama}</h4>
                    <span class="produk-kat-tag">${item.kategori || 'Sparepart'}</span>
                </div>
                <div class="card-bottom">
                    <span class="harga-text">Rp ${Number(item.harga).toLocaleString('id-ID')}</span>
                    <button type="button" class="btn-tambah" ${stokNum <= 0 ? 'disabled' : ''} onclick="tambahKeKeranjang(${item.id})">${stokNum <= 0 ? 'Habis' : btnText}</button>
                </div>
            </div>
        `;
    });
}

document.getElementById('search-item')?.addEventListener('input', function(e) {
    renderKatalog(e.target.value);
});

document.getElementById('nama-pelanggan')?.addEventListener('input', function() {
    renderKeranjang();
});

function tambahKeKeranjang(id) {
    const item = dataStok.find(s => String(s.id) === String(id));
    if (!item || item.stok <= 0) return notifPenjualan('Stok barang habis!', 'error');

    const existing = keranjang.find(k => String(k.id) === String(id));
    if (existing) {
        if (existing.qty >= item.stok) return notifPenjualan('Jumlah melebihi stok tersedia!', 'warning');
        existing.qty += 1;
    } else {
        keranjang.push({ ...item, qty: 1 });
    }
    renderKeranjang();
    animateCartFab();
}

function ubahQty(id, delta) {
    const item = keranjang.find(k => String(k.id) === String(id));

    if (item) {
        item.qty += delta;
        if (!item.isJasa) {
            const stokItem = dataStok.find(s => String(s.id) === String(id));
            if (stokItem && item.qty > stokItem.stok) {
                item.qty = stokItem.stok;
                notifPenjualan('Melebihi batas stok yang tersedia!', 'warning');
            }
        }
        if (item.qty <= 0) {
            keranjang = keranjang.filter(k => String(k.id) !== String(id));
        }
    }
    renderKeranjang();
}

function updateEstimasiPoinKeranjang() {
    const poinWrap = document.getElementById('cart-poin-preview');
    const poinVal = document.getElementById('cart-poin-val');
    if (!poinWrap || !poinVal) return;

    const namaPel = document.getElementById('nama-pelanggan')?.value || 'Umum';
    const poin = hitungPoinTransaksi(keranjang, namaPel);
    if (poin > 0 && keranjang.length > 0) {
        poinVal.textContent = `+${poin} poin`;
        poinWrap.classList.add('show');
    } else {
        poinWrap.classList.remove('show');
    }
}

function renderKeranjang() {
    const list = document.getElementById('keranjang-list');
    if (!list) return;
    list.innerHTML = '';
    subtotalBelanja = 0;

    if (keranjang.length === 0) {
        list.innerHTML = `
            <div class="empty-state" style="padding: 24px 12px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                <strong>Keranjang masih kosong</strong>
                <span>Pilih produk dari katalog atau tambahkan ongkos jasa.</span>
            </div>
        `;
    } else {
        keranjang.forEach((item) => {
            const subtotal = item.harga * item.qty;
            subtotalBelanja += subtotal;

            list.innerHTML += `
                <div class="keranjang-item">
                    <div class="keranjang-item-top">
                        <button type="button" class="btn-remove-item" onclick="hapusItemKeranjang('${item.id}')" title="Hapus item">×</button>
                        <div class="keranjang-item-info">
                            <h4>${item.nama}</h4>
                            <p>Rp ${item.harga.toLocaleString('id-ID')}</p>
                        </div>
                    </div>
                    <div class="keranjang-item-actions">
                        <button type="button" class="qty-btn" onclick="ubahQty('${item.id}', -1)">−</button>
                        <span class="qty-value">${item.qty}</span>
                        <button type="button" class="qty-btn dark" onclick="ubahQty('${item.id}', 1)">+</button>
                        <span class="item-total">Rp ${subtotal.toLocaleString('id-ID')}</span>
                    </div>
                </div>
            `;
        });
    }

    // 1. Hitung Diskon
    const rawDisc = Math.max(0, parseFloat(document.getElementById('input-diskon-cart')?.value || '0') || 0);
    if (tipeDiskonCart === 'pct') {
        const clampedPct = Math.min(100, rawDisc);
        nominalDiskonBelanja = Math.round(subtotalBelanja * (clampedPct / 100));
    } else {
        nominalDiskonBelanja = Math.min(subtotalBelanja, Math.round(rawDisc));
    }

    const setelahDiskon = Math.max(0, subtotalBelanja - nominalDiskonBelanja);

    // 2. Hitung Opsi Pakai Poin Pelanggan
    const namaPel = document.getElementById('nama-pelanggan')?.value || 'Umum';
    const pelObj = (typeof cariPelangganDariNama === 'function') ? cariPelangganDariNama(namaPel) : null;
    const poinCfg = ambilConfigPoin();
    const saldoPoin = pelObj ? (Number(pelObj.poin) || 0) : 0;
    const nilaiPerPoin = Math.max(0, Number(poinCfg.nilaiTukar) || 0);

    const redeemBox = document.getElementById('cart-redeem-box');
    const chkRedeem = document.getElementById('chk-pakai-poin');
    const elSaldo = document.getElementById('cart-redeem-saldo');
    const elPot = document.getElementById('cart-redeem-potongan');

    poinDipakaiBelanja = 0;
    potonganPoinBelanja = 0;

    if (pelObj && saldoPoin > 0 && nilaiPerPoin > 0 && setelahDiskon > 0) {
        if (redeemBox) redeemBox.classList.add('show');
        const maxPoinBisa = Math.min(saldoPoin, Math.ceil(setelahDiskon / nilaiPerPoin));
        const estimasiPot = Math.min(setelahDiskon, maxPoinBisa * nilaiPerPoin);
        if (elSaldo) elSaldo.textContent = `${maxPoinBisa} poin`;
        if (elPot) elPot.textContent = `-Rp ${estimasiPot.toLocaleString('id-ID')}`;

        if (chkRedeem && chkRedeem.checked) {
            poinDipakaiBelanja = maxPoinBisa;
            potonganPoinBelanja = estimasiPot;
        }
    } else {
        if (redeemBox) redeemBox.classList.remove('show');
        if (chkRedeem) chkRedeem.checked = false;
    }

    const dpp = Math.max(0, setelahDiskon - potonganPoinBelanja);

    // 3. Hitung Pajak PPN
    const posCfg = ambilConfigPos();
    const pajakAktif = !!posCfg.pajakAktif && Number(posCfg.pajakPersen) > 0;
    nominalPajakBelanja = pajakAktif ? Math.round(dpp * (Number(posCfg.pajakPersen) / 100)) : 0;
    totalBelanja = dpp + nominalPajakBelanja;

    // Update Summary Mini Rows
    const showBreakdown = nominalDiskonBelanja > 0 || potonganPoinBelanja > 0 || pajakAktif;
    const taxWrap = document.getElementById('cart-tax-wrap');
    if (taxWrap) {
        taxWrap.style.display = showBreakdown ? 'block' : 'none';
        document.getElementById('cart-subtotal-val').innerText = 'Rp ' + subtotalBelanja.toLocaleString('id-ID');

        const discRow = document.getElementById('cart-disc-summary-row');
        if (discRow) {
            discRow.style.display = nominalDiskonBelanja > 0 ? 'flex' : 'none';
            document.getElementById('cart-disc-label').innerText = tipeDiskonCart === 'pct' ? `Diskon (${rawDisc}%)` : 'Diskon';
            document.getElementById('cart-disc-val').innerText = '-Rp ' + nominalDiskonBelanja.toLocaleString('id-ID');
        }

        const poinDiscRow = document.getElementById('cart-poin-disc-row');
        if (poinDiscRow) {
            poinDiscRow.style.display = potonganPoinBelanja > 0 ? 'flex' : 'none';
            document.getElementById('cart-poin-disc-val').innerText = '-Rp ' + potonganPoinBelanja.toLocaleString('id-ID');
        }

        const taxRow = document.getElementById('cart-tax-summary-row');
        if (taxRow) {
            taxRow.style.display = pajakAktif ? 'flex' : 'none';
            document.getElementById('cart-tax-label').innerText = `Pajak (PPN ${posCfg.pajakPersen}%)`;
            document.getElementById('cart-tax-val').innerText = 'Rp ' + nominalPajakBelanja.toLocaleString('id-ID');
        }
    }

    const totalEl = document.getElementById('total-harga');
    if (totalEl) totalEl.innerText = 'Rp ' + totalBelanja.toLocaleString('id-ID');

    const totalItem = keranjang.reduce((acc, item) => acc + item.qty, 0);
    const headerCount = document.getElementById('cart-header-count');
    if (headerCount) headerCount.innerText = totalItem;

    const fabCount = document.getElementById('cart-fab-count');
    if (fabCount) {
        fabCount.innerText = totalItem;
        fabCount.classList.toggle('is-zero', totalItem === 0);
    }
    const fabTooltip = document.getElementById('cart-fab-tooltip');
    if (fabTooltip) {
        fabTooltip.innerText = `Keranjang · Rp ${totalBelanja.toLocaleString('id-ID')}`;
    }

    updateEstimasiPoinKeranjang();

    const kwKatalog = document.getElementById('search-item')?.value || '';
    renderKatalog(kwKatalog);
}

// ========================================================
// CHECKOUT: CASH KEMBALIAN, TRANSFER REKENING & QRIS DINAMIS
// ========================================================
function setUangCepat(nilai) {
    const input = document.getElementById('input-uang-diterima');
    if (!input) return;
    if (nilai === 'pas') {
        input.value = totalBelanja;
    } else {
        input.value = Number(nilai);
    }
    hitungKembalianCheckout();
}

function hitungKembalianCheckout() {
    const input = document.getElementById('input-uang-diterima');
    const bar = document.getElementById('kembalian-bar');
    const label = document.getElementById('kembalian-label');
    const nilaiEl = document.getElementById('kembalian-nilai');
    if (!bar || !nilaiEl) return;

    const diterima = Number(input?.value || 0);
    const selisih = diterima - totalBelanja;

    if (selisih < 0) {
        bar.classList.add('kurang');
        if (label) label.textContent = 'Uang Kurang';
        nilaiEl.textContent = 'Rp ' + Math.abs(selisih).toLocaleString('id-ID');
    } else {
        bar.classList.remove('kurang');
        if (label) label.textContent = 'Kembalian';
        nilaiEl.textContent = 'Rp ' + selisih.toLocaleString('id-ID');
    }
}

function setSlideCheckoutModal(slide = 'confirm') {
    const sConfirm = document.getElementById('checkout-slide-confirm');
    const sQris = document.getElementById('checkout-slide-qris');
    const step1 = document.getElementById('qris-step-ind-1');
    const step2 = document.getElementById('qris-step-ind-2');
    const titleEl = document.getElementById('modal-bayar-title');

    const isQrisSlide = slide === 'qris';
    if (sConfirm) sConfirm.classList.toggle('active', !isQrisSlide);
    if (sQris) sQris.classList.toggle('active', isQrisSlide);
    if (step1) step1.classList.toggle('active', !isQrisSlide);
    if (step2) step2.classList.toggle('active', isQrisSlide);
    if (titleEl) {
        titleEl.textContent = isQrisSlide ? 'Scan Pembayaran QRIS' : 'Konfirmasi Pembayaran';
    }
}

function lanjutKeSlideQris() {
    if (statusBayarCheckout === 'belum_lunas') {
        const dpNominal = Math.max(0, Number(document.getElementById('input-nominal-dp')?.value || 0));
        if (dpNominal >= totalBelanja) {
            return notifPenjualan('Nominal DP harus lebih kecil dari total. Gunakan status "Lunas" jika dibayar penuh.', 'warning');
        }
        const tagihanQr = dpNominal > 0 ? dpNominal : totalBelanja;
        const elAmt = document.getElementById('checkout-qris-amount');
        if (elAmt) elAmt.textContent = 'Rp ' + tagihanQr.toLocaleString('id-ID') + (dpNominal > 0 ? ' (DP)' : '');
        if (typeof renderQrBayar === 'function') {
            if (typeof modeQrisCheckout !== 'undefined') modeQrisCheckout = 'auto';
            const resQr = renderQrBayar('checkout-qris-container', tagihanQr, 220, 'auto');
            if (typeof updateQrisCheckoutHint === 'function') updateQrisCheckoutHint(resQr, tagihanQr);
        }
    } else {
        const elAmt = document.getElementById('checkout-qris-amount');
        if (elAmt) elAmt.textContent = 'Rp ' + totalBelanja.toLocaleString('id-ID');
        if (typeof renderQrBayar === 'function') {
            if (typeof modeQrisCheckout !== 'undefined') modeQrisCheckout = 'auto';
            const resQr = renderQrBayar('checkout-qris-container', totalBelanja, 220, 'auto');
            if (typeof updateQrisCheckoutHint === 'function') updateQrisCheckoutHint(resQr, totalBelanja);
        }
    }

    const elMerchant = document.getElementById('checkout-qris-merchant');
    if (elMerchant && typeof dataPayment !== 'undefined') {
        elMerchant.textContent = dataPayment.qrisNama || 'QRIS Pembayaran';
    }

    setSlideCheckoutModal('qris');
}

function kembaliKeSlideKonfirmasi() {
    setSlideCheckoutModal('confirm');
}

function bayar() {
    const namaPelanggan = document.getElementById('nama-pelanggan').value.trim() || 'Umum';
    const metodeSelect = document.getElementById('metode-bayar');
    const metodeVal = metodeSelect.value;
    const metodeBayar = metodeSelect.options[metodeSelect.selectedIndex].text;

    if (keranjang.length === 0) return notifPenjualan('Keranjang dan Jasa masih kosong!', 'warning');

    document.getElementById('konfirmasi-pelanggan').innerText = namaPelanggan;
    document.getElementById('konfirmasi-metode').innerText = metodeBayar;

    const safeText = (v) => (typeof escapeHtmlSafe === 'function')
        ? escapeHtmlSafe(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const listBarangHTML = keranjang.map(item => `
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
            <span>${safeText(item.nama)} <strong style="color:#64748b;">×${Number(item.qty) || 0}</strong></span>
            <span style="font-weight: 700; color: var(--ink);">Rp ${(item.harga * item.qty).toLocaleString('id-ID')}</span>
        </div>
    `).join('');
    document.getElementById('konfirmasi-barang').innerHTML = listBarangHTML;

    const posCfg = ambilConfigPos();
    const poinDidapat = hitungPoinTransaksi(keranjang, namaPelanggan);
    let extraHTML = '';
    if (nominalDiskonBelanja > 0 || potonganPoinBelanja > 0 || (posCfg.pajakAktif && nominalPajakBelanja > 0)) {
        extraHTML += `<div class="receipt-summary-row"><span>Subtotal</span><strong>Rp ${subtotalBelanja.toLocaleString('id-ID')}</strong></div>`;
    }
    if (nominalDiskonBelanja > 0) {
        extraHTML += `<div class="receipt-summary-row" style="color:var(--emerald-hover);"><span>Diskon</span><strong>-Rp ${nominalDiskonBelanja.toLocaleString('id-ID')}</strong></div>`;
    }
    if (potonganPoinBelanja > 0) {
        extraHTML += `<div class="receipt-summary-row" style="color:#b45309;"><span>Pakai Poin (${poinDipakaiBelanja})</span><strong>-Rp ${potonganPoinBelanja.toLocaleString('id-ID')}</strong></div>`;
    }
    if (posCfg.pajakAktif && nominalPajakBelanja > 0) {
        extraHTML += `<div class="receipt-summary-row"><span>Pajak (PPN ${posCfg.pajakPersen}%)</span><strong>Rp ${nominalPajakBelanja.toLocaleString('id-ID')}</strong></div>`;
    }
    if (poinDidapat > 0) {
        extraHTML += `<div class="receipt-summary-row" style="color:#b45309;"><span>Poin Didapat</span><strong style="color:#b45309;">+${poinDidapat} poin</strong></div>`;
    }
    const extraEl = document.getElementById('konfirmasi-extra');
    if (extraEl) extraEl.innerHTML = extraHTML;

    document.getElementById('konfirmasi-total').innerText = 'Rp ' + totalBelanja.toLocaleString('id-ID');

    // Reset Mekanik & Status Pembayaran ke default Lunas
    const elMek = document.getElementById('input-nama-mekanik');
    if (elMek) elMek.value = '';
    const elDp = document.getElementById('input-nominal-dp');
    if (elDp) elDp.value = '0';
    setStatusBayarCheckout('lunas');

    // Tampilkan panel sesuai metode bayar
    const pCash = document.getElementById('checkout-panel-cash');
    const pDebit = document.getElementById('checkout-panel-debit');
    const pQrisSteps = document.getElementById('checkout-qris-steps');
    const btnSubmit = document.getElementById('btn-checkout-submit');
    const btnNextQris = document.getElementById('btn-checkout-next-qris');

    [pCash, pDebit].forEach(p => p?.classList.remove('show'));
    setSlideCheckoutModal('confirm');

    if (metodeVal === 'cash') {
        pCash?.classList.add('show');
        if (pQrisSteps) pQrisSteps.style.display = 'none';
        if (btnSubmit) btnSubmit.style.display = 'inline-flex';
        if (btnNextQris) btnNextQris.style.display = 'none';
        const inputUang = document.getElementById('input-uang-diterima');
        if (inputUang) inputUang.value = totalBelanja;
        hitungKembalianCheckout();
    } else if (metodeVal === 'debit') {
        pDebit?.classList.add('show');
        if (pQrisSteps) pQrisSteps.style.display = 'none';
        if (btnSubmit) btnSubmit.style.display = 'inline-flex';
        if (btnNextQris) btnNextQris.style.display = 'none';
        if (typeof renderRekeningCheckout === 'function') renderRekeningCheckout('checkout-bank-list');
    } else if (metodeVal === 'qris') {
        // Mode 2 Slide: Slide 1 Konfirmasi -> Slide 2 QRIS + tombol Pembayaran Selesai
        if (pQrisSteps) pQrisSteps.style.display = 'flex';
        if (btnSubmit) btnSubmit.style.display = 'none';
        if (btnNextQris) btnNextQris.style.display = 'inline-flex';
    }

    document.getElementById('modal-konfirmasi-bayar').classList.add('show');
}

function tutupKonfirmasiBayar() {
    document.getElementById('modal-konfirmasi-bayar').classList.remove('show');
}

function prosesBayar() {
    const namaPelanggan = document.getElementById('nama-pelanggan').value.trim() || 'Umum';
    const metodeSelect = document.getElementById('metode-bayar');
    const metodeVal = metodeSelect.value;
    const metodeBayar = metodeSelect.options[metodeSelect.selectedIndex].text;
    const namaKasir = (typeof currentUser !== 'undefined' && currentUser) ? currentUser.name : 'Admin';
    const posCfg = ambilConfigPos();

    const isBelumLunas = statusBayarCheckout === 'belum_lunas';
    const namaMekanik = (document.getElementById('input-nama-mekanik')?.value || '').trim();
    let dpNominal = totalBelanja;
    let sisaPiutang = 0;
    let uangDiterima = totalBelanja;
    let kembalian = 0;

    if (isBelumLunas) {
        dpNominal = Math.max(0, Number(document.getElementById('input-nominal-dp')?.value || 0));
        if (dpNominal >= totalBelanja) {
            return notifPenjualan('Nominal DP harus lebih kecil dari total. Gunakan status "Lunas" jika dibayar penuh.', 'warning');
        }
        sisaPiutang = totalBelanja - dpNominal;
        uangDiterima = dpNominal;
        kembalian = 0;
    } else if (metodeVal === 'cash') {
        uangDiterima = Number(document.getElementById('input-uang-diterima')?.value || 0);
        if (uangDiterima < totalBelanja) {
            return notifPenjualan('Uang diterima masih kurang dari total tagihan!', 'error');
        }
        kembalian = uangDiterima - totalBelanja;
    }

    // Kelola Poin Pelanggan (kurangi poin dipakai dulu, lalu tambahkan poin baru)
    const pelObj = (typeof cariPelangganDariNama === 'function') ? cariPelangganDariNama(namaPelanggan) : null;
    const poinDidapat = hitungPoinTransaksi(keranjang, namaPelanggan);
    let totalPoinSetelah = pelObj ? (Number(pelObj.poin) || 0) : 0;

    if (pelObj && typeof tambahPoinPelanggan === 'function') {
        const deltaPoin = poinDidapat - poinDipakaiBelanja;
        if (deltaPoin !== 0) {
            totalPoinSetelah = tambahPoinPelanggan(pelObj.id, deltaPoin);
        }
    }

    // Kurangi stok barang fisik
    keranjang.forEach(itemBeli => {
        if (!itemBeli.isJasa) {
            const stokItem = dataStok.find(s => String(s.id) === String(itemBeli.id));
            if (stokItem) {
                stokItem.stok -= itemBeli.qty;
                if (typeof simpanDokumenFirestore === 'function') {
                    simpanDokumenFirestore('pos_stok', stokItem);
                }
            }
        }
    });

    if (typeof simpanStokKeMemori === 'function') simpanStokKeMemori();

    const metaExtra = {
        subtotal: subtotalBelanja,
        diskon: nominalDiskonBelanja,
        poinDipakai: poinDipakaiBelanja,
        potonganPoin: potonganPoinBelanja,
        pajak: nominalPajakBelanja,
        pajakPersen: posCfg.pajakAktif ? posCfg.pajakPersen : 0,
        pelangganId: pelObj ? pelObj.id : null,
        pelangganTelp: pelObj ? (pelObj.telp || '') : '',
        poinDidapat: poinDidapat,
        poinSaldoAkhir: totalPoinSetelah,
        mekanik: namaMekanik,
        statusBayar: isBelumLunas ? 'belum_lunas' : 'lunas',
        dp: dpNominal,
        sisaPiutang: sisaPiutang,
        uangDiterima: isBelumLunas ? dpNominal : (metodeVal === 'cash' ? uangDiterima : totalBelanja),
        kembalian: isBelumLunas ? 0 : (metodeVal === 'cash' ? kembalian : 0)
    };

    if (typeof tambahRiwayat === "function") {
        tambahRiwayat(namaPelanggan, metodeBayar, keranjang, totalBelanja, namaKasir, metaExtra);
    }

    transaksiTerakhirObj = dataRiwayat[dataRiwayat.length - 1];

    // Reset keranjang & form
    keranjang = [];
    document.getElementById('nama-pelanggan').value = 'Umum';
    const discEl = document.getElementById('input-diskon-cart');
    if (discEl) discEl.value = '';
    const chk = document.getElementById('chk-pakai-poin');
    if (chk) chk.checked = false;
    pilihMetodeBayar('cash');

    renderKeranjang();
    if (typeof renderStok === "function") renderStok();
    tutupKonfirmasiBayar();
    if (typeof toggleKeranjangMobile === 'function') toggleKeranjangMobile(false);

    // Tampilkan Modal Struk Selesai (Cetak & Kirim WhatsApp)
    bukaModalStrukSelesai(transaksiTerakhirObj, metodeVal === 'cash');
}

// ========================================================
// MODAL STRUK SELESAI + CETAK + KIRIM WHATSAPP
// ========================================================
function bukaModalStrukSelesai(trx, isCash) {
    if (!trx) return;
    document.getElementById('selesai-trx-info').textContent = `No. TRX-${trx.id} · ${trx.pelanggan} (${trx.metode})`;
    document.getElementById('selesai-total').textContent = 'Rp ' + Number(trx.total).toLocaleString('id-ID');

    const cashRow = document.getElementById('selesai-cash-row');
    const backRow = document.getElementById('selesai-kembali-row');
    if (cashRow && backRow) {
        if (trx.statusBayar === 'belum_lunas') {
            cashRow.style.display = 'flex';
            backRow.style.display = 'flex';
            cashRow.querySelector('span').textContent = 'DP Dibayar';
            backRow.querySelector('span').textContent = 'Sisa Piutang';
            document.getElementById('selesai-diterima').textContent = 'Rp ' + Number(trx.dp || 0).toLocaleString('id-ID');
            const elKembali = document.getElementById('selesai-kembali');
            elKembali.textContent = 'Rp ' + Number(trx.sisaPiutang || 0).toLocaleString('id-ID');
            elKembali.style.color = '#b45309';
        } else {
            cashRow.style.display = isCash ? 'flex' : 'none';
            backRow.style.display = isCash ? 'flex' : 'none';
            cashRow.querySelector('span').textContent = 'Uang Diterima';
            backRow.querySelector('span').textContent = 'Kembalian';
            if (isCash) {
                document.getElementById('selesai-diterima').textContent = 'Rp ' + Number(trx.uangDiterima || trx.total).toLocaleString('id-ID');
                const elKembali = document.getElementById('selesai-kembali');
                elKembali.textContent = 'Rp ' + Number(trx.kembalian || 0).toLocaleString('id-ID');
                elKembali.style.color = 'var(--emerald-hover)';
            }
        }
    }

    const poinRow = document.getElementById('selesai-poin-row');
    if (poinRow) {
        const showPoin = trx.poinDidapat > 0;
        poinRow.style.display = showPoin ? 'flex' : 'none';
        if (showPoin) document.getElementById('selesai-poin').textContent = `+${trx.poinDidapat} poin`;
    }

    document.getElementById('modal-struk-selesai')?.classList.add('show');
    notifPenjualan('Transaksi berhasil disimpan!', 'success');
}

function tutupModalStrukSelesai() {
    document.getElementById('modal-struk-selesai')?.classList.remove('show');
}

function cetakNotaObj(trx) {
    if (!trx) return;
    const toko = ambilInfoToko();
    const posCfg = ambilConfigPos();
    const lebarCSS = posCfg.lebarKertas === '80mm' ? '340px' : '260px';

    const esc = (v) => (typeof escapeHtmlSafe === 'function')
        ? escapeHtmlSafe(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const teksBarang = trx.detailCustom
        ? esc(trx.detailCustom).replace(/\n/g, '<br>')
        : (trx.items || []).map(i => `${esc(i.nama)} (x${Number(i.qty) || 0}) = Rp ${(i.harga * i.qty).toLocaleString('id-ID')}`).join('<br>');

    let extras = '';
    if (trx.diskon > 0 || trx.potonganPoin > 0 || trx.pajak > 0) {
        extras += `<div class="flex"><span>Subtotal:</span><span>Rp ${(trx.subtotal || trx.total).toLocaleString('id-ID')}</span></div>`;
    }
    if (trx.diskon > 0) extras += `<div class="flex"><span>Diskon:</span><span>-Rp ${trx.diskon.toLocaleString('id-ID')}</span></div>`;
    if (trx.potonganPoin > 0) extras += `<div class="flex"><span>Poin (${trx.poinDipakai}):</span><span>-Rp ${trx.potonganPoin.toLocaleString('id-ID')}</span></div>`;
    if (trx.pajak > 0) extras += `<div class="flex"><span>PPN (${trx.pajakPersen || 0}%):</span><span>Rp ${trx.pajak.toLocaleString('id-ID')}</span></div>`;

    const metodeLower = String(trx.metode || '').toLowerCase();
    const isCashTrx = metodeLower.includes('cash') || metodeLower.includes('tunai');
    const cashHTML = (trx.statusBayar === 'belum_lunas')
        ? `<div class="flex"><span>Status:</span><span>BELUM LUNAS (DP)</span></div>
           <div class="flex"><span>DP Dibayar:</span><span>Rp ${Number(trx.dp || 0).toLocaleString('id-ID')}</span></div>
           <div class="flex bold"><span>Sisa Piutang:</span><span>Rp ${Number(trx.sisaPiutang || 0).toLocaleString('id-ID')}</span></div>`
        : ((isCashTrx && trx.uangDiterima !== undefined)
            ? `<div class="flex"><span>Tunai:</span><span>Rp ${Number(trx.uangDiterima).toLocaleString('id-ID')}</span></div>
               <div class="flex"><span>Kembalian:</span><span>Rp ${Number(trx.kembalian || 0).toLocaleString('id-ID')}</span></div>`
            : '');
    const mekanikLine = trx.mekanik ? `<div>Mekanik  : ${esc(trx.mekanik)}</div>` : '';

    const poinHTML = (posCfg.tampilPoinStruk !== false && trx.poinDidapat > 0)
        ? `<hr><div class="flex"><span>Poin Didapat:</span><span>+${trx.poinDidapat} poin</span></div>` +
          (trx.poinSaldoAkhir !== undefined ? `<div class="flex"><span>Saldo Poin:</span><span>${trx.poinSaldoAkhir} poin</span></div>` : '')
        : '';

    const strukHTML = `
        <html>
        <head>
            <title>Cetak Nota</title>
            <style>
                body { font-family: 'Courier New', Courier, monospace; width: ${lebarCSS}; margin: auto; padding: 16px; font-size: 13px; }
                h2 { text-align: center; margin-bottom: 5px; font-size: 16px; }
                p { text-align: center; margin-top: 0; font-size: 11px; }
                hr { border-top: 1px dashed #000; }
                .flex { display: flex; justify-content: space-between; margin: 3px 0; }
                .bold { font-weight: bold; }
            </style>
        </head>
        <body>
            <h2>${esc(toko.nama)}</h2>
            <p>${esc(toko.alamat)}<br>Telp: ${esc(toko.telp)}</p>
            <hr>
            <div>Waktu    : ${esc(trx.tanggal)}</div>
            <div>No. Trx  : TRX-${esc(trx.id)}</div>
            <div>Pelanggan: ${esc(trx.pelanggan)}</div>
            <div>Kasir    : ${esc(trx.kasir || 'Admin')}</div>
            ${mekanikLine}
            <hr>
            <div style="margin-bottom: 10px;">${teksBarang}</div>
            <hr>
            ${extras}
            <div class="flex bold"><span>TOTAL:</span><span>Rp ${Number(trx.total).toLocaleString('id-ID')}</span></div>
            <div class="flex"><span>Pembayaran:</span><span>${esc(trx.metode)}</span></div>
            ${cashHTML}
            ${poinHTML}
            <hr>
            <p style="margin-top: 12px;">${esc(toko.pesan)}</p>
            <script>window.onload = function() { window.print(); window.close(); }<\/script>
        </body>
        </html>
    `;

    const printWindow = window.open('', '_blank', 'width=400,height=600');
    if (printWindow) {
        printWindow.document.write(strukHTML);
        printWindow.document.close();
    } else {
        notifPenjualan('Izinkan popup browser untuk mencetak struk.', 'warning', 4500);
    }
}

function cetakNotaTerakhir() {
    cetakNotaObj(transaksiTerakhirObj);
}

function formatNomorWA(rawPhone = '') {
    let digits = String(rawPhone).replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.substring(1);
    else if (digits.startsWith('8')) digits = '62' + digits;
    return digits;
}

function kirimWhatsAppNota(trx) {
    if (!trx) return;
    const toko = ambilInfoToko();

    let noWa = trx.pelangganTelp || '';
    if (!noWa && trx.pelangganId && typeof dataPelanggan !== 'undefined') {
        const p = dataPelanggan.find(x => String(x.id) === String(trx.pelangganId));
        if (p && p.telp) noWa = p.telp;
    }

    const rincian = trx.detailCustom
        ? trx.detailCustom
        : (trx.items || []).map(i => `• ${i.nama} (x${i.qty}) — Rp ${(i.harga * i.qty).toLocaleString('id-ID')}`).join('\n');

    let pesan = `*${toko.nama}*\n${toko.alamat}\nTelp: ${toko.telp}\n------------------------\n`;
    pesan += `No. Nota : TRX-${trx.id}\n`;
    pesan += `Waktu    : ${trx.tanggal}\n`;
    pesan += `Pelanggan: ${trx.pelanggan}\n`;
    pesan += `Kasir    : ${trx.kasir || 'Admin'}\n`;
    if (trx.mekanik) pesan += `Mekanik  : ${trx.mekanik}\n`;
    pesan += `------------------------\n`;
    pesan += `${rincian}\n------------------------\n`;
    if (trx.diskon > 0) pesan += `Diskon   : -Rp ${trx.diskon.toLocaleString('id-ID')}\n`;
    if (trx.potonganPoin > 0) pesan += `Pakai Poin: -Rp ${trx.potonganPoin.toLocaleString('id-ID')}\n`;
    if (trx.pajak > 0) pesan += `PPN (${trx.pajakPersen || 0}%): Rp ${trx.pajak.toLocaleString('id-ID')}\n`;
    pesan += `*TOTAL: Rp ${Number(trx.total).toLocaleString('id-ID')}*\n`;
    if (trx.statusBayar === 'belum_lunas') {
        pesan += `Status: *BELUM LUNAS (DP)*\n`;
        pesan += `DP Dibayar: Rp ${Number(trx.dp || 0).toLocaleString('id-ID')}\n`;
        pesan += `Sisa Piutang: *Rp ${Number(trx.sisaPiutang || 0).toLocaleString('id-ID')}*\n`;
    } else {
        pesan += `Status: LUNAS (${trx.metode})\n`;
    }
    if (trx.poinDidapat > 0) pesan += `Poin Didapat: +${trx.poinDidapat} poin\n`;
    pesan += `------------------------\n${toko.pesan}`;

    const waDigits = formatNomorWA(noWa);
    const url = waDigits
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(pesan)}`
        : `https://wa.me/?text=${encodeURIComponent(pesan)}`;

    window.open(url, '_blank');
    if (!waDigits) {
        notifPenjualan('Pelanggan belum punya No. WA — pilih kontak di WhatsApp.', 'info');
    }
}

function kirimWhatsAppNotaTerakhir() {
    kirimWhatsAppNota(transaksiTerakhirObj);
}

function setupAutocompleteJasa() {
    const inputNama = document.getElementById('nama-jasa');
    const dropdownEl = document.getElementById('custom-dropdown-jasa');
    if (!inputNama || !dropdownEl) return;

    function renderList(keyword = '') {
        dropdownEl.innerHTML = '';
        const listJasa = ambilDaftarJasaAktif();
        const hasilCari = listJasa.filter(j =>
            (j.nama || '').toLowerCase().includes(keyword.toLowerCase())
        );

        hasilCari.forEach(j => {
            const div = document.createElement('div');
            div.className = 'custom-dropdown-item';
            div.innerText = `${j.nama} — Rp ${Number(j.harga).toLocaleString('id-ID')}`;

            div.onclick = function() {
                document.getElementById('nama-jasa').value = j.nama;
                document.getElementById('harga-jasa').value = j.harga;
                dropdownEl.style.display = 'none';
            };
            dropdownEl.appendChild(div);
        });

        dropdownEl.style.display = hasilCari.length > 0 ? 'block' : 'none';
    }

    inputNama.addEventListener('input', function(e) { renderList(e.target.value); });
    inputNama.addEventListener('focus', function(e) { renderList(e.target.value); });

    document.addEventListener('click', function(e) {
        if (!inputNama.contains(e.target) && !dropdownEl.contains(e.target)) {
            dropdownEl.style.display = 'none';
        }
    });
}

window.addEventListener('load', () => {
    renderFilterKategoriKatalog();
    renderKeranjang();
    if (typeof renderStok === "function") renderStok();
    if (typeof renderRiwayat === "function") renderRiwayat();
    setupAutocompleteJasa();
});

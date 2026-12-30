// js/fitur/payment.js — Pengaturan Non-Tunai (Rekening Perusahaan & QR Bayar Dinamis)

let dataPayment = JSON.parse(localStorage.getItem('pos_payment')) || {
    rekening: [],
    qrisNama: '',
    qrisKota: '',
    qrisPayload: '',
    qrisImage: ''
};

let idRekeningDiedit = null;
let modeQrisCheckout = 'auto'; // 'auto' | 'dynamic' | 'image'

function safeEscPay(val) {
    if (typeof escapeHtmlSafe === 'function') return escapeHtmlSafe(val);
    return String(val ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function isSafeImageDataUrl(url) {
    return typeof url === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(url.trim());
}

function simpanPaymentKeMemori() {
    try {
        localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
    } catch (err) {
        console.error('LocalStorage penuh saat simpan payment:', err);
        showToast?.('Penyimpanan lokal penuh. Coba unggah gambar QRIS berukuran lebih kecil.', 'warning', 4500);
    }
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('payment').set(dataPayment)
            .catch(err => {
                console.error('Gagal simpan pengaturan payment:', err);
                showToast?.('Gagal sinkron ke Cloud. Pastikan ukuran gambar tidak terlalu besar.', 'error', 4500);
            });
    }
}

// ==========================================
// 1. CRUD REKENING PERUSAHAAN
// ==========================================
function loadPengaturanPayment() {
    const elNama = document.getElementById('pay-qris-nama');
    const elKota = document.getElementById('pay-qris-kota');
    const elPayload = document.getElementById('pay-qris-payload');
    const elPreviewImg = document.getElementById('pay-qris-img-preview');
    const elHapusImgBtn = document.getElementById('btn-hapus-qris-img');

    if (elNama) elNama.value = dataPayment.qrisNama || '';
    if (elKota) elKota.value = dataPayment.qrisKota || '';
    if (elPayload) elPayload.value = dataPayment.qrisPayload || '';

    if (elPreviewImg) {
        if (isSafeImageDataUrl(dataPayment.qrisImage)) {
            elPreviewImg.src = dataPayment.qrisImage;
            elPreviewImg.style.display = 'block';
            if (elHapusImgBtn) elHapusImgBtn.style.display = 'inline-flex';
        } else {
            elPreviewImg.src = '';
            elPreviewImg.style.display = 'none';
            if (elHapusImgBtn) elHapusImgBtn.style.display = 'none';
        }
    }

    renderRekeningSettings();
    updatePreviewQrisSettings();
}

function renderRekeningSettings() {
    const tbody = document.getElementById('list-rekening-setting');
    if (!tbody) return;
    tbody.innerHTML = '';

    const list = Array.isArray(dataPayment.rekening) ? dataPayment.rekening : [];
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 22px; color: var(--slate-500);">Belum ada rekening perusahaan. Tambahkan lewat tombol <strong>+ Tambah Rekening</strong>.</td></tr>`;
        return;
    }

    list.forEach(rek => {
        tbody.innerHTML += `
            <tr>
                <td><span class="badge-pill blue">${safeEscPay(rek.bank)}</span></td>
                <td class="mono" style="font-weight: 700; color: var(--slate-900);">${safeEscPay(rek.nomor)}</td>
                <td style="color: var(--slate-700);">${safeEscPay(rek.atasNama)}</td>
                <td>
                    <div class="action-links">
                        <button type="button" class="action-btn edit" onclick="editRekening(${Number(rek.id)})">Edit</button>
                        <button type="button" class="action-btn delete" onclick="hapusRekening(${Number(rek.id)})">Hapus</button>
                    </div>
                </td>
            </tr>
        `;
    });
}

function bukaFormRekening() {
    idRekeningDiedit = null;
    document.getElementById('modal-rek-title').innerText = 'Tambah Rekening / E-Wallet';
    document.getElementById('modal-rek-bank').value = 'BCA';
    document.getElementById('modal-rek-nomor').value = '';
    document.getElementById('modal-rek-nama').value = '';
    document.getElementById('modal-rekening').classList.add('show');
}

function editRekening(id) {
    const rek = (dataPayment.rekening || []).find(r => String(r.id) === String(id));
    if (!rek) return;
    idRekeningDiedit = rek.id;
    document.getElementById('modal-rek-title').innerText = 'Edit Rekening / E-Wallet';
    document.getElementById('modal-rek-bank').value = rek.bank;
    document.getElementById('modal-rek-nomor').value = rek.nomor;
    document.getElementById('modal-rek-nama').value = rek.atasNama;
    document.getElementById('modal-rekening').classList.add('show');
}

function tutupFormRekening() {
    document.getElementById('modal-rekening').classList.remove('show');
    idRekeningDiedit = null;
}

function simpanRekening() {
    const bank = document.getElementById('modal-rek-bank').value.trim();
    const nomor = document.getElementById('modal-rek-nomor').value.trim();
    const atasNama = document.getElementById('modal-rek-nama').value.trim();

    if (!bank || !nomor || !atasNama) {
        return showToast?.('Semua kolom rekening wajib diisi!', 'warning');
    }

    if (!Array.isArray(dataPayment.rekening)) dataPayment.rekening = [];

    if (idRekeningDiedit !== null) {
        const idx = dataPayment.rekening.findIndex(r => String(r.id) === String(idRekeningDiedit));
        if (idx !== -1) {
            dataPayment.rekening[idx] = { id: idRekeningDiedit, bank, nomor, atasNama };
        }
        showToast?.('Rekening berhasil diperbarui.', 'success');
    } else {
        dataPayment.rekening.push({ id: Date.now(), bank, nomor, atasNama });
        showToast?.('Rekening perusahaan berhasil ditambahkan.', 'success');
    }

    simpanPaymentKeMemori();
    tutupFormRekening();
    renderRekeningSettings();
    updatePreviewQrisSettings();
}

function hapusRekening(id) {
    tampilkanKonfirmasi('Yakin ingin menghapus rekening ini?', function() {
        dataPayment.rekening = (dataPayment.rekening || []).filter(r => String(r.id) !== String(id));
        simpanPaymentKeMemori();
        renderRekeningSettings();
        showToast?.('Rekening berhasil dihapus.', 'info');
    });
}

// ==========================================
// 2. PENGATURAN QRIS & UPLOAD GAMBAR QR
// ==========================================
function simpanPengaturanQris() {
    dataPayment.qrisNama = (document.getElementById('pay-qris-nama')?.value || '').trim();
    dataPayment.qrisKota = (document.getElementById('pay-qris-kota')?.value || '').trim();
    dataPayment.qrisPayload = (document.getElementById('pay-qris-payload')?.value || '').replace(/\s+/g, '');

    simpanPaymentKeMemori();
    updatePreviewQrisSettings();

    const hasValidPayload = dataPayment.qrisPayload.startsWith('000201');
    const hasImg = isSafeImageDataUrl(dataPayment.qrisImage);
    if (hasValidPayload) {
        showToast?.('Pengaturan QRIS Dinamis valid berhasil disimpan!', 'success');
    } else if (hasImg) {
        showToast?.('Pengaturan disimpan! Gambar QRIS toko Anda akan tampil saat checkout.', 'success');
    } else {
        showToast?.('Pengaturan disimpan (mode QR demo). Upload gambar QRIS atau isi payload resmi.', 'info', 4200);
    }
}

function kompresGambarQris(file, maxDim = 900, quality = 0.86) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.onload = function(e) {
            const img = new Image();
            img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
            img.onload = function() {
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);

                // JPEG 0.86 menjaga QR code tetap tajam sekaligus ringan (<150KB) untuk Firestore
                let out = canvas.toDataURL('image/jpeg', quality);
                if (out.length > 520000) {
                    out = canvas.toDataURL('image/jpeg', 0.72);
                }
                resolve(out);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function uploadGambarQris(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
        event.target.value = '';
        return showToast?.('Pilih file gambar (JPG, PNG, atau WebP).', 'warning');
    }

    if (file.size > 10 * 1024 * 1024) {
        event.target.value = '';
        return showToast?.('Ukuran file terlalu besar (maksimal 10 MB).', 'warning');
    }

    try {
        showToast?.('Mengoptimalkan gambar QRIS...', 'info', 1800);
        const compressed = await kompresGambarQris(file);
        dataPayment.qrisImage = compressed;
        simpanPaymentKeMemori();
        loadPengaturanPayment();
        const kb = Math.round((compressed.length * 0.75) / 1024);
        showToast?.(`Gambar QRIS berhasil diunggah (~${kb} KB) & siap dipakai saat pembayaran!`, 'success', 4200);
    } catch (err) {
        console.error('Upload QRIS error:', err);
        showToast?.(err.message || 'Gagal mengunggah gambar QRIS.', 'error');
    } finally {
        event.target.value = '';
    }
}

function hapusGambarQris() {
    dataPayment.qrisImage = '';
    simpanPaymentKeMemori();
    loadPengaturanPayment();
    showToast?.('Gambar QRIS dihapus.', 'info');
}

// ==========================================
// 3. EMVCo / QRIS DYNAMIC PAYLOAD + CRC16-CCITT
// ==========================================
function crc16Ccitt(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
        crc ^= str.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
            crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
            crc &= 0xFFFF;
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Ubah QRIS statis (tag 010211) menjadi QRIS dinamis (010212) dengan nominal otomatis (tag 54)
function buildDynamicQrisPayload(basePayload, amount) {
    const raw = String(basePayload || '').replace(/\s+/g, '');
    const nominal = Math.max(0, Math.round(Number(amount) || 0));

    if (raw.startsWith('000201')) {
        try {
            // Hapus CRC lama (4 char terakhir setelah 6304)
            let body = raw;
            const crcIdx = body.lastIndexOf('6304');
            if (crcIdx !== -1 && crcIdx === body.length - 8) {
                body = body.substring(0, crcIdx);
            }

            // Parse TLV tags
            const tags = [];
            let i = 0;
            while (i + 4 <= body.length) {
                const tag = body.substring(i, i + 2);
                const len = parseInt(body.substring(i + 2, i + 4), 10);
                if (isNaN(len) || i + 4 + len > body.length) break;
                const val = body.substring(i + 4, i + 4 + len);
                tags.push({ tag, val });
                i += 4 + len;
            }

            // Buang tag 54 lama & ubah 01 -> 12 (dinamis)
            const filtered = tags.filter(t => t.tag !== '54' && t.tag !== '63');
            let inserted54 = false;
            let rebuilt = '';
            filtered.forEach(t => {
                let v = t.val;
                if (t.tag === '01') v = '12';
                rebuilt += t.tag + String(v.length).padStart(2, '0') + v;
                if (t.tag === '53' && nominal > 0) {
                    const amtStr = String(nominal);
                    rebuilt += '54' + String(amtStr.length).padStart(2, '0') + amtStr;
                    inserted54 = true;
                }
            });

            if (!inserted54 && nominal > 0) {
                const amtStr = String(nominal);
                rebuilt += '54' + String(amtStr.length).padStart(2, '0') + amtStr;
            }

            rebuilt += '6304';
            rebuilt += crc16Ccitt(rebuilt);
            return { payload: rebuilt, isOfficialQris: true };
        } catch (err) {
            console.warn('Fallback ke QR info karena gagal parse QRIS:', err);
        }
    }

    // Fallback: QR Pembayaran Dinamis Informatif (bisa di-scan untuk verifikasi merchant + nominal)
    const merchant = dataPayment.qrisNama || 'KASIRKU POS';
    const kota = dataPayment.qrisKota || '';
    const rek = (dataPayment.rekening && dataPayment.rekening[0]) ? `${dataPayment.rekening[0].bank} ${dataPayment.rekening[0].nomor}` : '-';
    const infoText = `PEMBAYARAN ${merchant}${kota ? ' - ' + kota : ''}\nNominal: Rp ${nominal.toLocaleString('id-ID')}\nRek: ${rek}`;
    return { payload: infoText, isOfficialQris: false };
}

function setModeQrisCheckout(mode = 'auto') {
    modeQrisCheckout = mode;
    const amt = typeof totalBelanja !== 'undefined' ? totalBelanja : 0;
    const res = renderQrBayar('checkout-qris-container', amt, 210, mode);
    updateQrisCheckoutHint(res, amt);
}

function updateQrisCheckoutHint(res, amount = 0) {
    const hint = document.getElementById('checkout-qris-hint');
    const switchWrap = document.getElementById('checkout-qris-mode-switch');
    const btnDyn = document.getElementById('btn-qris-mode-dynamic');
    const btnImg = document.getElementById('btn-qris-mode-image');

    const hasOfficial = Boolean(dataPayment.qrisPayload && String(dataPayment.qrisPayload).replace(/\s+/g, '').startsWith('000201'));
    const hasImg = isSafeImageDataUrl(dataPayment.qrisImage);

    if (switchWrap) {
        switchWrap.style.display = (hasOfficial && hasImg) ? 'grid' : 'none';
    }
    if (btnDyn) btnDyn.classList.toggle('active', !res.usedImage);
    if (btnImg) btnImg.classList.toggle('active', !!res.usedImage);

    if (hint) {
        if (res.isOfficialQris) {
            hint.innerHTML = 'QRIS Dinamis aktif — pelanggan scan dan nominal <strong>otomatis terisi</strong>.';
        } else if (res.usedImage) {
            hint.innerHTML = `QRIS toko Anda — minta pelanggan scan lalu masukkan nominal <strong>Rp ${Number(amount).toLocaleString('id-ID')}</strong>. <span style="color:var(--primary); cursor:pointer; font-weight:600;" onclick="bukaZoomQris()">Perbesar QR</span>`;
        } else {
            hint.innerHTML = 'Mode QR Demo Informatif. Upload foto QRIS Anda di <strong>Pengaturan → Non-Tunai &amp; QR</strong>.';
        }
    }
}

function bukaZoomQris() {
    if (!isSafeImageDataUrl(dataPayment.qrisImage)) return;
    const modal = document.getElementById('modal-qris-zoom');
    const img = document.getElementById('zoom-qris-img');
    const amtEl = document.getElementById('zoom-qris-amount');
    const merEl = document.getElementById('zoom-qris-merchant');
    if (img) img.src = dataPayment.qrisImage;
    if (amtEl) amtEl.textContent = 'Rp ' + Number(typeof totalBelanja !== 'undefined' ? totalBelanja : 0).toLocaleString('id-ID');
    if (merEl) merEl.textContent = dataPayment.qrisNama || 'QRIS Pembayaran';
    modal?.classList.add('show');
}

function tutupZoomQris() {
    document.getElementById('modal-qris-zoom')?.classList.remove('show');
}

function renderQrBayar(targetId, amount, size = 180, preferredMode = 'auto') {
    const container = document.getElementById(targetId);
    if (!container) return { isOfficialQris: false, usedImage: false };
    container.innerHTML = '';

    const { payload, isOfficialQris } = buildDynamicQrisPayload(dataPayment.qrisPayload, amount);
    const hasImg = isSafeImageDataUrl(dataPayment.qrisImage);

    // Tampilkan gambar QRIS yang diunggah user:
    // - saat mode dipilih 'image'
    // - ATAU saat payload resmi belum diisi (otomatis di Settings preview maupun Checkout!)
    const shouldShowImage = hasImg && (preferredMode === 'image' || (!isOfficialQris && preferredMode !== 'dynamic'));

    if (shouldShowImage) {
        const clickable = targetId === 'checkout-qris-container' ? 'cursor:pointer;' : '';
        const onclickAttr = targetId === 'checkout-qris-container' ? 'onclick="bukaZoomQris()" title="Ketuk untuk memperbesar QRIS"' : '';
        container.innerHTML = `<img src="${dataPayment.qrisImage}" ${onclickAttr} alt="QRIS Toko" style="width:100%; max-width:${size}px; max-height:${Math.round(size * 1.25)}px; object-fit:contain; border-radius:8px; background:#fff; display:block; ${clickable}">`;
        return { isOfficialQris: false, usedImage: true };
    }

    if (typeof QRCode !== 'undefined') {
        new QRCode(container, {
            text: payload,
            width: size,
            height: size,
            colorDark: '#0f172a',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.M
        });
    } else {
        container.innerHTML = `<div style="padding:16px; font-size:12px; color:#64748b;">QR Code membutuhkan koneksi internet untuk memuat library QRCode.</div>`;
    }

    return { isOfficialQris, usedImage: false };
}

function updatePreviewQrisSettings() {
    const res = renderQrBayar('pay-qris-live-preview', 50000, 168);
    const badge = document.getElementById('pay-qris-mode-badge');
    const caption = document.getElementById('pay-qris-preview-caption');
    if (badge) {
        if (res.isOfficialQris) {
            badge.className = 'badge-pill emerald';
            badge.textContent = 'QRIS Dinamis Valid';
        } else if (res.usedImage) {
            badge.className = 'badge-pill emerald';
            badge.textContent = 'Gambar QRIS Toko Aktif';
        } else {
            badge.className = 'badge-pill amber';
            badge.textContent = 'Mode QR Demo Informatif';
        }
    }
    if (caption) {
        if (res.isOfficialQris) {
            caption.innerHTML = 'Simulasi QR dinamis untuk tagihan<br><strong style="color:var(--ink); font-size:14px;">Rp 50.000</strong>';
        } else if (res.usedImage) {
            caption.innerHTML = 'QRIS toko Anda yang akan tampil saat pelanggan membayar.';
        } else {
            caption.innerHTML = 'Upload foto QRIS toko Anda atau isi payload resmi di sebelah kiri.';
        }
    }
}

function renderRekeningCheckout(targetId) {
    const container = document.getElementById(targetId);
    if (!container) return;

    const list = Array.isArray(dataPayment.rekening) ? dataPayment.rekening : [];
    if (list.length === 0) {
        container.innerHTML = `<p style="font-size:12.5px; color:var(--slate-500); margin:0;">Belum ada rekening perusahaan. Atur di menu <strong>Pengaturan → Non-Tunai &amp; QR</strong>.</p>`;
        return;
    }

    container.innerHTML = list.map((rek, idx) => `
        <div class="bank-transfer-row">
            <div>
                <div style="display:flex; align-items:center; gap:7px; margin-bottom:2px;">
                    <span class="badge-pill blue" style="padding:2px 8px; font-size:10.5px;">${safeEscPay(rek.bank)}</span>
                    <strong class="mono" style="font-size:13.5px; color:var(--slate-900);">${safeEscPay(rek.nomor)}</strong>
                </div>
                <small style="color:var(--slate-500); font-size:11.5px;">a.n. ${safeEscPay(rek.atasNama)}</small>
            </div>
            <button type="button" class="btn-copy-mini" data-rek-idx="${idx}" onclick="salinRekeningByIdx(${idx})">Salin</button>
        </div>
    `).join('');
}

function salinRekeningByIdx(idx) {
    const rek = (dataPayment.rekening || [])[idx];
    if (!rek) return;
    salinTeks(String(rek.nomor || ''), `No. rekening ${rek.bank}`);
}

function salinTeks(teks, label = 'Teks') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(teks)
            .then(() => showToast?.(`${label} berhasil disalin!`, 'success'))
            .catch(() => fallbackCopy(teks, label));
    } else {
        fallbackCopy(teks, label);
    }
}

function fallbackCopy(teks, label) {
    const ta = document.createElement('textarea');
    ta.value = teks;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast?.(`${label} berhasil disalin!`, 'success');
}

window.addEventListener('load', () => {
    loadPengaturanPayment();
});

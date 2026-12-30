// js/fitur/payment.js — Pengaturan Non-Tunai (Rekening Perusahaan & QR Bayar Dinamis)

let dataPayment = JSON.parse(localStorage.getItem('pos_payment')) || {
    rekening: [],
    qrisNama: '',
    qrisKota: '',
    qrisPayload: '',
    qrisImage: ''
};

let idRekeningDiedit = null;

function simpanPaymentKeMemori() {
    localStorage.setItem('pos_payment', JSON.stringify(dataPayment));
    if (typeof db !== 'undefined') {
        db.collection('pos_pengaturan').doc('payment').set(dataPayment)
            .catch(err => console.error('Gagal simpan pengaturan payment:', err));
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
        if (dataPayment.qrisImage) {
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
                <td><span class="badge-pill blue">${rek.bank}</span></td>
                <td class="mono" style="font-weight: 700; color: var(--slate-900);">${rek.nomor}</td>
                <td style="color: var(--slate-700);">${rek.atasNama}</td>
                <td>
                    <div class="action-links">
                        <button type="button" class="action-btn edit" onclick="editRekening(${rek.id})">Edit</button>
                        <button type="button" class="action-btn delete" onclick="hapusRekening(${rek.id})">Hapus</button>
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
    dataPayment.qrisPayload = (document.getElementById('pay-qris-payload')?.value || '').trim();

    simpanPaymentKeMemori();
    updatePreviewQrisSettings();
    showToast?.('Pengaturan QR Bayar Dinamis berhasil disimpan!', 'success');
}

function uploadGambarQris(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (file.size > 400 * 1024) {
        event.target.value = '';
        return showToast?.('Ukuran gambar QR maksimal 400 KB agar sinkronisasi Firestore lancar.', 'warning', 4500);
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        dataPayment.qrisImage = e.target.result;
        simpanPaymentKeMemori();
        loadPengaturanPayment();
        showToast?.('Gambar QRIS berhasil diunggah!', 'success');
    };
    reader.readAsDataURL(file);
    event.target.value = '';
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
    const raw = String(basePayload || '').trim();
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

function renderQrBayar(targetId, amount, size = 180) {
    const container = document.getElementById(targetId);
    if (!container) return { isOfficialQris: false };
    container.innerHTML = '';

    const { payload, isOfficialQris } = buildDynamicQrisPayload(dataPayment.qrisPayload, amount);

    // Jika tidak ada raw QRIS string tapi user upload gambar QRIS statis
    if (!isOfficialQris && dataPayment.qrisImage && targetId !== 'pay-qris-live-preview') {
        container.innerHTML = `<img src="${dataPayment.qrisImage}" alt="QRIS Pembayaran" style="width:${size}px; height:${size}px; object-fit:contain; border-radius:10px; border:1px solid #e2e8f0; background:#fff; padding:6px;">`;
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
    const res = renderQrBayar('pay-qris-live-preview', 50000, 148);
    const badge = document.getElementById('pay-qris-mode-badge');
    if (badge) {
        if (res.isOfficialQris) {
            badge.className = 'badge-pill emerald';
            badge.textContent = 'QRIS EMV Dinamis Valid';
        } else {
            badge.className = 'badge-pill amber';
            badge.textContent = 'Mode QR Demo Informatif';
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

    container.innerHTML = list.map(rek => `
        <div class="bank-transfer-row">
            <div>
                <div style="display:flex; align-items:center; gap:7px; margin-bottom:2px;">
                    <span class="badge-pill blue" style="padding:2px 8px; font-size:10.5px;">${rek.bank}</span>
                    <strong class="mono" style="font-size:13.5px; color:var(--slate-900);">${rek.nomor}</strong>
                </div>
                <small style="color:var(--slate-500); font-size:11.5px;">a.n. ${rek.atasNama}</small>
            </div>
            <button type="button" class="btn-copy-mini" onclick="salinTeks('${rek.nomor}', 'No. rekening ${rek.bank}')">Salin</button>
        </div>
    `).join('');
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

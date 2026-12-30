// js/fitur/dashboard.js — Admin Sales Analytics Dashboard (Omzet Barang vs Jasa + Charts)

let dashFilterPeriode = 'bulan_ini';
let chartTrenOmzet = null;
let chartProporsiOmzet = null;

function isItemJasa(item) {
    if (!item) return false;
    if (item.isJasa === true) return true;
    const nama = String(item.nama || '').toLowerCase().trim();
    const id = String(item.id || '');
    return id.startsWith('JASA_') || nama.startsWith('jasa:') || nama.startsWith('jasa ');
}

function setDashPeriode(periode = 'bulan_ini') {
    dashFilterPeriode = periode;
    document.querySelectorAll('#dash-period-pills .dash-period-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.periode === periode);
    });
    renderDashboard();
}

function parseTanggalLengkap(strDate) {
    if (!strDate) return new Date(0);
    const parts = strDate.split(' ');
    const tanggalPart = (parts[0] || '').split('/');
    if (tanggalPart.length < 3) return new Date(0);
    return new Date(Number(tanggalPart[2]), Number(tanggalPart[1]) - 1, Number(tanggalPart[0]));
}

function formatRupiahSingkat(num = 0) {
    const abs = Math.abs(num);
    if (abs >= 1_000_000_000) return 'Rp ' + (num / 1_000_000_000).toFixed(1).replace('.', ',') + 'M';
    if (abs >= 1_000_000) return 'Rp ' + (num / 1_000_000).toFixed(1).replace('.', ',') + 'jt';
    if (abs >= 1_000) return 'Rp ' + Math.round(num / 1_000) + 'rb';
    return 'Rp ' + num.toLocaleString('id-ID');
}

function formatLabelTanggal(dateObj) {
    const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `${dateObj.getDate()} ${bln[dateObj.getMonth()]}`;
}

function dateKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getTransaksiByPeriode(periode) {
    const list = (typeof dataRiwayat !== 'undefined' && Array.isArray(dataRiwayat))
        ? dataRiwayat
        : (JSON.parse(localStorage.getItem('pos_riwayat') || '[]'));

    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);

    return list.filter(trx => {
        if (periode === 'semua') return true;
        const trxDate = parseTanggalLengkap(trx.tanggal);
        trxDate.setHours(0, 0, 0, 0);

        if (periode === 'hari_ini') {
            return trxDate.getTime() === hariIni.getTime();
        }
        if (periode === 'minggu_ini') {
            const diffDays = (hariIni - trxDate) / (1000 * 60 * 60 * 24);
            return diffDays >= 0 && diffDays <= 6;
        }
        if (periode === 'bulan_ini') {
            return trxDate.getMonth() === hariIni.getMonth() &&
                   trxDate.getFullYear() === hariIni.getFullYear();
        }
        return true;
    });
}

function renderDashboard() {
    const tabEl = document.getElementById('tab-dashboard');
    if (!tabEl) return;

    // Hanya render jika user adalah admin atau developer
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.role !== 'admin' && currentUser.role !== 'developer') {
        return;
    }

    const trxList = getTransaksiByPeriode(dashFilterPeriode);

    let totalOmzet = 0;
    let omzetBarang = 0;
    let omzetJasa = 0;
    let qtyBarangTotal = 0;
    let qtyJasaTotal = 0;

    const paymentMap = { Cash: 0, Debit: 0, QRIS: 0 };
    const topItemsMap = new Map();
    const dailyMap = new Map();

    // Siapkan sumbu hari default agar grafik tetap rapi walau beberapa hari 0 transaksi
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);
    if (dashFilterPeriode === 'minggu_ini' || dashFilterPeriode === 'hari_ini') {
        const rangeDays = dashFilterPeriode === 'hari_ini' ? 1 : 7;
        for (let i = rangeDays - 1; i >= 0; i--) {
            const d = new Date(hariIni);
            d.setDate(d.getDate() - i);
            dailyMap.set(dateKey(d), { label: formatLabelTanggal(d), barang: 0, jasa: 0, total: 0 });
        }
    }

    trxList.forEach(trx => {
        const trxTotal = Number(trx.total) || 0;
        totalOmzet += trxTotal;

        const metode = (typeof normalisasiMetode === 'function') ? normalisasiMetode(trx.metode) : (trx.metode || 'Cash');
        paymentMap[metode] = (paymentMap[metode] || 0) + trxTotal;

        const trxDate = parseTanggalLengkap(trx.tanggal);
        trxDate.setHours(0, 0, 0, 0);
        const key = dateKey(trxDate);
        if (!dailyMap.has(key)) {
            dailyMap.set(key, { label: formatLabelTanggal(trxDate), barang: 0, jasa: 0, total: 0 });
        }
        const dayEntry = dailyMap.get(key);

        let trxBarang = 0;
        let trxJasa = 0;

        const items = Array.isArray(trx.items) ? trx.items : [];
        items.forEach(item => {
            const qty = Number(item.qty) || 1;
            const harga = Number(item.harga) || 0;
            const subtotal = qty * harga;
            const jasa = isItemJasa(item);

            if (jasa) {
                trxJasa += subtotal;
                qtyJasaTotal += qty;
            } else {
                trxBarang += subtotal;
                qtyBarangTotal += qty;
            }

            const namaBersih = String(item.nama || 'Item').trim();
            const mapKey = (jasa ? 'J:' : 'B:') + namaBersih.toLowerCase();
            if (!topItemsMap.has(mapKey)) {
                topItemsMap.set(mapKey, { nama: namaBersih, isJasa: jasa, qty: 0, omzet: 0 });
            }
            const agg = topItemsMap.get(mapKey);
            agg.qty += qty;
            agg.omzet += subtotal;
        });

        // Jika transaksi lama tidak punya detail items, masukkan ke barang agar total tetap konsisten
        if (items.length === 0) {
            trxBarang = trxTotal;
        }

        omzetBarang += trxBarang;
        omzetJasa += trxJasa;
        dayEntry.barang += trxBarang;
        dayEntry.jasa += trxJasa;
        dayEntry.total += (trxBarang + trxJasa);
    });

    const totalTrx = trxList.length;
    const rataRata = totalTrx > 0 ? Math.round(totalOmzet / totalTrx) : 0;
    const totalSplit = omzetBarang + omzetJasa;
    const persenBarang = totalSplit > 0 ? Math.round((omzetBarang / totalSplit) * 100) : 0;
    const persenJasa = totalSplit > 0 ? (100 - persenBarang) : 0;

    // Update KPI Cards
    const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setTxt('dash-kpi-total', 'Rp ' + totalOmzet.toLocaleString('id-ID'));
    setTxt('dash-kpi-total-sub', `${totalTrx} nota tercatat`);

    setTxt('dash-kpi-barang', 'Rp ' + omzetBarang.toLocaleString('id-ID'));
    setTxt('dash-kpi-barang-sub', `${persenBarang}% kontribusi · ${qtyBarangTotal} item`);

    setTxt('dash-kpi-jasa', 'Rp ' + omzetJasa.toLocaleString('id-ID'));
    setTxt('dash-kpi-jasa-sub', `${persenJasa}% kontribusi · ${qtyJasaTotal} servis`);

    setTxt('dash-kpi-trx', totalTrx.toLocaleString('id-ID'));
    setTxt('dash-kpi-trx-sub', `Rata-rata Rp ${rataRata.toLocaleString('id-ID')}`);

    // Update Payment Summary
    setTxt('dash-pay-cash', 'Rp ' + (paymentMap.Cash || 0).toLocaleString('id-ID'));
    setTxt('dash-pay-debit', 'Rp ' + (paymentMap.Debit || 0).toLocaleString('id-ID'));
    setTxt('dash-pay-qris', 'Rp ' + (paymentMap.QRIS || 0).toLocaleString('id-ID'));

    // Update Doughnut Custom Legend
    setTxt('dash-legend-barang', 'Rp ' + omzetBarang.toLocaleString('id-ID'));
    setTxt('dash-legend-barang-pct', `${persenBarang}%`);
    setTxt('dash-legend-jasa', 'Rp ' + omzetJasa.toLocaleString('id-ID'));
    setTxt('dash-legend-jasa-pct', `${persenJasa}%`);

    // Render Top 5 Barang & Jasa
    renderTopItemsDashboard(topItemsMap);

    // Render Transaksi Terbaru (5)
    renderRecentTrxDashboard(trxList);

    // Render Performa Karyawan (Mekanik & Kasir)
    renderPerformaTimDashboard(trxList);

    // Render Charts (Chart.js)
    const sortedEntries = [...dailyMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const labels = sortedEntries.map(e => e[1].label);
    const dataBarangSeries = sortedEntries.map(e => e[1].barang);
    const dataJasaSeries = sortedEntries.map(e => e[1].jasa);

    renderDashboardCharts(labels, dataBarangSeries, dataJasaSeries, omzetBarang, omzetJasa);
}

function renderPerformaTimDashboard(trxList) {
    const elMek = document.getElementById('dash-top-mekanik');
    const elKasir = document.getElementById('dash-top-kasir');
    if (!elMek && !elKasir) return;

    const esc = (v) => (typeof escapeHtmlSafe === 'function')
        ? escapeHtmlSafe(v)
        : String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    let mekanikList = [];
    let kasirList = [];
    if (typeof hitungPerformaKaryawan === 'function') {
        const res = hitungPerformaKaryawan(trxList);
        mekanikList = res.mekanikList;
        kasirList = res.kasirList;
    }

    const renderList = (container, list, isJasaBar, emptyText) => {
        if (!container) return;
        const active = list.filter(x => x.jumlahCustomer > 0).slice(0, 5);
        if (active.length === 0) {
            container.innerHTML = `<div class="empty-state" style="padding: 20px 10px;"><strong>Belum ada data</strong><span>${emptyText}</span></div>`;
            return;
        }
        const maxCount = active[0].jumlahCustomer || 1;
        container.innerHTML = active.map((item, idx) => {
            const pct = Math.max(8, Math.round((item.jumlahCustomer / maxCount) * 100));
            return `
                <div class="top-item-row">
                    <div class="top-item-head">
                        <div class="top-item-name">
                            <span class="rank-num ${idx === 0 ? 'top' : ''}">${idx + 1}</span>
                            <span title="${esc(item.nama)}">${esc(item.nama)}</span>
                        </div>
                        <div class="top-item-meta">
                            <strong>${item.jumlahCustomer} cust</strong> · Rp ${Number(item.totalOmzet || 0).toLocaleString('id-ID')}
                        </div>
                    </div>
                    <div class="top-item-bar">
                        <div class="${isJasaBar ? 'jasa' : ''}" style="width: ${pct}%;"></div>
                    </div>
                </div>
            `;
        }).join('');
    };

    renderList(elMek, mekanikList, true, 'Isi nama mekanik saat checkout untuk melacak performa.');
    renderList(elKasir, kasirList, false, 'Transaksi yang diproses kasir akan tampil di sini.');
}

function renderTopItemsDashboard(topItemsMap) {
    const container = document.getElementById('dash-top-items');
    if (!container) return;

    const topItems = [...topItemsMap.values()]
        .sort((a, b) => b.omzet - a.omzet)
        .slice(0, 5);

    if (topItems.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 26px 12px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
                <strong>Belum ada data penjualan</strong>
                <span>Transaksi pada periode ini akan muncul di sini.</span>
            </div>`;
        return;
    }

    const maxOmzet = topItems[0].omzet || 1;
    container.innerHTML = topItems.map((item, idx) => {
        const pct = Math.max(6, Math.round((item.omzet / maxOmzet) * 100));
        return `
            <div class="top-item-row">
                <div class="top-item-head">
                    <div class="top-item-name">
                        <span class="rank-num ${idx === 0 ? 'top' : ''}">${idx + 1}</span>
                        <span title="${item.nama}">${item.nama}</span>
                    </div>
                    <div class="top-item-meta">
                        ${item.qty}× <strong>Rp ${item.omzet.toLocaleString('id-ID')}</strong>
                    </div>
                </div>
                <div class="top-item-bar">
                    <div class="${item.isJasa ? 'jasa' : ''}" style="width: ${pct}%;"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderRecentTrxDashboard(trxList) {
    const tbody = document.getElementById('dash-recent-trx');
    if (!tbody) return;

    const recent = [...trxList].reverse().slice(0, 5);
    if (recent.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 28px; color: var(--slate-400);">Belum ada transaksi pada periode ini.</td></tr>`;
        return;
    }

    tbody.innerHTML = recent.map(trx => {
        const metodeClass = trx.metode === 'QRIS' ? 'emerald' : (trx.metode === 'Debit' ? 'blue' : 'slate');
        const shortTime = String(trx.tanggal || '').split(' ').slice(0, 1).join('');
        return `
            <tr>
                <td>
                    <strong style="color: var(--slate-900); display: block;">${trx.pelanggan}</strong>
                    <span class="mono" style="font-size: 11px; color: var(--slate-400);">${shortTime}</span>
                </td>
                <td><span class="badge-pill slate">${trx.kasir || 'Admin'}</span></td>
                <td><span class="badge-pill ${metodeClass}">${trx.metode}</span></td>
                <td class="tabular-nums" style="font-weight: 800; color: var(--primary); white-space: nowrap;">Rp ${Number(trx.total).toLocaleString('id-ID')}</td>
            </tr>
        `;
    }).join('');
}

function renderDashboardCharts(labels, barangSeries, jasaSeries, omzetBarang, omzetJasa) {
    if (typeof Chart === 'undefined') {
        const wrapTren = document.getElementById('dash-tren-fallback');
        if (wrapTren) wrapTren.style.display = 'block';
        return;
    }

    const wrapTren = document.getElementById('dash-tren-fallback');
    if (wrapTren) wrapTren.style.display = 'none';

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const colorBarang = isDark ? '#3b82f6' : '#2563eb';
    const colorJasa = isDark ? '#38bdf8' : '#0284c7';
    const tickColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? '#1e293b' : '#e2e8f0';
    const legendColor = isDark ? '#cbd5e1' : '#475569';
    const donutBorder = isDark ? '#131c2e' : '#ffffff';

    // 1. Grafik Tren Omzet (Stacked Bar: Barang vs Jasa)
    const ctxTren = document.getElementById('chart-tren-omzet');
    if (ctxTren) {
        if (chartTrenOmzet) chartTrenOmzet.destroy();

        const hasData = labels.length > 0;
        chartTrenOmzet = new Chart(ctxTren, {
            type: 'bar',
            data: {
                labels: hasData ? labels : ['Belum ada data'],
                datasets: [
                    {
                        label: 'Omzet Barang',
                        data: hasData ? barangSeries : [0],
                        backgroundColor: colorBarang,
                        hoverBackgroundColor: '#1d4ed8',
                        borderRadius: { topLeft: 3, topRight: 3 },
                        maxBarThickness: 32
                    },
                    {
                        label: 'Omzet Jasa',
                        data: hasData ? jasaSeries : [0],
                        backgroundColor: colorJasa,
                        hoverBackgroundColor: '#0369a1',
                        borderRadius: { topLeft: 4, topRight: 4 },
                        maxBarThickness: 32
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        position: 'top',
                        align: 'end',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'rectRounded',
                            boxWidth: 10,
                            boxHeight: 10,
                            font: { family: 'Inter, sans-serif', size: 12, weight: '500' },
                            color: legendColor
                        }
                    },
                    tooltip: {
                        backgroundColor: '#0f172a',
                        padding: 11,
                        cornerRadius: 8,
                        titleFont: { family: 'Inter, sans-serif', size: 12, weight: '600' },
                        bodyFont: { family: 'Inter, sans-serif', size: 12 },
                        callbacks: {
                            label: (ctx) => ` ${ctx.dataset.label}: Rp ${Number(ctx.raw || 0).toLocaleString('id-ID')}`,
                            footer: (items) => {
                                const sum = items.reduce((acc, i) => acc + (Number(i.raw) || 0), 0);
                                return `Total: Rp ${sum.toLocaleString('id-ID')}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        grid: { display: false },
                        ticks: { color: tickColor, font: { size: 11.5, weight: '600' } }
                    },
                    y: {
                        stacked: true,
                        beginAtZero: true,
                        grid: { color: gridColor },
                        border: { display: false },
                        ticks: {
                            color: tickColor,
                            font: { size: 11.5 },
                            callback: (val) => formatRupiahSingkat(val)
                        }
                    }
                }
            }
        });
    }

    // 2. Grafik Doughnut Proporsi Barang vs Jasa
    const ctxProp = document.getElementById('chart-proporsi-omzet');
    if (ctxProp) {
        if (chartProporsiOmzet) chartProporsiOmzet.destroy();

        const isEmpty = (omzetBarang + omzetJasa) <= 0;
        chartProporsiOmzet = new Chart(ctxProp, {
            type: 'doughnut',
            data: {
                labels: isEmpty ? ['Belum ada transaksi'] : ['Omzet Barang', 'Omzet Jasa'],
                datasets: [{
                    data: isEmpty ? [1] : [omzetBarang, omzetJasa],
                    backgroundColor: isEmpty ? [gridColor] : [colorBarang, colorJasa],
                    borderWidth: 2,
                    borderColor: donutBorder,
                    hoverOffset: isEmpty ? 0 : 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        enabled: !isEmpty,
                        backgroundColor: '#141417',
                        padding: 10,
                        cornerRadius: 8,
                        callbacks: {
                            label: (ctx) => {
                                const total = omzetBarang + omzetJasa || 1;
                                const pct = Math.round((ctx.raw / total) * 100);
                                return ` ${ctx.label}: Rp ${Number(ctx.raw).toLocaleString('id-ID')} (${pct}%)`;
                            }
                        }
                    }
                }
            }
        });
    }
}

window.addEventListener('load', () => {
    renderDashboard();
});

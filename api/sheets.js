// Perantara Google Sheets (Vercel Serverless Function).
// URL & token Apps Script disimpan di Environment Variables Vercel, bukan di browser:
//   APPS_SCRIPT_SYNC_URL, APPS_SCRIPT_SYNC_TOKEN
const API_KEY = 'AIzaSyAPWU_peg1-yaTKcdUTihvOmqhtwKfbB-E'; // kunci web Firebase (memang publik)
const PROJECT = 'kasirku-d7deb';

async function ambilRole(idToken) {
    const cek = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
    });
    if (!cek.ok) return null;
    const uid = (await cek.json()).users?.[0]?.localId;
    if (!uid) return null;

    const profil = await fetch(
        `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/pos_users/${uid}`,
        { headers: { Authorization: `Bearer ${idToken}` } }
    );
    if (!profil.ok) return null;
    const f = (await profil.json()).fields || {};
    return f.status?.stringValue === 'approved' ? f.role?.stringValue : null;
}

module.exports = async function handler(req, res) {
    const url = process.env.APPS_SCRIPT_SYNC_URL;
    const token = process.env.APPS_SCRIPT_SYNC_TOKEN;
    if (!url || !token) return res.status(503).json({ ok: false, error: 'Sinkronisasi belum diatur' });

    const idToken = (req.headers.authorization || '').replace(/^Bearer /, '');
    const role = idToken ? await ambilRole(idToken) : null;
    if (!['kasir', 'admin', 'developer'].includes(role)) return res.status(401).json({ ok: false });

    try {
        if (req.method === 'GET') {
            if (role === 'kasir') return res.status(403).json({ ok: false });
            const teks = await (await fetch(`${url}?token=${encodeURIComponent(token)}&callback=cb`)).text();
            const isi = teks.trim().replace(/^cb\(/, '').replace(/\);?$/, '');
            return res.status(200).json(JSON.parse(isi));
        }
        if (req.method === 'POST') {
            const { koleksi, action, item, id } = req.body || {};
            if (!['pos_stok', 'pos_riwayat', 'pos_pelanggan'].includes(koleksi) || !['upsert', 'delete'].includes(action)) {
                return res.status(400).json({ ok: false });
            }
            await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ token, koleksi, action, item, id })
            });
            return res.status(200).json({ ok: true });
        }
        return res.status(405).json({ ok: false });
    } catch (err) {
        console.error(err);
        return res.status(502).json({ ok: false });
    }
}

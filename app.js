// ===== Lapisan data Firebase =====
firebase.initializeApp(firebaseConfig);
const fs = firebase.firestore(), au = firebase.auth();
const AWAL = { nama_app: 'Mojastip', nomor_wa: '', kontak: '', tarif_dasar: 8000, km_dasar: 3, tarif_per_km: 2000, km_maks: 15, faktor_jarak: 1.3, biaya_tambahan: 0, tambahan_aktif: false, persen_driver: 80 };
const ANGKA = ['harga', 'tarif_dasar', 'km_dasar', 'tarif_per_km', 'km_maks', 'faktor_jarak', 'biaya_tambahan', 'persen_driver'];
const rapikan = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, ANGKA.includes(k) ? Number(v) : v]));
const bungkus = async f => { try { return { data: await f() }; } catch (e) { return { data: null, error: { message: e.message } }; } };
const sesi = new Promise(ok => { const stop = au.onAuthStateChanged(u => { stop(); ok(u); }); });

function dari(tabel) {
  const saring = [], col = fs.collection(tabel);
  let satu = false, urut = null, batas = 0, tulis = null;
  const baris = d => ({ ...d.data(), id: d.id });
  async function jalan() {
    const id = saring.find(s => s[0] === 'id');
    if (tulis) {
      const [jenis, isi] = tulis;
      if (jenis === 'insert') await col.add({ aktif: true, ...rapikan(isi) });
      else if (tabel === 'pengaturan') await col.doc('utama').set(rapikan(isi), { merge: true });
      else await col.doc(String(id[2])).update(rapikan(isi));
      return null;
    }
    if (tabel === 'pengaturan') return { ...AWAL, ...(await col.doc('utama').get()).data() };
    if (id) { const d = await col.doc(String(id[2])).get(); return d.exists ? baris(d) : null; }
    // Hanya satu filter di server supaya tidak perlu index gabungan
    const utama = saring.find(s => s[0] === 'driver_id') || saring[0];
    let kueri = utama ? col.where(utama[0], utama[1], utama[2]) : col;
    if (!utama && tabel === 'pesanan') kueri = col.orderBy('nomor', 'desc').limit(batas || 50);
    let hasil = (await kueri.get()).docs.map(baris);
    for (const [k, op, v] of saring) hasil = hasil.filter(r => op === 'in' ? v.includes(r[k]) : r[k] === v);
    if (urut) {
      const [k, naik] = urut, kunci = k === 'id' ? 'nomor' : k;
      hasil.sort((x, y) => (typeof x[kunci] === 'number' ? x[kunci] - y[kunci] : String(x[kunci]).localeCompare(String(y[kunci]))) * (naik ? 1 : -1));
    }
    if (batas) hasil = hasil.slice(0, batas);
    return satu ? hasil[0] || null : hasil;
  }
  const o = {
    select: () => o,
    eq: (k, v) => (saring.push([k, '==', v]), o),
    in: (k, v) => (saring.push([k, 'in', v]), o),
    order: (k, opsi) => (urut = [k, opsi?.ascending !== false], o),
    limit: n => (batas = n, o),
    single: () => (satu = true, o),
    maybeSingle: () => (satu = true, o),
    insert: isi => (tulis = ['insert', isi], o),
    update: isi => (tulis = ['update', isi], o),
    then: (ok, no) => bungkus(jalan).then(ok, no)
  };
  return o;
}

const FUNGSI = {
  // Pesanan dibuat di server supaya harga dan ongkir tidak bisa diubah dari HP pelanggan
  async buat_pesanan(p) {
    const r = await fetch('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Server belum siap. Coba lagi nanti.');
    return j;
  },
  async ubah_status({ p_id, p_status }) { await fs.collection('pesanan').doc(p_id).update({ status: p_status }); },
  async lokasi_driver({ p_lat, p_lng }) {
    await fs.collection('profil').doc(au.currentUser.uid).update({ lat: p_lat, lng: p_lng, lokasi_waktu: new Date().toISOString() });
  },
  // Akun driver dibuat lewat koneksi kedua supaya admin tidak ikut keluar
  async tambah_driver({ p_email, p_password, p_nama, p_wa }) {
    const lain = firebase.apps.find(x => x.name === 'daftar') || firebase.initializeApp(firebaseConfig, 'daftar');
    const { user } = await lain.auth().createUserWithEmailAndPassword(p_email, p_password);
    await fs.collection('profil').doc(user.uid).set({ nama: p_nama, nomor_wa: p_wa, peran: 'driver', aktif: true });
    await lain.auth().signOut();
  }
};

const db = {
  from: dari,
  rpc: (nama, isi) => bungkus(() => FUNGSI[nama](isi)),
  auth: {
    getSession: async () => { await sesi; const u = au.currentUser; return { data: { session: u ? { user: { id: u.uid } } : null } }; },
    signInWithPassword: ({ email, password }) => bungkus(() => au.signInWithEmailAndPassword(email, password)),
    signOut: () => au.signOut()
  }
};
const $ = s => document.querySelector(s);
// Ikon garis yang sama dengan Mocatat (gaya Lucide)
const IKON = {"receipt": "<path d=\"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z\"/><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\"/><path d=\"M12 17.5v-11\"/>", "package": "<path d=\"m7.5 4.27 9 5.15\"/><path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/><path d=\"m3.3 7 8.7 5 8.7-5\"/><path d=\"M12 22V12\"/>", "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>", "bike": "<circle cx=\"18.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"5.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><path d=\"M12 17.5V14l-3-3 4-3 2 3h2\"/>", "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z\"/>", "utensils": "<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7\"/>", "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "send": "<path d=\"m22 2-7 20-4-9-9-4z\"/><path d=\"M22 2 11 13\"/>", "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>", "refresh": "<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/>", "log-out": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><polyline points=\"16 17 21 12 16 7\"/><line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\"/>", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>", "cart": "<circle cx=\"8\" cy=\"21\" r=\"1\"/><circle cx=\"19\" cy=\"21\" r=\"1\"/><path d=\"M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12\"/>", "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>"};
const ic = (n, s = 20) => `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IKON[n]}</svg>`;
const lembar = (judul, isi) => { $('#lembar').innerHTML = `<div class="modal-overlay" onclick="event.target===this&&tutup()"><div class="modal-box"><div class="modal-handle"></div><div class="modal-header"><h3>${judul}</h3><button type="button" class="btn-close" onclick="tutup()">${ic('x', 18)}</button></div>${isi}</div></div>`; };
const tutup = () => { $('#lembar').innerHTML = ''; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const waNo = n => String(n || '').replace(/\D/g, '').replace(/^0/, '62');
const waLink = (n, t) => `https://wa.me/${waNo(n)}?text=${encodeURIComponent(t || '')}`;
const peta = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
function km(a, b, c, d) {
  const r = x => x * Math.PI / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
const posisi = () => new Promise((ok, no) =>
  navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => no(new Error('Izinkan akses lokasi di browser')),
    { enableHighAccuracy: true, timeout: 15000 }));
async function q(query) {
  const { data, error } = await query;
  if (error) { alert(error.message); throw error; }
  return data;
}
async function masuk(e) {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: e.target.email.value, password: e.target.password.value });
  if (error) return alert('Login gagal: ' + error.message);
  location.reload();
}
async function keluar() { await db.auth.signOut(); location.reload(); }
async function profilSaya(peran) {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;
  const { data } = await db.from('profil').select('*').eq('id', session.user.id).maybeSingle();
  return data && data.peran === peran && data.aktif ? data : null;
}

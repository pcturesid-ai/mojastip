// Membuat pesanan: harga dan ongkir diambil dari database, bukan dari HP pelanggan.
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const AWAL = { tarif_dasar: 8000, km_dasar: 3, tarif_per_km: 2000, km_maks: 15, faktor_jarak: 1.3, biaya_tambahan: 0, tambahan_aktif: false, persen_driver: 80 };
class Salah extends Error {}
const teks = (v, maks) => String(v ?? '').trim().slice(0, maks);
const idSah = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(v);
const rad = x => x * Math.PI / 180;
const km = (a, b, c, d) => 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(
  Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2)));

function database() {
  if (!getApps().length) {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error('FIREBASE_SERVICE_ACCOUNT belum diisi');
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  return getFirestore();
}

async function buat(fs, b) {
  const nama = teks(b.p_nama, 80), wa = teks(b.p_wa, 20), alamat = teks(b.p_alamat, 300), catatan = teks(b.p_catatan, 300);
  const { p_lat: lat, p_lng: lng, p_items: items } = b;
  if (!nama || !wa || !alamat) throw new Salah('Nama, nomor WA, dan alamat wajib diisi');
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Salah('Lokasi belum valid');
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) throw new Salah('Keranjang tidak valid');
  if (!items.every(i => i && idSah(i.id) && Number.isInteger(i.jumlah) && i.jumlah >= 1 && i.jumlah <= 50)) throw new Salah('Jumlah harus 1 sampai 50');

  const produk = await Promise.all(items.map(i => fs.collection('produk').doc(i.id).get()));
  if (produk.some(d => !d.exists || !d.data().aktif)) throw new Salah('Ada produk yang sudah tidak tersedia');
  const tempatId = produk[0].data().tempat_id;
  if (produk.some(d => d.data().tempat_id !== tempatId)) throw new Salah('Satu pesanan hanya dari satu tempat');
  const t = (await fs.collection('tempat').doc(String(tempatId)).get()).data();
  if (!t || !t.aktif) throw new Salah('Tempat sedang tutup');

  const s = { ...AWAL, ...(await fs.collection('pengaturan').doc('utama').get()).data() };
  const jarak_km = Math.round(km(t.lat, t.lng, lat, lng) * s.faktor_jarak * 10) / 10;
  if (jarak_km > s.km_maks) throw new Salah(`Di luar jangkauan (${jarak_km} km)`);
  const ongkir = s.tarif_dasar + Math.ceil(Math.max(jarak_km - s.km_dasar, 0)) * s.tarif_per_km + (s.tambahan_aktif ? s.biaya_tambahan : 0);
  const pesanan_item = produk.map((d, n) => ({ nama: d.data().nama, harga: d.data().harga, jumlah: items[n].jumlah }));
  const subtotal = pesanan_item.reduce((a, i) => a + i.harga * i.jumlah, 0);

  const hitung = fs.collection('meta').doc('pesanan');
  const nomor = await fs.runTransaction(async tx => {
    const n = ((await tx.get(hitung)).data()?.terakhir || 0) + 1;
    tx.set(hitung, { terakhir: n });
    tx.set(fs.collection('pesanan').doc(String(n)), {
      nomor: n, dibuat: new Date().toISOString(), nama, nomor_wa: wa, alamat, catatan, lat, lng,
      tempat: { nama: t.nama, alamat: t.alamat || '', lat: t.lat, lng: t.lng }, pesanan_item,
      jarak_km, subtotal, ongkir, bagian_driver: Math.floor(ongkir * s.persen_driver / 100),
      total: subtotal + ongkir, status: 'menunggu_konfirmasi', driver_id: null
    });
    return n;
  });
  return { id: nomor, jarak_km, subtotal, ongkir, total: subtotal + ongkir };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak didukung' });
  try {
    res.status(200).json(await buat(database(), req.body || {}));
  } catch (e) {
    if (e instanceof Salah) return res.status(400).json({ error: e.message });
    console.error(e);
    res.status(500).json({ error: 'Server belum siap. Coba lagi nanti.' });
  }
};

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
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

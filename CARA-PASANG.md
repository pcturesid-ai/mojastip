# Pasang Mojastip (Firebase + Vercel)

1. Firebase: buat Firestore (Jakarta, production) dan aktifkan Authentication > Email/Password.
2. Firestore > Rules: ganti semua isinya dengan isi `firestore.rules` > Publish.
3. Authentication > Users > Add user (email + password) untuk admin. Salin User UID-nya.
4. Firestore > Data > Start collection `profil`, Document ID = User UID, field:
   - `nama` (string) Admin
   - `peran` (string) admin
   - `aktif` (boolean) true
5. Firebase > Project settings > Service accounts > Generate new private key (file JSON, RAHASIA).
6. Vercel > project mojastip > Settings > Environment Variables:
   `FIREBASE_SERVICE_ACCOUNT` = seluruh isi file JSON. Lalu Redeploy.
   Jangan pernah upload file JSON itu ke GitHub atau chat.
7. Buka /admin.html: isi Setelan (nomor WA), Tempat, Produk, lalu Driver.

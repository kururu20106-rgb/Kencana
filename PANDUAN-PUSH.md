# Push Notification Pemberitahuan — KCA 10,2

Push ini membuat pemberitahuan tetap masuk walau aplikasi/PWA tertutup.
Sisi website dan service worker sudah siap di kode, tetapi push **belum
aktif** sampai 4 langkah sekali di bawah selesai: VAPID key, server
pengirim Cloudflare, isi `push-config.js`, dan Publish rules token.

Jangan kirim private key/service account ke chat, GitHub, atau ZIP.
File service account hanya ditempel sebagai **Secret** di Cloudflare.

## Kenapa Cloudflare Worker, bukan Cloud Functions?
Cloud Functions for Firebase butuh project Blaze (billing/kartu).
Cloudflare Workers Free cukup untuk kelas ini: pengirim hanya jalan
saat Admin membuat pemberitahuan, dan pengiriman dibagi per 35 perangkat
supaya aman dari batas gratis. FCM sendiri gratis.

## Langkah 1 — Buat VAPID key + catat config web (Firebase Console)
1. Buka Firebase Console → project Kencana → ikon gerigi **Project settings**.
2. Tab **Cloud Messaging** → bagian **Web configuration** →
   **Web Push certificates** → **Generate key pair**.
3. Salin **public key** VAPID yang muncul. Ini kunci publik, boleh di GitHub.
4. Tab **General** → bagian **Your apps** → aplikasi Web → salin nilai
   `messagingSenderId` dan `appId` dari `firebaseConfig`.
   (`apiKey`, `authDomain`, `projectId` sudah terisi di `push-config.js`.)

## Langkah 2 — Buat service account key (Firebase Console)
1. **Project settings** → tab **Service accounts** → **Generate new private key**.
2. File JSON terunduh. Simpan baik-baik, jangan kirim ke siapa pun,
   jangan upload ke GitHub. File ini hanya untuk Langkah 3.
3. Di tab **Cloud Messaging**, pastikan **Firebase Cloud Messaging API**
   dalam keadaan enabled.

## Langkah 3 — Pasang server pengirim (Cloudflare, gratis)
Cara paling gampang lewat dashboard:
1. Daftar/masuk Cloudflare → **Workers & Pages** → **Create** → **Worker**.
   Nama misalnya `kca-10-2-push`, lalu Deploy.
2. **Edit code**: hapus isi bawaan, tempel seluruh isi
   `push-server/cloudflare-worker.js`, lalu **Deploy**.
3. Buka Worker → **Settings** → **Variables and Secrets**:
   - Tambah variabel biasa `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_URL`,
     `ADMIN_EMAIL`, `ALLOWED_ORIGIN` dengan nilai seperti di
     `push-server/wrangler.toml`.
   - Tambah **Secret** bernama `FIREBASE_SERVICE_ACCOUNT_JSON`,
     isinya seluruh isi file JSON service account dari Langkah 2.
4. Catat URL Worker, bentuknya `https://kca-10-2-push.<akun>.workers.dev`.

Cara terminal (kalau punya Node): di folder `push-server` jalankan
`npx wrangler deploy`, lalu
`npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON`
dan tempel isi JSON saat diminta. Nilai variabel biasa sudah ada di
`wrangler.toml`.

## Langkah 4 — Isi push-config.js + Publish rules
1. Di `push-config.js` ganti 4 nilai `ISI_...`:
   `vapidKey` (Langkah 1), `workerUrl` (URL Worker Langkah 3),
   `messagingSenderId`, dan `appId` (Langkah 1).
2. Upload ke GitHub repo Kencana: `index.html`, `sw.js`,
   `push-config.js`, `manifest.webmanifest`, `database.rules.json`,
   `PANDUAN-PERSETUJUAN.md`, `PANDUAN-PUSH.md`.
   Ikon yang sudah ada di repo tidak berubah.
   Folder `push-server/` tidak wajib diupload ke GitHub Pages;
   kodenya sudah ditempel di Cloudflare.
3. Firebase Console → **Realtime Database → Rules**: tempel
   `database.rules.json` terbaru → **Publish**. Rules baru menambah
   jalur `push_tokens`: akun disetujui hanya menulis/menghapus token
   perangkatnya sendiri, akun menunggu/ditolak tidak bisa.

## Cara siswa mengaktifkan
1. Buka website KCA, masuk Google, tunggu disetujui Admin utama.
2. **Pengaturan → Aktifkan notifikasi** → izinkan.
   Di iPhone/iPad: pasang dulu lewat **Bagikan → Tambah ke Layar Utama**
   (iOS 16.4+), buka dari ikon KCA, baru aktifkan di sana.
3. Satu akun bisa aktif di beberapa perangkat. Tombol
   **Nonaktifkan notifikasi di perangkat ini** dan Keluar akun
   menghapus token perangkat itu.

## Cara kerja + keamanan
- Admin membuat pemberitahuan → website meminta Worker mengirim push.
- Worker memverifikasi ID token Firebase Admin, lalu mengecek peran dan
  status persetujuan dari database. Isi pemberitahuan dibaca Worker dari
  database, jadi browser tidak bisa mengarang isi push.
- Push hanya ke token akun yang disetujui, bukan ke Admin pembuatnya.
  Akun menunggu/ditolak tidak didaftarkan dan tidak menerima push.
- Saat website terbuka, yang tampil kartu + MP3 + suara AI yang sudah
  ada; notifikasi sistem tidak dobel. Saat tertutup/latar belakang,
  service worker menampilkan notifikasi; diketuk membuka Pemberitahuan.
- Token yang sudah tidak valid dibersihkan otomatis oleh Worker.
- Bunyi notifikasi saat tertutup mengikuti bunyi notifikasi HP siswa;
  MP3 kelas + suara AI hanya berbunyi saat website terbuka.

## Uji setelah terpasang
1. Di HP siswa yang disetujui: aktifkan notifikasi, tutup aplikasi total.
2. Admin buat pemberitahuan baru dari perangkat lain.
3. Notifikasi harus masuk di HP siswa; ketuk → membuka Pemberitahuan.
4. Ulangi dengan akun menunggu: tidak boleh ada notifikasi masuk.

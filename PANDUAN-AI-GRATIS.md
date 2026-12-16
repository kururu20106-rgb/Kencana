# Panduan Asisten AI Gratis KCA 10,2

Asisten AI umum KCA memakai **Cloudflare Workers AI paket Free**. Website tetap
bisa memakai Asisten KCA lokal sebelum langkah ini selesai.

## Yang perlu diketahui dulu

- Paket Free Workers AI memberi alokasi **10.000 Neurons per hari**.
- Kuota reset setiap hari pukul **00.00 UTC**, yaitu **07.00 WIB**.
- Model utama: `@cf/google/gemma-4-26b-a4b-it` dengan thinking dimatikan
  (`enable_thinking: false`) agar jawabannya tidak kosong. Bila model utama
  kosong atau error, Worker mencoba model cadangan gratis
  `@cf/google/gemma-3-12b-it` satu kali.
- Pertanyaan data kelas yang pasti, misalnya saldo kas dan jadwal, tetap
  dijawab lokal oleh website agar akurat dan hemat kuota.
- Jawaban AI umum secara bawaan singkat (1-4 kalimat atau maksimal 5 poin
  pendek), tanpa markdown bintang/heading/tabel. Jawaban panjang hanya bila
  pengguna eksplisit meminta detail/lengkap.
- Kalau kuota gratis habis, AI umum berhenti sementara sampai reset.
  Asisten lokal tetap jalan.
- Tetap di paket **Workers Free** dan jangan aktifkan Workers Paid/billing
  bila tidak mau ada tagihan. Pada paket Free, permintaan melewati kuota
  gagal, bukan otomatis ditagih.
- **Jangan kirim password, token, API key, atau private key ke chat/GitHub.**
  Yang nanti dikirim ke asisten hanya URL Worker publik.

## Langkah 1 — Buat atau login Cloudflare

1. Buka https://dash.cloudflare.com/
2. Buat akun gratis atau login.
3. Pilih paket **Free** bila diminta. Jangan pilih Workers Paid.

## Langkah 2 — Buat Worker

1. Di dashboard Cloudflare, buka **Workers & Pages**.
2. Pilih **Create application** atau **Create Worker**.
3. Beri nama, misalnya `kca-ai-gratis`.
4. Deploy Worker contohnya dulu bila Cloudflare memintanya.

## Langkah 3 — Tempel kode Worker

1. Buka Worker `kca-ai-gratis`.
2. Pilih **Edit code**.
3. Hapus kode contoh.
4. Salin seluruh isi file `ai-server/cloudflare-worker.js` dari repo Kencana.
5. Tempel ke editor Worker.

## Langkah 4 — Aktifkan binding AI

Binding ini yang menghubungkan Worker ke Workers AI tanpa API key.

1. Di Worker, buka **Settings**.
2. Cari **Bindings**.
3. Pilih **Add binding**.
4. Pilih **Workers AI**.
5. Isi nama binding persis: `AI`
6. Simpan.

Bila memakai Wrangler dari komputer, binding yang sama sudah ada di
`ai-server/wrangler.toml`.

## Langkah 5 — Deploy

1. Kembali ke editor kode Worker.
2. Tekan **Deploy**.
3. Setelah selesai, salin URL publik Worker, bentuknya kira-kira:
   `https://kca-ai-gratis.namaakun.workers.dev`

## Langkah 6 — Kirim URL Worker ke asisten

Kirim **URL Worker publiknya saja** ke asisten. Asisten akan mengisi
`ai-config.js`, menguploadnya ke GitHub Kencana, dan mengecek website live.

Jangan kirim:

- password Cloudflare;
- API token;
- API key;
- private key;
- isi halaman billing.

## Setelah aktif

- Siswa dan admin yang sudah disetujui bisa bertanya umum, misalnya
  “Jelaskan fotosintesis dengan bahasa sederhana” atau “Beri ide dekorasi
  kelas yang murah”.
- Akun yang belum disetujui tidak bisa memakai AI umum.
- Perintah “Andi bayar uang kas 3000” tetap memakai parser lokal dan kartu
  konfirmasi admin. AI umum tidak langsung mencatat pembayaran.
- Jawaban AI bisa dibacakan memakai pengaturan suara Asisten KCA yang sudah ada.
- Ada tombol hapus chat di panel asisten.

## Kalau AI umum tidak menjawab

1. Cek URL Worker di `ai-config.js` sudah benar.
2. Cek binding bernama `AI` sudah aktif.
3. Cek kuota Workers AI hari itu belum habis.
4. Coba pertanyaan data kelas, misalnya “Saldo kas berapa?” untuk memastikan
   asisten lokal tetap jalan.

## Memperbarui kode Worker yang sudah jalan

Kode Worker di GitHub **tidak** otomatis mengubah Worker yang live di
Cloudflare. Setiap ada perbaikan `ai-server/cloudflare-worker.js`, pemilik
akun Cloudflare perlu menempel ulang kodenya sendiri:

1. Buka https://dash.cloudflare.com/ lalu login.
2. Buka **Workers & Pages** → Worker `kca-ai-gratis`.
3. Pilih **Edit code**.
4. Hapus semua kode lama di editor (di HP: putar mendatar, pakai menu
   **Command Palette** → `>Select All`, lalu hapus).
5. Salin seluruh isi terbaru `ai-server/cloudflare-worker.js` dari repo
   Kencana, lalu tempel ke editor.
6. Tekan **Deploy** dan tunggu sampai selesai.
7. Binding `AI` tidak perlu dibuat ulang.
8. Buka website KCA, login akun yang sudah disetujui, lalu coba tanya
   “Kirim aku soal MTQ yang mudah”.

## Kode error dan cek health Worker

Bila AI umum gagal, pesan di Asisten KCA sekarang menampilkan kode aman,
misalnya `(kode: ai_model_error)`. Kode itu aman dikirim lewat screenshot;
isinya bukan token atau data pribadi. Arti kode yang umum:

- `ai_binding_missing`: binding Workers AI bernama `AI` belum aktif.
- `ai_model_error`: model utama dan cadangan error.
- `ai_empty_reply`: model utama dan cadangan sama-sama menjawab kosong.
- `quota_exhausted`: kuota AI gratis hari itu habis.
- `timeout`: AI kelamaan menjawab.
- `network`: jaringan browser gagal menghubungi Worker.
- `http_502` dan sejenisnya: Worker menjawab dengan status HTTP itu.

Worker juga punya cek health aman: permintaan `GET` dari origin website KCA
mengembalikan JSON berisi `ok`, `ai_binding`, `model`, dan `fallback_model`,
tanpa login dan tanpa rahasia. Origin lain tetap ditolak, dan pertanyaan AI
lewat `POST` tetap wajib login akun yang sudah disetujui.

# Persetujuan Akun Baru — KCA 10,2

## Alur baru
1. Siswa masuk dengan Google. Akun baru otomatis tercatat **menunggu persetujuan** dan belum bisa melihat isi kelas.
2. Di layar menunggu ada tombol **Chat Admin di WhatsApp** dengan pesan otomatis berisi nama dan email akun.
3. Admin utama membuka **Pengaturan → Persetujuan Akun Baru**, mengisi **nama absensi** (terisi awal dari nama Google, bisa diubah), memilih menghubungkan ke anggota yang sudah ada atau membuat anggota baru, lalu menekan **Setujui**. Tombol **Tolak** membuat akun tetap terkunci.
4. Setelah disetujui, siswa masuk sebagai Siswa dan baris dirinya tertandai **Kamu** di absensi, kas, rekap, dan ranking.
5. Akun lama yang sudah punya peran sebelum perubahan ini tetap bisa masuk (dianggap sudah disetujui). Hanya admin utama yang bisa menyetujui/menolak dan mengubah peran.

## Wajib: pasang Aturan database baru
File website ini memakai **Realtime Database** (bukan Firestore), jadi file aturannya `database.rules.json`.

1. Buka Firebase Console → project Kencana → **Realtime Database** → tab **Rules**.
2. Hapus isi lama, tempel seluruh isi `database.rules.json`, lalu **Publish**.
3. Tanpa langkah ini, layar menunggu hanya menyembunyikan tampilan; akun pending secara teknis masih mungkin membaca data bila aturan lama longgar. Dengan rules baru, akun pending/ditolak benar-benar ditolak database.

## Isi rules
- Akun baru hanya boleh membuat dokumen akunnya sendiri berstatus `menunggu` sebagai Siswa.
- Hanya admin utama yang mengubah status, peran, dan tautan nama absensi, serta membaca daftar semua akun.
- Data kelas hanya bisa dibaca akun yang disetujui (atau akun lama tanpa status) dan hanya bisa ditulis Admin yang disetujui/admin utama.

## Reaksi hati + komentar Memori Kelas
- Setiap kenangan (foto atau video pendek) bisa diberi hati dan komentar oleh akun yang sudah disetujui. Satu akun hanya satu hati per kenangan.
- Data reaksi/komentar disimpan di jalur terpisah `sosial_memori`, bukan di data kelas yang hanya boleh ditulis Admin.
- Rules baru: akun disetujui boleh membaca reaksi/komentar; hanya boleh menulis/menghapus hati dan komentar miliknya sendiri; admin utama boleh menghapus komentar siapa pun dan membersihkan reaksi/komentar saat kenangan dihapus; akun menunggu/ditolak tidak bisa membaca atau menulis.
- **Wajib Publish rules baru lagi** di Firebase Console → Realtime Database → Rules, sama seperti langkah di atas, supaya hati/komentar bisa tersimpan bersama.
- Video pendek di Memori Kelas: maksimal 30 detik dan 6 MB. File video disimpan terpisah (`memori_video`) dan baru diunduh saat diputar, jadi daftar kenangan tetap ringan.

## Fitur baru: kalender, statistik, album Memori, pengingat kas
- **Kalender Kelas**: Admin menambah/mengubah/menghapus acara (judul, tanggal, jam, tempat, keterangan). Ulang tahun tampil dari tanggal lahir yang diisi Admin di menu Anggota. Acara dan ulang tahun terdekat tampil ringkas di Beranda. Siswa hanya melihat.
- **Statistik Kelas**: grafik kehadiran dan kas masuk per bulan (6 bulan terakhir) dari data absensi dan kas. Akun yang disetujui bisa melihat.
- **Memori Kelas**: kenangan punya album (Kunjungan, Lomba, Ulang Tahun, Lainnya, atau album baru buatan Admin), bisa dicari, difilter album dan foto/video, diurutkan terbaru/terlama. Admin bisa mengubah kenangan tanpa menghapus hati/komentar, dan upload banyak foto sekaligus (maksimal 10 foto; video tetap satu per kenangan, maksimal 30 detik dan 6 MB).
- **Pengingat kas WhatsApp**: di halaman Uang Kas, Admin melihat yang belum/kurang bayar minggu ini, bisa kirim WhatsApp per siswa (nomor diisi Admin di menu Anggota) atau salin pesan untuk grup.
- Semua data fitur ini memakai jalur data kelas yang sama (`kencana_biru`, kalender di `kencana_biru_kalender`): hanya akun disetujui yang bisa membaca, hanya Admin disetujui/admin utama yang bisa menulis. Reaksi/komentar tetap di jalur `sosial_memori` yang aman.
- **Cukup Publish `database.rules.json` terbaru ini sekali** di Firebase Console → Realtime Database → Rules. Publish yang sama ini sekaligus mengaktifkan persetujuan akun, hati/komentar, dan semua fitur baru di atas. Tidak ada jadwal piket.

## Notifikasi suara pemberitahuan (MP3 + suara AI)
- Saat Admin membuat pemberitahuan baru, siswa yang sudah disetujui dan sedang membuka website mendengar bunyi MP3, lalu suara AI bahasa Indonesia membacakan judul dan isinya. Kartu notifikasi melayang tampil dengan tombol Lihat dan Tutup, plus penanda Baru di tab Info.
- Di **Pengaturan → Notifikasi Suara Pemberitahuan** tiap perangkat bisa memilih Aktif/Nonaktif, Bunyi saja atau Bunyi + suara AI, dan Tes suara. Browser baru mengizinkan suara setelah layar diketuk sekali; ada tombol Aktifkan suara bila belum.
- MP3 lonceng bawaan tertanam di file website. Admin utama bisa mengunggah MP3 sendiri di Pengaturan (maksimal 512 KB dan 10 detik) atau kembali ke MP3 bawaan; MP3 pilihan tersimpan bersama di `kencana_biru/notif_mp3`, jadi semua siswa mendengar bunyi yang sama.
- Pemberitahuan lama tidak dibacakan ulang saat login/refresh, hanya ditandai Baru. Admin tidak dibacakan pemberitahuan buatannya sendiri. Akun menunggu/ditolak tidak menerima isi pemberitahuan.
- Notifikasi saat tab di latar belakang memakai izin Notification browser.
- Fitur suara ini memakai jalur data kelas yang sudah aman, jadi **tidak perlu Publish rules lagi** untuk suaranya.

## Push notification saat aplikasi tertutup (FCM)
- Sisi website, service worker (`sw.js`), token per perangkat, dan server pengirim Cloudflare Worker sudah disiapkan. Push belum aktif sampai VAPID key dibuat, Worker dipasang dengan secret service account, `push-config.js` diisi, dan rules token di-Publish. Langkah lengkapnya di `PANDUAN-PUSH.md`.
- Siswa yang disetujui mengaktifkan lewat **Pengaturan → Aktifkan notifikasi**. Akun menunggu/ditolak tidak didaftarkan dan tidak menerima push.
- Rules terbaru menambah jalur `push_tokens`, jadi **Publish `database.rules.json` terbaru sekali lagi** setelah file push terupload.

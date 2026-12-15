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

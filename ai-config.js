/* Konfigurasi publik Asisten AI gratis KCA 10,2.
 *
 * Isi endpoint dengan URL Worker publik setelah Worker dideploy, contoh:
 * endpoint: "https://kca-ai-gratis.namaakun.workers.dev"
 *
 * File ini BOLEH ada di GitHub karena hanya berisi URL publik.
 * JANGAN pernah menaruh password, token, API key, atau private key di sini.
 * Selama endpoint kosong, Asisten KCA tetap bekerja lokal dari data kelas.
 */
(function (root) {
  root.KCA_AI_CONFIG = {
    endpoint: "https://kca-ai-gratis.kururu20106.workers.dev"
  };
})(typeof self !== "undefined" ? self : window);

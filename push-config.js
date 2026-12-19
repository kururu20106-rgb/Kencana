/* Konfigurasi publik push KCA 10,2.
   Isi 4 nilai ISI_... setelah langkah di PANDUAN-PUSH.md.
   File ini BOLEH ada di GitHub: isinya kunci publik, bukan sandi.
   JANGAN pernah menaruh private key/service account di file ini. */
(function (root) {
  root.KCA_PUSH_CONFIG = {
    vapidKey: "ISI_VAPID_PUBLIC_KEY",
    workerUrl: "ISI_URL_CLOUDFLARE_WORKER",
    firebase: {
      apiKey: "AIzaSyAmSPYVBF4Lx5sdoLiJgMywE3NlsH3UBHk",
      authDomain: "kencana-dxl.firebaseapp.com",
      projectId: "kencana-dxl",
      messagingSenderId: "254357931663",
      appId: "1:254357931663:web:d6fd0ec4bcca96f57d52fa"
    }
  };
})(typeof self !== "undefined" ? self : window);

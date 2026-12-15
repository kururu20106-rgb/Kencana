/* Konfigurasi publik push KCA 10,2.
   Isi 4 nilai ISI_... setelah langkah di PANDUAN-PUSH.md.
   File ini BOLEH ada di GitHub: isinya kunci publik, bukan sandi.
   JANGAN pernah menaruh private key/service account di file ini. */
(function (root) {
  root.KCA_PUSH_CONFIG = {
    vapidKey: "ISI_VAPID_PUBLIC_KEY",
    workerUrl: "ISI_URL_CLOUDFLARE_WORKER",
    firebase: {
      apiKey: "AIzaSyCjE66lGZ3cBOQDv5Ap7HS_GZicdbSHb_k",
      authDomain: "kencana-7b568.firebaseapp.com",
      projectId: "kencana-7b568",
      messagingSenderId: "ISI_MESSAGING_SENDER_ID",
      appId: "ISI_APP_ID"
    }
  };
})(typeof self !== "undefined" ? self : window);

# TipKita — Tip Jar Kreator & UMKM di Stellar

**Live demo:** https://rikki403.github.io/tipkita-stellar/
**Network:** Stellar testnet (XLM di demo ini tidak bernilai uang)

TipKita mengubah alamat Stellar menjadi halaman tip yang bisa dibagikan untuk
kreator dan UMKM Indonesia. Pendukung bisa mengirim tip XLM **langsung dari
browser, tanpa ekstensi dan tanpa daftar**: browser membuat keypair testnet
sementara, Friendbot mengisi saldonya, lalu pembayaran bermemo ditandatangani
secara lokal dengan Stellar JS SDK dan dikirim ke Horizon. Pesan pendukung
tampil di dinding tip yang dibaca langsung dari data on-chain.

![TipKita desktop](docs/screenshot-desktop.png)

## Fitur

- **Halaman kreator** — cover, avatar, QR code pembayaran (URI SEP-7),
  salin alamat/link, link explorer, target dukungan (goal bar).
- **Kirim tip dari browser** — preset nominal + nominal bebas, nama + pesan
  (memo on-chain maks. 28 byte, ada penghitung byte), langkah progres,
  confetti + toast saat tip tercatat, link transaksi ke explorer.
- **Wallet sendiri** — tombol SEP-7 (`web+stellar:pay`) dan QR untuk wallet
  Stellar yang sudah dimiliki pendukung.
- **Dinding tip live** — pembayaran XLM masuk dibaca dari Horizon
  (`payments().forAccount().join('transactions')`), memo didekode dari
  transaksi, lengkap dengan link tx.
- **Statistik & leaderboard** — total XLM, jumlah tip, jumlah pendukung,
  masuk hari ini, ticker tip terbaru, pendukung teratas.
- **Buat halaman sendiri** — isi nama + alamat Stellar, link halaman langsung
  jadi dari parameter URL (`?name=...&addr=G...`), tanpa server dan tanpa daftar.

## Cara menjalankan

```bash
npm install
npm run dev      # pengembangan lokal (Vite)
npm run build    # build statis ke dist/
npm run preview  # pratinjau hasil build
```

Tidak perlu environment variable atau API key. Aplikasi berbicara langsung ke:

- Horizon testnet: `https://horizon-testnet.stellar.org`
- Friendbot: `https://friendbot.stellar.org`

## Arsitektur

Situs statis (Vite + vanilla JS) yang di-deploy ke GitHub Pages dari branch
`gh-pages` (hasil `npm run build`). Semua logika Stellar memakai SDK resmi
[`@stellar/stellar-sdk`](https://www.npmjs.com/package/@stellar/stellar-sdk):

1. `Keypair.random()` membuat akun pendukung sementara di browser.
2. Friendbot mendanai akun testnet tersebut.
3. `TransactionBuilder` + `Operation.payment` + `Memo.text` membangun
   transaksi; ditandatangani lokal, dikirim via `server.submitTransaction()`
   (dengan retry untuk kegagalan jaringan sementara).
4. Dinding tip membaca `server.payments().forAccount(creator).join('transactions')`;
   memo diambil dari `transaction_attr.memo` pada record hasil join.

Tidak ada backend dan tidak ada dana yang ditahan perantara: tip masuk
langsung ke alamat kreator. Pindah ke mainnet cukup mengganti endpoint
Horizon dan `Networks.TESTNET` menjadi `Networks.PUBLIC` (plus mengganti
alur Friendbot dengan wallet pendukung sungguhan).

## Bukti on-chain (testnet)

Akun kreator demo: `GDBGS3BYHMJSYMSIF2KW7SXL4QCOKSWK4OW2L3E3J35I2DUC4GQ7DQGJ`
([explorer](https://stellar.expert/explorer/testnet/account/GDBGS3BYHMJSYMSIF2KW7SXL4QCOKSWK4OW2L3E3J35I2DUC4GQ7DQGJ))

Tip seed yang dikirim ke akun demo (detail lengkap di
[`docs/evidence.json`](docs/evidence.json)):

| Nominal | Memo | Tx |
| --- | --- | --- |
| 25 XLM | Raka: THR-nya mantap! | [`740bc4ac…`](https://stellar.expert/explorer/testnet/tx/740bc4ac077c15a7748f44f44da79d56aded8e2e26aecd7aa2c577d4b25ed210) |
| 50 XLM | Sari: gas terus broh | [`3aa33819…`](https://stellar.expert/explorer/testnet/tx/3aa33819d050707a8b29aa4946d236929f34463a76e221737af026b7996b8b21) |
| 10 XLM | Andi: bengkel lucu bgt | [`65877a80…`](https://stellar.expert/explorer/testnet/tx/65877a80a4f40d139fe1d508b7c1581826a52ba0c656fc0dfb8a2cbe1d71de76) |
| 100 XLM | Wawan: ditunggu eps baru | [`43b9bf72…`](https://stellar.expert/explorer/testnet/tx/43b9bf72e7ac302a323fb62da012646c9ec2672b0cd6babcd7b40309a6e2332e) |
| 5 XLM | Ratna: hooknya dapet! | [`c7b62d2e…`](https://stellar.expert/explorer/testnet/tx/c7b62d2ef5c8cb842dccd7e5943e6a9a9b9340771c64caa434304526b993e058) |
| 15 XLM | Bima: animasinya keren | [`11d91d99…`](https://stellar.expert/explorer/testnet/tx/11d91d999a0f26a2b7f188bb725caf68fe7f9dcea0eca77a5c04826dfb6efce5) |
| 30 XLM | Dewi: semangat terus ya | [`b2e3a730…`](https://stellar.expert/explorer/testnet/tx/b2e3a730f82dee2982a7e76c4223f49c97023f3118a25294dce9b7e0e42c4838) |

Alur kirim tip dari UI juga diuji end-to-end di browser (akun dibuat,
didanai Friendbot, pembayaran terkirim, dinding tip ter-refresh), contoh tx:
[`cdda1068…`](https://stellar.expert/explorer/testnet/tx/cdda106810010eed947470c7aa730073dcd5c3ae1809871d3a3a3377f5888104).

Seed ulang akun demo: `npm run seed:demo` (secret demo ditulis di luar repo
dan tidak pernah di-commit).

## Screenshot

| Desktop | Mobile |
| --- | --- |
| ![Desktop](docs/screenshot-desktop.png) | ![Mobile](docs/screenshot-mobile.png) |

## Lisensi

MIT — lihat [LICENSE](LICENSE).

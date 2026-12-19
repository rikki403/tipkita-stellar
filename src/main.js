import {
  Horizon, Keypair, TransactionBuilder, Operation, Asset, Memo, Networks, BASE_FEE, StrKey,
} from '@stellar/stellar-sdk';
import QRCode from 'qrcode';
import './style.css';

const HORIZON_URL = 'https://horizon-testnet.stellar.org';
const FRIENDBOT_URL = 'https://friendbot.stellar.org';
const EXPLORER_TX = 'https://stellar.expert/explorer/testnet/tx/';
const EXPLORER_ACCOUNT = 'https://stellar.expert/explorer/testnet/account/';
const DEMO = { name: 'Animora Studio', addr: 'GDBGS3BYHMJSYMSIF2KW7SXL4QCOKSWK4OW2L3E3J35I2DUC4GQ7DQGJ' };

const server = new Horizon.Server(HORIZON_URL);
const params = new URLSearchParams(location.search);
const creator = {
  name: (params.get('name') || DEMO.name).slice(0, 60),
  addr: params.get('addr') || DEMO.addr,
};
const isDemo = creator.addr === DEMO.addr && !params.get('addr');
const addrValid = StrKey.isValidEd25519PublicKey(creator.addr);

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortAddr = (a) => `${a.slice(0, 6)}…${a.slice(-6)}`;
const fmtXlm = (n) => `${Number(n).toLocaleString('id-ID', { maximumFractionDigits: 7 })} XLM`;
const byteLen = (s) => new TextEncoder().encode(s).length;

function sep7Uri(amount, memo) {
  const q = new URLSearchParams({ destination: creator.addr });
  if (amount) q.set('amount', amount);
  if (memo) { q.set('memo', memo); q.set('memo_type', 'MEMO_TEXT'); }
  return `web+stellar:pay?${q.toString()}`;
}

function relativeTime(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

document.querySelector('#app').innerHTML = `
<header class="topbar">
  <a class="brand" href="./">
    <span class="brand-mark">T</span>
    <span>TipKita</span>
  </a>
  <span class="badge-testnet">Stellar Testnet</span>
</header>

<main>
  <section class="hero">
    <div class="hero-copy">
      <p class="eyebrow">Tip jar kreator &amp; UMKM Indonesia</p>
      <h1>Dukung kreator favoritmu, langsung on-chain.</h1>
      <p class="lede">TipKita mengubah alamat Stellar jadi halaman tip yang bisa dibagikan.
      Pendukung kirim XLM langsung dari browser — tanpa ekstensi, tanpa daftar — dan pesannya
      tampil di dinding tip secara real-time dari data Horizon.</p>
      <div class="hero-stats">
        <div><strong id="stat-total">—</strong><span>total tip masuk</span></div>
        <div><strong id="stat-count">—</strong><span>tip terkirim</span></div>
        <div><strong id="stat-supporters">—</strong><span>pendukung</span></div>
        <div><strong id="stat-today">—</strong><span>masuk hari ini</span></div>
      </div>
    </div>

    <article class="creator-card" aria-label="Halaman kreator">
      <div class="cover" aria-hidden="true"><span class="cover-chip">Halaman tip resmi</span></div>
      <div class="creator-head">
        <div class="avatar" aria-hidden="true">${esc(creator.name.trim().charAt(0).toUpperCase() || 'T')}</div>
        <div>
          <h2>${esc(creator.name)}</h2>
          <p>${isDemo ? 'Halaman demo TipKita' : 'Kreator di TipKita'}</p>
        </div>
      </div>
      ${addrValid ? `
      <img id="qr" class="qr" alt="QR code alamat pembayaran Stellar ${esc(creator.name)}" width="220" height="220" />
      <p class="qr-caption">Scan dengan wallet Stellar, atau kirim dari form di bawah</p>
      <div class="addr-row">
        <code title="${esc(creator.addr)}">${esc(shortAddr(creator.addr))}</code>
        <button class="btn btn-ghost btn-small" id="copy-addr" type="button">Salin alamat</button>
      </div>
      <div class="goal">
        <div class="goal-head"><span>Target dukungan</span><strong id="goal-label">— / 500 XLM</strong></div>
        <div class="goal-bar"><div id="goal-fill"></div></div>
      </div>
      <div class="card-actions">
        <button class="btn btn-secondary" id="copy-link" type="button">Salin link halaman</button>
        <a class="btn btn-ghost" href="${EXPLORER_ACCOUNT}${esc(creator.addr)}" target="_blank" rel="noopener">Lihat di explorer</a>
      </div>` : `
      <p class="error-box">Alamat Stellar di link ini tidak valid. Periksa kembali parameter <code>addr</code>.</p>`}
    </article>
  </section>

  <div class="ticker" aria-label="Tip terbaru"><div class="ticker-track" id="ticker-track"><span>Memuat tip terbaru dari Horizon…</span></div></div>

  <section class="grid">
    <article class="panel" id="tip-panel">
      <h2>Kirim tip</h2>
      <p class="panel-sub">Kami buatkan akun testnet sementara di browser kamu, isi saldo gratis dari Friendbot,
      lalu kirim tipnya beneran ke jaringan Stellar testnet. Gratis, tanpa uang asli.</p>

      <label class="field-label">Nominal (XLM)</label>
      <div class="preset-row" role="group" aria-label="Pilih nominal">
        ${[5, 10, 25, 50, 100].map((n) => `<button type="button" class="preset${n === 25 ? ' active' : ''}" data-amount="${n}">${n}</button>`).join('')}
      </div>
      <input id="amount" class="input" type="number" min="0.0000001" step="any" value="25" inputmode="decimal" aria-label="Nominal XLM" />

      <label class="field-label" for="supporter-name">Nama kamu</label>
      <input id="supporter-name" class="input" type="text" maxlength="14" placeholder="cth. Raka" autocomplete="name" />

      <label class="field-label" for="supporter-msg">Pesan</label>
      <input id="supporter-msg" class="input" type="text" placeholder="cth. gas terus broh" />
      <p class="hint"><span id="memo-count">0</span>/28 byte memo on-chain — nama + pesan digabung.</p>

      <button class="btn btn-primary btn-block" id="send-tip" type="button" ${addrValid ? '' : 'disabled'}>Kirim tip sekarang</button>
      <ol class="steps" id="steps" hidden>
        <li data-step="account">Buat akun testnet di browser</li>
        <li data-step="fund">Isi saldo dari Friendbot</li>
        <li data-step="send">Kirim pembayaran ke kreator</li>
        <li data-step="done">Selesai — tercatat on-chain</li>
      </ol>
      <div id="tip-result" role="status" aria-live="polite"></div>

      <div class="wallet-alt">
        <p>Sudah punya wallet Stellar?</p>
        <a class="btn btn-secondary" id="sep7-link" href="#">Buka di wallet (SEP-7)</a>
      </div>
    </article>

    <article class="panel">
      <div class="panel-head">
        <h2>Dinding tip</h2>
        <button class="btn btn-ghost btn-small" id="refresh-wall" type="button">Muat ulang</button>
      </div>
      <p class="panel-sub">Data asli dari Horizon testnet — pembayaran XLM masuk ke alamat kreator, memo dibaca dari transaksi.</p>
      <div id="tip-wall" class="tip-wall"><p class="muted">Memuat tip dari Horizon…</p></div>

      <h3 class="leaderboard-title">Pendukung teratas</h3>
      <ol id="leaderboard" class="leaderboard"><li class="muted">Memuat…</li></ol>
    </article>
  </section>

  <section class="panel create-panel">
    <h2>Buat halaman tip kamu sendiri</h2>
    <p class="panel-sub">Isi nama dan alamat Stellar kamu. Link-nya langsung jadi — tanpa daftar, tanpa server,
    halamanmu hidup dari parameter URL.</p>
    <form id="create-form" class="create-form">
      <input id="create-name" class="input" type="text" maxlength="60" placeholder="Nama kreator / usaha" required />
      <input id="create-addr" class="input" type="text" placeholder="Alamat Stellar (G…)" required spellcheck="false" />
      <button class="btn btn-primary" type="submit">Buat link</button>
    </form>
    <div id="create-result" role="status" aria-live="polite"></div>
  </section>

  <section class="how">
    <h2>Cara kerjanya</h2>
    <div class="how-grid">
      <div><strong>1. Bagikan link</strong><p>Kreator membagikan halaman TipKita berisi QR dan alamat Stellar-nya.</p></div>
      <div><strong>2. Pendukung kirim tip</strong><p>Browser membuat keypair testnet, Friendbot mengisi saldo, SDK Stellar menandatangani pembayaran bermemo.</p></div>
      <div><strong>3. Tercatat on-chain</strong><p>Transaksi masuk ke Horizon; dinding tip dan leaderboard dibaca langsung dari jaringan.</p></div>
    </div>
    <p class="note">Demo ini berjalan di <strong>Stellar testnet</strong>: XLM di sini tidak bernilai uang.
    Arsitektur yang sama siap dipindah ke mainnet dengan mengganti endpoint Horizon dan passphrase jaringan.</p>
  </section>
  <section class="panel faq">
    <h2>Sering ditanyakan</h2>
    <details><summary>Apakah ini uang asli?</summary><p>Demo ini berjalan di Stellar testnet, jadi XLM-nya tidak bernilai uang. Alur transaksinya asli dan tercatat on-chain; pindah ke mainnet tinggal mengganti endpoint Horizon dan passphrase jaringan.</p></details>
    <details><summary>Perlu install wallet atau ekstensi?</summary><p>Tidak. Browser membuat akun testnet sementara, Friendbot mengisi saldonya, lalu tip dikirim dengan tanda tangan lokal. Kalau sudah punya wallet Stellar, pakai tombol SEP-7 atau scan QR.</p></details>
    <details><summary>Kenapa pesan dibatasi 28 byte?</summary><p>Itu batas memo teks di transaksi Stellar. Nama dan pesan digabung ke dalam memo supaya tampil di dinding tip langsung dari data on-chain.</p></details>
    <details><summary>Bagaimana kreator menerima tip?</summary><p>Tip masuk langsung ke alamat Stellar kreator. Halaman TipKita hanya membaca pembayaran masuk dari Horizon — tidak ada server perantara yang menahan dana.</p></details>
  </section>
</main>
<div id="toast" role="status" aria-live="polite"></div>
<canvas id="confetti" aria-hidden="true"></canvas>

<footer>
  <p>TipKita — dibangun untuk Stellar Hacks: Full Orbit. Open source, MIT.</p>
</footer>
`;

function currentMemo() {
  const name = $('#supporter-name').value.trim();
  const msg = $('#supporter-msg').value.trim();
  if (name && msg) return `${name}: ${msg}`;
  return name || msg;
}

function updateMemoCount() {
  const memo = currentMemo();
  const len = byteLen(memo);
  const el = $('#memo-count');
  el.textContent = len;
  el.parentElement.classList.toggle('over', len > 28);
  $('#sep7-link').href = sep7Uri($('#amount').value, len <= 28 ? memo : '');
}

async function renderQr() {
  if (!addrValid) return;
  $('#qr').src = await QRCode.toDataURL(sep7Uri(), { width: 440, margin: 1, color: { dark: '#1c1917', light: '#ffffff' } });
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

function confettiBurst() {
  const canvas = $('#confetti');
  const ctx = canvas.getContext('2d');
  canvas.width = innerWidth; canvas.height = innerHeight;
  const colors = ['#ff6b35', '#ffb35c', '#0f766e', '#facc15', '#fb7185'];
  const parts = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 320,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 11,
    vy: -Math.random() * 11 - 4,
    size: Math.random() * 8 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
  }));
  const start = performance.now();
  (function frame(now) {
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - t / 2.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (t < 2.4) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  })(start);
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    const old = btn.textContent;
    btn.textContent = 'Tersalin';
    toast('Tersalin ke clipboard');
    setTimeout(() => { btn.textContent = old; }, 1600);
  } catch {
    btn.textContent = 'Gagal menyalin';
  }
}

async function loadTipWall() {
  const wall = $('#tip-wall');
  const board = $('#leaderboard');
  if (!addrValid) { wall.innerHTML = '<p class="muted">Alamat tidak valid.</p>'; return; }
  try {
    const page = await server.payments().forAccount(creator.addr).join('transactions').order('desc').limit(50).call();
    const tips = page.records.filter(
      (r) => r.type === 'payment' && r.to === creator.addr && r.asset_type === 'native',
    );
    if (!tips.length) {
      wall.innerHTML = '<p class="muted">Belum ada tip. Jadilah pendukung pertama.</p>';
      board.innerHTML = '<li class="muted">Belum ada pendukung.</li>';
    } else {
      wall.innerHTML = tips.slice(0, 20).map((t) => {
        const memo = t.transaction_attr?.memo || '';
        const [who, ...rest] = memo.split(':');
        const message = rest.join(':').trim();
        return `<article class="tip-item">
          <div class="tip-avatar" aria-hidden="true">${esc((who || '?').trim().charAt(0).toUpperCase())}</div>
          <div class="tip-body">
            <p><strong>${esc(memo ? who.trim() : shortAddr(t.from))}</strong>
            <span class="tip-amount">${fmtXlm(t.amount)}</span></p>
            ${message ? `<p class="tip-msg">“${esc(message)}”</p>` : ''}
            <p class="tip-meta">${relativeTime(t.created_at)} ·
              <a href="${EXPLORER_TX}${esc(t.transaction_hash)}" target="_blank" rel="noopener">tx ${esc(t.transaction_hash.slice(0, 8))}…</a></p>
          </div>
        </article>`;
      }).join('');

      const bySupporter = new Map();
      for (const t of tips) {
        const memo = t.transaction_attr?.memo || '';
        const name = memo.split(':')[0]?.trim() || shortAddr(t.from);
        const cur = bySupporter.get(t.from) || { name, total: 0, count: 0 };
        cur.total += Number(t.amount); cur.count += 1;
        bySupporter.set(t.from, cur);
      }
      const ranked = [...bySupporter.values()].sort((a, b) => b.total - a.total).slice(0, 5);
      board.innerHTML = ranked.map((s, i) => `<li><span class="rank">${i + 1}</span>
        <span class="rank-name">${esc(s.name)}</span>
        <span class="rank-total">${fmtXlm(s.total)} · ${s.count}×</span></li>`).join('');

      const total = tips.reduce((sum, t) => sum + Number(t.amount), 0);
      $('#stat-total').textContent = fmtXlm(total);
      $('#stat-count').textContent = tips.length;
      $('#stat-supporters').textContent = bySupporter.size;
      const today = tips.filter((t) => new Date(t.created_at).toDateString() === new Date().toDateString())
        .reduce((sum, t) => sum + Number(t.amount), 0);
      $('#stat-today').textContent = fmtXlm(today);
      const goal = 500;
      $('#goal-label').textContent = `${fmtXlm(total)} / ${goal} XLM`;
      $('#goal-fill').style.width = `${Math.min(100, (total / goal) * 100)}%`;
      const tickerItems = tips.slice(0, 10).map((t) => {
        const memo = t.transaction_attr?.memo || '';
        const who = memo.split(':')[0]?.trim() || shortAddr(t.from);
        return `<span>${esc(who)} kirim ${fmtXlm(t.amount)}</span>`;
      }).join('<span class="ticker-dot">●</span>');
      $('#ticker-track').innerHTML = tickerItems + '<span class="ticker-dot">●</span>' + tickerItems;
    }
  } catch (err) {
    wall.innerHTML = `<p class="error-box">Gagal memuat dari Horizon: ${esc(err.message)}</p>`;
    board.innerHTML = '<li class="muted">—</li>';
  }
}

function setStep(step, state) {
  const li = document.querySelector(`#steps [data-step="${step}"]`);
  if (li) li.className = state;
}

async function submitWithRetry(tx) {
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try { return await server.submitTransaction(tx); }
    catch (err) {
      lastErr = err;
      if (err?.response?.status && err.response.status !== 504) throw err;
      await new Promise((r) => setTimeout(r, 2500));
    }
  }
  throw lastErr;
}

async function sendTip() {
  const btn = $('#send-tip');
  const result = $('#tip-result');
  const amount = $('#amount').value.trim();
  const memo = currentMemo();
  if (!amount || Number(amount) <= 0) { result.innerHTML = '<p class="error-box">Nominal harus lebih dari 0 XLM.</p>'; return; }
  if (byteLen(memo) > 28) { result.innerHTML = '<p class="error-box">Memo kepanjangan — maksimal 28 byte. Pendekkan nama/pesan ya.</p>'; return; }

  btn.disabled = true;
  btn.textContent = 'Mengirim…';
  result.innerHTML = '';
  $('#steps').hidden = false;
  ['account', 'fund', 'send', 'done'].forEach((s) => setStep(s, ''));

  try {
    setStep('account', 'active');
    const supporter = Keypair.random();
    setStep('account', 'done');

    setStep('fund', 'active');
    const fb = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(supporter.publicKey())}`);
    if (!fb.ok) throw new Error(`Friendbot gagal (${fb.status}). Coba lagi sebentar.`);
    setStep('fund', 'done');

    setStep('send', 'active');
    const account = await server.loadAccount(supporter.publicKey());
    const builder = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: creator.addr, asset: Asset.native(), amount }))
      .setTimeout(60);
    if (memo) builder.addMemo(Memo.text(memo));
    const tx = builder.build();
    tx.sign(supporter);
    const submitted = await submitWithRetry(tx);
    setStep('send', 'done');
    setStep('done', 'done');

    result.innerHTML = `<div class="success-box">
      <strong>Tip ${fmtXlm(amount)} terkirim ke ${esc(creator.name)}.</strong>
      <p>Akun pendukung sementara: <code>${esc(shortAddr(supporter.publicKey()))}</code></p>
      <p><a href="${EXPLORER_TX}${esc(submitted.hash)}" target="_blank" rel="noopener">Lihat transaksi di explorer</a>
      · <code>${esc(submitted.hash.slice(0, 16))}…</code></p>
    </div>`;
    confettiBurst();
    toast('Tip terkirim, tercatat on-chain');
    await loadTipWall();
  } catch (err) {
    const detail = err?.response?.data?.extras?.result_codes
      ? JSON.stringify(err.response.data.extras.result_codes)
      : err.message;
    result.innerHTML = `<p class="error-box">Gagal mengirim tip: ${esc(detail)}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Kirim tip sekarang';
  }
}

document.querySelectorAll('.preset').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.preset').forEach((x) => x.classList.remove('active'));
  b.classList.add('active');
  $('#amount').value = b.dataset.amount;
  updateMemoCount();
}));
$('#amount').addEventListener('input', updateMemoCount);
$('#supporter-name').addEventListener('input', updateMemoCount);
$('#supporter-msg').addEventListener('input', updateMemoCount);
$('#send-tip').addEventListener('click', sendTip);
$('#refresh-wall').addEventListener('click', loadTipWall);
if (addrValid) {
  $('#copy-addr').addEventListener('click', (e) => copyText(creator.addr, e.currentTarget));
  $('#copy-link').addEventListener('click', (e) => copyText(location.href, e.currentTarget));
}

$('#create-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#create-name').value.trim();
  const addr = $('#create-addr').value.trim();
  const out = $('#create-result');
  if (!StrKey.isValidEd25519PublicKey(addr)) {
    out.innerHTML = '<p class="error-box">Alamat Stellar tidak valid — harus diawali G dan 56 karakter.</p>';
    return;
  }
  const url = `${location.origin}${location.pathname}?name=${encodeURIComponent(name)}&addr=${encodeURIComponent(addr)}`;
  out.innerHTML = `<div class="success-box"><strong>Halaman tip kamu jadi.</strong>
    <p class="created-link"><a href="${esc(url)}">${esc(url)}</a></p>
    <button class="btn btn-secondary btn-small" id="copy-created" type="button">Salin link</button>
    <a class="btn btn-ghost btn-small" href="${esc(url)}">Buka halaman</a></div>`;
  $('#copy-created').addEventListener('click', (ev) => copyText(url, ev.currentTarget));
});

renderQr();
updateMemoCount();
loadTipWall();

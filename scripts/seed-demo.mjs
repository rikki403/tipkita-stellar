// Seeds the TipKita demo creator account on Stellar TESTNET with real tip payments.
// The demo secret is written OUTSIDE the repo and must never be committed.
import { Horizon, Keypair, TransactionBuilder, Operation, Asset, Memo, Networks, BASE_FEE } from '@stellar/stellar-sdk';
import { writeFileSync, existsSync, readFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const secretPath = join(homedir(), 'workspace/stellar-hackathon/.demo-secret.json');
const evidencePath = join(dirname(fileURLToPath(import.meta.url)), '../docs/evidence.json');

async function friendbot(publicKey) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) throw new Error(`Friendbot failed for ${publicKey}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function sendTip(fromKp, to, amount, memo) {
  const account = await server.loadAccount(fromKp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: to, asset: Asset.native(), amount: String(amount) }))
    .addMemo(Memo.text(memo))
    .setTimeout(60)
    .build();
  tx.sign(fromKp);
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const result = await server.submitTransaction(tx);
      return result.hash;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      if (status && status !== 504) throw err;
      console.log(`submit attempt ${attempt} failed (${err.message}), retrying...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw lastErr;
}

let demo;
if (existsSync(secretPath)) {
  demo = Keypair.fromSecret(JSON.parse(readFileSync(secretPath, 'utf8')).secret);
  console.log('Reusing existing demo creator:', demo.publicKey());
} else {
  demo = Keypair.random();
  writeFileSync(secretPath, JSON.stringify({ publicKey: demo.publicKey(), secret: demo.secret(), network: 'testnet' }, null, 2));
  chmodSync(secretPath, 0o600);
  console.log('Created demo creator:', demo.publicKey());
  await friendbot(demo.publicKey());
  console.log('Funded via Friendbot');
}

const tips = [
  { amount: '25', memo: 'Raka: THR-nya mantap!' },
  { amount: '50', memo: 'Sari: gas terus broh' },
  { amount: '10', memo: 'Andi: bengkel lucu bgt' },
  { amount: '100', memo: 'Wawan: ditunggu eps baru' },
  { amount: '5', memo: 'Ratna: hooknya dapet!' },
];

const evidence = { network: 'Stellar testnet', demoCreator: demo.publicKey(), seededAt: new Date().toISOString(), tips: [] };
for (const tip of tips) {
  const supporter = Keypair.random();
  await friendbot(supporter.publicKey());
  const hash = await sendTip(supporter, demo.publicKey(), tip.amount, tip.memo);
  console.log(`tip ${tip.amount} XLM "${tip.memo}" -> ${hash}`);
  evidence.tips.push({ from: supporter.publicKey(), amount: tip.amount, memo: tip.memo, txHash: hash, explorer: `https://stellar.expert/explorer/testnet/tx/${hash}` });
}
writeFileSync(evidencePath, JSON.stringify(evidence, null, 2));
console.log('Evidence written to docs/evidence.json');

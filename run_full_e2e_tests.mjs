import fs from 'fs';
import crypto from 'crypto';
import assert from 'assert';
import { ml_kem512 } from 'file:///C:/laragon/www/honeytrap-iot/pqc-gateway/node_modules/@noble/post-quantum/ml-kem.js';
import { ml_dsa44 } from 'file:///C:/laragon/www/honeytrap-iot/pqc-gateway/node_modules/@noble/post-quantum/ml-dsa.js';

const keys = JSON.parse(fs.readFileSync('C:/laragon/www/honeytrap-iot/pqc-gateway/keys.json', 'utf8'));
const serverKemPk = Uint8Array.from(Buffer.from(keys.kem.publicKeyBase64, 'base64'));
const serverKemSk = Uint8Array.from(Buffer.from(keys.kem.secretKeyBase64, 'base64'));
const esp32DsaSk  = Uint8Array.from(Buffer.from(keys.dsa.secretKeyBase64, 'base64'));
const esp32DsaPk  = Uint8Array.from(Buffer.from(keys.dsa.publicKeyBase64, 'base64'));

function buildS6Packet(payloadObj) {
  const plaintext = Buffer.from(JSON.stringify(payloadObj), 'utf8');
  const t0 = performance.now();
  const { cipherText: kemCt, sharedSecret } = ml_kem512.encapsulate(serverKemPk);
  const tKem = performance.now();

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(sharedSecret), iv);
  const aesCt = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const tAes = performance.now();

  const signedData = Buffer.concat([Buffer.from(kemCt), iv, aesCt, tag]);
  const sig = ml_dsa44.sign(esp32DsaSk, Uint8Array.from(signedData));
  const tDsa = performance.now();

  const envelope = {
    pqc_alg: 'ML-KEM-512+ML-DSA-44+AES-256-GCM',
    kem_ct: Buffer.from(kemCt).toString('base64'),
    iv: iv.toString('base64'),
    aes_ct: aesCt.toString('base64'),
    tag: tag.toString('base64'),
    sig: Buffer.from(sig).toString('base64'),
  };

  return {
    envelope,
    sharedSecret: Buffer.from(sharedSecret).toString('hex'),
    timings: {
      kem_ms: +(tKem - t0).toFixed(3),
      aes_ms: +(tAes - tKem).toFixed(3),
      dsa_ms: +(tDsa - tAes).toFixed(3),
      total_ms: +(tDsa - t0).toFixed(3),
      bytes: Buffer.byteLength(JSON.stringify(envelope), 'utf8'),
    },
  };
}

async function main() {
  console.log('=== 1. BENCHMARK SKENARIO S0 - S6 (LOCAL NODE.JS) ===');
  const sample = { attacker_ip: '10.229.158.72', target_port: 22, raw_payload: 'AUTO_TEST_SSH', sensor_ip: '10.229.158.35' };
  const plainBuf = Buffer.from(JSON.stringify(sample), 'utf8');

  // S0: Plaintext
  const t0 = performance.now();
  JSON.stringify(sample);
  const s0Ms = +(performance.now() - t0).toFixed(3);

  // S1: AES-256-GCM only
  const staticKey = crypto.randomBytes(32);
  const t1 = performance.now();
  const iv1 = crypto.randomBytes(12);
  const c1 = crypto.createCipheriv('aes-256-gcm', staticKey, iv1);
  const ct1 = Buffer.concat([c1.update(plainBuf), c1.final()]);
  const tag1 = c1.getAuthTag();
  const s1Ms = +(performance.now() - t1).toFixed(3);

  // S2: ML-DSA-44 only
  const t2 = performance.now();
  const sig2 = ml_dsa44.sign(esp32DsaSk, Uint8Array.from(plainBuf));
  const s2Ms = +(performance.now() - t2).toFixed(3);

  // S5: ML-KEM-512 Key Exchange only
  const t5 = performance.now();
  const { cipherText: kem5, sharedSecret: ss5 } = ml_kem512.encapsulate(serverKemPk);
  const t5Dec = performance.now();
  const ss5Dec = ml_kem512.decapsulate(kem5, serverKemSk);
  const s5EncMs = +(t5Dec - t5).toFixed(3);
  const s5DecMs = +(performance.now() - t5Dec).toFixed(3);
  assert.deepStrictEqual(Buffer.from(ss5), Buffer.from(ss5Dec));

  // S6: Full Key Exchange + CIA
  const s6 = buildS6Packet(sample);

  console.table([
    { Skenario: 'S0 Plaintext', Time_ms: s0Ms, Size_B: plainBuf.length },
    { Skenario: 'S1 C (AES-GCM)', Time_ms: s1Ms, Size_B: iv1.length + ct1.length + tag1.length },
    { Skenario: 'S2 I (ML-DSA-44)', Time_ms: s2Ms, Size_B: plainBuf.length + sig2.length },
    { Skenario: 'S5 KeyEx (ML-KEM)', Time_ms: s5EncMs, Decaps_ms: s5DecMs, Size_B: kem5.length },
    { Skenario: 'S6 Full (KEM+CIA)', Time_ms: s6.timings.total_ms, Size_B: s6.timings.bytes },
  ]);

  console.log('\n=== 2. LIVE END-TO-END PQC GATEWAY -> LARAVEL -> MYSQL TESTS ===');
  // 2a. Telemetry Port 997 (DHT)
  const pktTemp = buildS6Packet({ attacker_ip: 'SENSOR-DHT', target_port: 997, raw_payload: 'TEMP:26.8|HUM:55', sensor_ip: '10.229.158.35' });
  const rTemp = await fetch('http://127.0.0.1:3005/api/pqc/verify-decrypt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pktTemp.envelope)
  });
  assert.ok(rTemp.status === 200 || rTemp.status === 201, 'Port 997 temperature should return 200/201');
  console.log('[PASS] S6 DHT Telemetry (Port 997) -> HTTP', rTemp.status, `(${pktTemp.timings.bytes} B)`);

  // 2b. Decoy Port 23 WARNING
  const pktWarn = buildS6Packet({ attacker_ip: '10.229.158.99', target_port: 23, raw_payload: 'AUTO_TEST_TELNET_WARNING', sensor_ip: '10.229.158.35' });
  const rWarn = await fetch('http://127.0.0.1:3005/api/pqc/verify-decrypt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pktWarn.envelope)
  });
  assert.ok(rWarn.status === 200 || rWarn.status === 201, 'Port 23 warning should return 200/201');
  console.log('[PASS] S6 Decoy Telnet WARNING (Port 23) -> HTTP', rWarn.status);

  // 2c. Physical PIR Breach Port 999 CRITICAL
  const pktPir = buildS6Packet({ attacker_ip: 'PHYSICAL-PIR', target_port: 999, raw_payload: 'AUTO_TEST: PHYSICAL BREACH -> Servo LOCKED [90 deg] | Temp: 26.8C', sensor_ip: '10.229.158.35' });
  const rPir = await fetch('http://127.0.0.1:3005/api/pqc/verify-decrypt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pktPir.envelope)
  });
  assert.ok(rPir.status === 200 || rPir.status === 201, 'Port 999 PIR breach should return 200/201');
  console.log('[PASS] S6 Physical PIR Breach CRITICAL (Port 999) -> HTTP', rPir.status);

  console.log('\n=== 3. SECURITY TESTS: INTEGRITY (ML-DSA-44) & KEY EXCHANGE (ML-KEM-512) ===');
  // 3a. Tamper Ciphertext (1-byte flip) -> HTTP 403
  const tamperedPkt = JSON.parse(JSON.stringify(pktPir.envelope));
  const aesBuf = Buffer.from(tamperedPkt.aes_ct, 'base64');
  aesBuf[0] ^= 0xff;
  tamperedPkt.aes_ct = aesBuf.toString('base64');
  const rTamper = await fetch('http://127.0.0.1:3005/api/pqc/verify-decrypt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tamperedPkt)
  });
  assert.strictEqual(rTamper.status, 403, 'Tampered ciphertext must be rejected with HTTP 403');
  console.log('[PASS] Integrity Tamper Test (1-byte flip aes_ct) -> Rejected HTTP', rTamper.status);

  // 3b. Key Exchange Session Uniqueness (2 encapsulations of identical plaintext)
  const k1 = buildS6Packet(sample);
  const k2 = buildS6Packet(sample);
  assert.notStrictEqual(k1.envelope.kem_ct, k2.envelope.kem_ct, 'kem_ct must be unique per session');
  assert.notStrictEqual(k1.sharedSecret, k2.sharedSecret, 'sharedSecret must be unique per session');
  console.log('[PASS] Key Exchange Uniqueness -> kem_ct & sharedSecret unique across consecutive runs');

  // 3c. Key Exchange Tampered kem_ct -> Rejected
  const kemTamperPkt = JSON.parse(JSON.stringify(pktPir.envelope));
  const kemBuf = Buffer.from(kemTamperPkt.kem_ct, 'base64');
  kemBuf[0] ^= 0xff;
  kemTamperPkt.kem_ct = kemBuf.toString('base64');
  const rKemTamper = await fetch('http://127.0.0.1:3005/api/pqc/verify-decrypt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kemTamperPkt)
  });
  assert.strictEqual(rKemTamper.status, 403, 'Tampered kem_ct must be rejected with HTTP 403');
  console.log('[PASS] Key Exchange Tampered kem_ct Test -> Rejected HTTP', rKemTamper.status);

  console.log('\n=== 4. LARAVEL GOVERNANCE & ACCESS CONTROL TESTS ===');
  // 4a. Maintenance wrong password -> 401
  const rMaintBad = await fetch('http://127.0.0.1:8000/api/honeypot/maintenance', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'gopi', password: 'wrong', action: 'START', notes: 'test' })
  });
  assert.strictEqual(rMaintBad.status, 401);
  console.log('[PASS] Maintenance Auth Invalid Password -> Rejected HTTP', rMaintBad.status);

  // 4b. Forensic logs wrong password -> 401
  const rLogBad = await fetch('http://127.0.0.1:8000/api/honeypot/verify-logs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'wrong' })
  });
  assert.strictEqual(rLogBad.status, 401);
  console.log('[PASS] Forensic Logs Password Gate Invalid -> Rejected HTTP', rLogBad.status);

  // 4c. Forensic logs valid password -> 200
  const rLogOk = await fetch('http://127.0.0.1:8000/api/honeypot/verify-logs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'admin123' })
  });
  assert.strictEqual(rLogOk.status, 200);
  const logData = await rLogOk.json();
  console.log('[PASS] Forensic Logs Password Gate Valid -> HTTP 200, maintenance_logs count:', logData.maintenance_logs?.length ?? 0);

  console.log('\nALL AUTOMATED API, PQC & KEY EXCHANGE TESTS PASSED!');
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});

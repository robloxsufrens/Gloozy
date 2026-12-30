// Local smoke tests: node api/_lib.test.js
process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-chars-long';
const assert = require('assert');
const lib = require('./_lib');

// wallet validation
assert.strictEqual(lib.isValidWallet('0x' + 'a'.repeat(40)), true);
assert.strictEqual(lib.isValidWallet('0x' + 'A1'.repeat(20)), true);
assert.strictEqual(lib.isValidWallet('0x123'), false);
assert.strictEqual(lib.isValidWallet('a'.repeat(40)), false);
assert.strictEqual(lib.isValidWallet(''), false);

// tier split: 1..200 GTD, 201..300 FCFS
assert.strictEqual(lib.tierFor(1), 'GTD');
assert.strictEqual(lib.tierFor(200), 'GTD');
assert.strictEqual(lib.tierFor(201), 'FCFS');
assert.strictEqual(lib.tierFor(300), 'FCFS');
assert.strictEqual(lib.CAP, 300);

// signed session round-trip + tamper + expiry
const secret = lib.sessionSecret();
const tok = lib.sign({ x_id: '123', x_handle: 'tester', exp: Date.now() + 60000 }, secret);
assert.strictEqual(lib.verify(tok, secret).x_handle, 'tester');
assert.strictEqual(lib.verify(tok.slice(0, -2) + 'xx', secret), null);
assert.strictEqual(lib.verify(tok, 'wrong-secret-wrong-secret-wrong-12'), null);
const expired = lib.sign({ x_id: '123', exp: Date.now() - 1000 }, secret);
assert.strictEqual(lib.verify(expired, secret), null);

// public row shape hides x_id
const row = lib.publicRow({ id: 7, x_id: '999', x_handle: 'flame', wallet: '0xabc', created_at: 'now' });
assert.deepStrictEqual(row, { pass_no: 7, tier: 'GTD', x_handle: 'flame', wallet: '0xabc', created_at: 'now' });

console.log('all tests passed');

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordRecord, verifyPasswordRecord } from './passwordLock';

test('createPasswordRecord rejects short passwords under 4 characters', async () => {
  await assert.rejects(() => createPasswordRecord('123'), /4 أحرف/);
});

test('createPasswordRecord and verifyPasswordRecord validate matching and non-matching passwords', async () => {
  const record = await createPasswordRecord('4567');
  assert.ok(record.salt.length >= 32);
  assert.equal(record.hash.length, 64);

  assert.equal(await verifyPasswordRecord('4567', record), true);
  assert.equal(await verifyPasswordRecord('0000', record), false);
  assert.equal(await verifyPasswordRecord('4567', null), false);
});

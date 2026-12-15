import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPreviewDatabase } from '../data/seedData';
import { searchErpAssistant } from './erpAssistant';

test('searchErpAssistant returns detailed customer debt info when asked about ديون الزبائن', () => {
  const db = createInitialPreviewDatabase();
  const reply = searchErpAssistant('ديون الزبائن', db);
  assert.ok(reply.blocks.length >= 1);
  const debtBlock = reply.blocks.find((b) => b.heading.includes('ديون الزبائن'));
  assert.ok(debtBlock);
  assert.ok(debtBlock.items.some((line) => line.includes('خالد العتيبي') && line.includes('490.00')));
  assert.ok(debtBlock.items.some((line) => line.includes('قهوة عربية فاخرة')));
});

test('searchErpAssistant identifies missing/low stock products when asked about المنتجات الناقصة', () => {
  const db = createInitialPreviewDatabase();
  const reply = searchErpAssistant('ما هي المنتجات الناقصة من المخزون', db);
  const stockBlock = reply.blocks.find((b) => b.heading.includes('الأصناف والمخزون'));
  assert.ok(stockBlock);
  assert.ok(stockBlock.items.some((line) => line.includes('زعفران نقيل')));
  assert.ok(stockBlock.items.some((line) => line.includes('هيل أخضر ملكي')));
  assert.equal(stockBlock.items.some((line) => line.includes('قهوة عربية فاخرة')), false);
});

test('searchErpAssistant matches specific customer or worker name directly', () => {
  const db = createInitialPreviewDatabase();
  const workerReply = searchErpAssistant('عمر السالم', db);
  assert.ok(workerReply.blocks.some((b) => b.items.some((i) => i.includes('عمر السالم') && i.includes('4,000.00'))));
});

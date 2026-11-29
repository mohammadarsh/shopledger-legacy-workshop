'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function makeOrder(items, coupon) {
  var totals = pricing.computeTotals(items, coupon || '');
  return {
    id: 42,
    date: '29/11/2026',
    customer: 'In-memory customer',
    paymentMode: 'cash',
    status: 'completed',
    items: items,
    coupon: coupon || '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('invoice uses the billed HSN GST rate and total', function () {
  var order = makeOrder([
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 }
  ]);
  var ledger = pricing.computeTotals(order.items, order.coupon);
  var printedInvoice = invoice.computeInvoiceFigures(order);

  assert.equal(ledger.tax, 5);
  assert.equal(ledger.total, 105);
  assert.equal(printedInvoice.rows[0].gstPercent, 5);
  assert.equal(printedInvoice.rows[0].lineTax, ledger.tax);
  assert.equal(printedInvoice.tax, ledger.tax);
  assert.equal(printedInvoice.total, ledger.total);
});

test('WELCOME invoice discount and GST breakdown match the ledger', function () {
  var order = makeOrder([
    { id: 2, name: 'Tea', sku: 'TEA-1', hsn: '0902', price: 200, qty: 1 }
  ], 'WELCOME');
  var ledger = pricing.computeTotals(order.items, order.coupon);
  var printedInvoice = invoice.computeInvoiceFigures(order);

  assert.equal(ledger.discount, 10);
  assert.equal(ledger.tax, 34.2);
  assert.equal(ledger.total, 224.2);
  assert.equal(printedInvoice.discount, ledger.discount);
  assert.equal(printedInvoice.tax, ledger.tax);
  assert.equal(printedInvoice.cgst, ledger.cgst);
  assert.equal(printedInvoice.sgst, ledger.sgst);
  assert.equal(printedInvoice.rows[0].lineTax, ledger.lines[0].tax);
  assert.equal(printedInvoice.total, ledger.total);
});

test('SAVE10 invoice honors maxDiscount and reconciliation reports no mismatch', function () {
  var order = makeOrder([
    { id: 3, name: 'Tea case', sku: 'TEA-CASE', hsn: '0902', price: 2000, qty: 1 }
  ], 'SAVE10');
  var ledger = pricing.computeTotals(order.items, order.coupon);
  var printedInvoice = invoice.computeInvoiceFigures(order);
  var reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(ledger.discount, 150);
  assert.equal(ledger.tax, 333);
  assert.equal(ledger.total, 2183);
  assert.equal(printedInvoice.discount, ledger.discount);
  assert.equal(printedInvoice.tax, ledger.tax);
  assert.equal(printedInvoice.total, ledger.total);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});

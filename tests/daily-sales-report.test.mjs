import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const fixtureDate = "2026-11-26";

function load(memberships, fixtures) {
  const exports = {};
  const source = readFileSync(new URL("../src/lib/services/daily-sales-report.service.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const calls = [];
  function from(table) {
    calls.push(table);
    let rows = fixtures[table] ?? [];
    const filter = predicate => { rows = rows.filter(predicate); return query; };
    const query = {
      select: () => query,
      eq: (field, value) => filter(row => row[field] === value),
      in: (field, values) => filter(row => values.includes(row[field])),
      is: (field, value) => filter(row => (row[field] ?? null) === value),
      not: (field, _op, value) => filter(row => row[field] !== value),
      or: () => filter(row => row.order_id || row.group_bill_id),
      gte: (field, value) => filter(row => Date.parse(row[field]) >= Date.parse(value)),
      lt: (field, value) => filter(row => Date.parse(row[field]) < Date.parse(value)),
      order: () => query,
      range: async (first, last) => ({ data: rows.slice(first, last + 1), error: null }),
      then: resolve => Promise.resolve({ data: rows, error: null }).then(resolve),
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    };
    return query;
  }

  const mocks = {
    "server-only": {},
    "@/lib/services/auth.service": { authService: { getCurrentProfile: async () => ({ id: "user" }) } },
    "@/lib/services/membership.service": { membershipService: { listActiveRestaurantsForUser: async () => memberships } },
    "@/lib/supabase/admin": { createAdminClient: () => ({ from }) },
    "@/lib/utils/business-hours": {
      formatLocalDateTimeInput: () => "2026-11-30T10:00",
      localDateTimeInputToIso: value => new Date(`${value}:00-04:00`).toISOString(),
    },
  };
  new Function("require", "exports", compiled)(name => mocks[name], exports);
  return { ...exports, calls };
}

test("daily reporting attributes QR by bank confirmation and deduplicates its later ledger posting", async () => {
  const restaurant = { id: "branch", name: "Sucursal" };
  const common = { restaurant_id: "branch" };
  const inDay = "2026-11-26T04:00:00Z";
  const outside = "2026-11-27T04:00:00Z";
  const data = load([{ role: "restaurant_admin", restaurant }], {
    orders: [
      { ...common, id: "qr-order", order_number: "P-100", order_origin: "web_checkout", created_at: "2026-11-25T23:00:00Z" },
      { ...common, id: "cash-order", order_number: "P-200", order_origin: "pos_counter", created_at: inDay },
      { ...common, id: "unpaid", order_number: "P-300", order_type: "table", payment_status: "pending", payment_method: "qr", status: "pending", total: 40, created_at: inDay },
      { ...common, id: "cancelled", order_number: "P-400", payment_method: "cash", status: "cancelled", total: 20, created_at: "2026-11-25T23:00:00Z", cancelled_at: inDay },
    ],
    bank_qr_test_requests: [
      { ...common, id: "bank-1", order_id: "qr-order", environment: "production", status: "paid", verified_at: inDay, amount: 50, currency: "BOB" },
      { ...common, id: "bank-2", order_id: "unpaid", environment: "production", status: "pending", verified_at: inDay, amount: 40, currency: "BOB" },
    ],
    cash_movements: [
      { ...common, id: "m1", order_id: "cash-order", type: "sale", payment_method: "cash", amount: 25, created_at: inDay },
      { ...common, id: "m2", order_id: "qr-order", type: "sale", payment_method: "qr", amount: 50, created_at: inDay, bank_qr_request_id: "bank-1" },
      { ...common, id: "m3", order_id: "old-order", type: "expense", payment_method: "cash", amount: 5, created_at: inDay },
      { ...common, id: "m4", order_id: "cash-order", type: "sale", payment_method: "cash", amount: 100, created_at: outside },
      { id: "m5", restaurant_id: "other-branch", order_id: "cash-order", type: "sale", payment_method: "cash", amount: 100, created_at: inDay },
    ],
  });
  const report = await data.getDailySalesReport(restaurant.id, fixtureDate);
  assert.deepEqual(report.totals, [{ currency: "BOB", gross: 75, qr: 50, cash: 25, other: 0, refunds: 5, net: 70 }]);
  assert.equal(report.paidOrders, 2);
  assert.equal(report.pending, 1);
  assert.equal(report.cancelled, 1);
  assert.ok(report.entries.some(row => row.kind === "Cobro" && row.number === "P-100"));
});

test("daily reporting requires an active branch role and normalizes impossible dates", async () => {
  const data = load([{ role: "waiter", restaurant: { id: "branch", name: "Sucursal" } }], {});
  assert.equal(await data.getDailySalesReport("branch", fixtureDate), null);
  assert.equal(await data.getDailySalesReport("other-branch", fixtureDate), null);
  assert.deepEqual(data.calls, []);
  assert.equal(data.reportDay("2026-02-30"), "2026-11-30");
});

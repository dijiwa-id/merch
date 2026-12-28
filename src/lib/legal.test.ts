import assert from "node:assert/strict";
import test from "node:test";
import { FEE_TABLE, LEGAL, cancelCost } from "./legal.ts";

test("biaya pembatalan mengikuti tahap, tidak melebihi DP, dan sisanya kembali", () => {
  const f = LEGAL.fees, total = 20_700_001, dp = Math.ceil(total / 2);
  assert.equal(cancelCost(f, "PROOF_LOCKED", total, 0), null);
  assert.deepEqual(cancelCost(f, "DP_PAID", total, dp), { percent: 10, fee: 2_070_000, refund: dp - 2_070_000 });
  for (const s of ["PRODUCTION", "QC_APPROVED"] as const) { const c = cancelCost(f, s, total, dp)!; assert.ok(c.fee <= dp && c.fee + c.refund === dp); }
  assert.equal(cancelCost(f, "FINAL_PAID", total, total)!.refund, total - 10_350_000);
  for (const s of ["DISPATCHED", "DONE"] as const) assert.equal(cancelCost(f, s, total, total), null);
  assert.equal(LEGAL.sections.filter((s) => s.text.includes(FEE_TABLE)).length, 1);
});

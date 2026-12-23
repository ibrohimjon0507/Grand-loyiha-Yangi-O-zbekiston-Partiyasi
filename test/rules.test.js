import test from "node:test";
import assert from "node:assert/strict";
import { eligible, estimate, grants } from "../public/rules.js";
import { score, average, finalists, tranches } from "../lib/scoring.js";
test("age at deadline", () => {
  for (let [dob, ok] of [
    ["2009-09-20", true],
    ["2009-09-21", false],
    ["1996-09-20", false],
    ["1996-09-21", true],
  ])
    assert.equal(eligible(dob, "2027-09-20"), ok);
});
for (let [i, grant] of grants.entries())
  test(grant + " limit", () => {
    for (let extra of [0, 1]) {
      let price = [10, 25, 50][i] * 1e6 + extra;
      let v = estimate({
        grant,
        costs: [
          { price, qty: 1, funding: "Grant" },
          { price: 2e6, qty: 1, funding: "Hamkor" },
        ],
      });
      assert.deepEqual(v, { grant: price, total: price + 2e6, over: extra });
    }
  });
test("regional difference", () => {
  assert.equal(average([20, 30, 35], 40), null);
  assert.equal(average([20, 30, 35, 25, 32.5], 40), 29.17);
});
test("exactly a third", () => assert.equal(average([40, 50, 60], 60), 50));
test("maximum scores", () => {
  assert.equal(score([4, 4, 4, 4], false), 40);
  assert.equal(score([4, 4, 4, 4, 4], true), 60);
});
test("finalist ties", () =>
  assert.equal(
    finalists([...Array(83).fill({ regional: 24 }), { regional: 23.99 }])
      .length,
    83,
  ));
test("tranches", () =>
  assert.deepEqual(tranches(25000000), [15000000, 10000000]));

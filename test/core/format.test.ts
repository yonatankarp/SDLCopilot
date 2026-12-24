import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { duration, money } from "../../public/js/core/format.js";

test("duration: one way to write a time, on every screen and in report.md", () => {
  assert.deepEqual([undefined, null, 0, 120.4, 1000, 4500, 59_960, 119_600, 184_000, 3_599_600, 7_500_000].map(duration), ["", "", "0s", "120ms", "1s", "4.5s", "1m 0s", "2m 0s", "3m 4s", "1h 0m", "2h 5m"]);
});

test("money: two decimals, nothing as $0.00", () => {
  assert.deepEqual([undefined, 0, 1.234, 12].map(money), ["$0.00", "$0.00", "$1.23", "$12.00"]);
});

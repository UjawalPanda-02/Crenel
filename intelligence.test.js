"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { analyse, rupees } = require("./intelligence");
const { compareBundles } = require("./review");


test("compares Indian grouping, decimals and Telugu numerals in paise", () => {
  assert.deepEqual(rupees("INR 1,50,000.25 or ₹౧,౫౦,౦౦౦.౨౫"), [15000025]);
  assert.deepEqual(rupees("Rs. 100.20"), [10020]);
  assert.deepEqual(rupees("INR 2 lakh and ₹1.5 crore"), []);
  assert.deepEqual(rupees("₹1,23 and ₹1.234"), []);
});

test("do not compare unrelated topics or a passage with several prices", () => {
  const check = (a,b) => analyse([a,b].map((text,i) => ({ text, page:i+1, dates:[], id:"a" })), []).conflicts;
  assert.deepEqual(check("Rent INR 25000", "Advance ₹50000"), []);
  assert.deepEqual(check("Rent INR 25000 or INR 27000", "Rent ₹30000"), []);
  assert.deepEqual(check("Deposit ₹1,000", "Deposit INR 1000"), []);
  assert.equal(check("Rent INR 25000", "Rent INR 26000")[0].difference, 100000);
});

test("review snapshots compare file identities even for equal filenames", () => {
  const a = { id:"a", name:"order.pdf" }, b = { id:"b", name:"order.pdf" };
  const delta = compareBundles({ files:[a] }, [b]);
  assert.match(delta, /Added/);
  assert.match(delta, /Left out/);
  assert.match(compareBundles({ files:[a,b] }, [b,a]), /Same documents/);
});

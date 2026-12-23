"use strict";

// Small, deterministic, text-only PDF fixture with physical page references.
function makePdf(pages) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" + pages.map((_, i) => (4 + 2 * i) + " 0 R").join(" ") + "] /Count " + pages.length + " >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
  ];
  for (const [title, text] of pages) {
    const stream = "BT /F 17 Tf 60 710 Td (" + title + ") Tj /F 12 Tf 0 -50 Td (" + text + ") Tj ET\n";
    objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 3 0 R >> >> /Contents " +
      (objects.length + 2) + " 0 R >>", "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream");
  }
  let pdf = "%PDF-1.4\n";
  const pointers = [];
  objects.forEach((body, i) => {
    pointers.push(String(pdf.length).padStart(10, "0") + " 00000 n \n");
    pdf += (i + 1) + " 0 obj\n" + body + "\nendobj\n";
  });
  const start = pdf.length;
  pdf += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n" + pointers.join("") +
    "trailer\n<< /Root 1 0 R /Size " + (objects.length + 1) + " >>\nstartxref\n" + start + "\n%%EOF\n";
  return Buffer.from(pdf);
}

const examples = [
  ["Agreement", "On 12 February 2026 the buyer paid an advance of INR 2,00,000."],
  ["Written statement", "On 20 April 2026 the seller disputed the advance and stated INR 1,50,000."],
  ["Receipt", "On 12 February 2026 the seller received an advance of INR 2,00,000."]
].map(([name, text]) => [name + " | Fictional training record", text]);

function demoPdf() { return makePdf(examples.slice(0, 2)); }

const samples = examples.map(([title, text]) => ({
  name: title.split(" |")[0] + ".pdf",
  data: makePdf([[title, text]]).toString("base64"),
  text: title + "\n" + text
}));

if (require.main === module) require("node:fs").writeFileSync("fictional-bundle.pdf", demoPdf(), { flag: "wx" });
module.exports = { demoPdf, samples };

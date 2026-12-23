"use strict";

// Each excerpt represents one page of a fictional matter.
const pages = [
  {
    title: "Agreement for sale", page: 4, date: "2026-02-12",
    heading: "Consideration and receipt",
    intro: "This agreement concerns Plot 18 in Guntur. The parties agree to complete the transfer upon payment of the balance.",
    quote: "The seller acknowledges receipt of ₹2,00,000 as an advance on 12 February 2026.",
    tail: "The remaining sum shall be payable at registration.",
    event: "Parties sign the agreement"
  },
  {
    title: "Payment receipt", page: 1, date: "2026-02-12",
    heading: "చెల్లింపు రసీదు",
    intro: "గుంటూరు · ప్లాట్ నం. 18",
    quote: "12 ఫిబ్రవరి 2026 నాడు ముందస్తు చెల్లింపుగా ₹2,00,000 అందింది.",
    tail: "English translation · Received ₹2,00,000 as an advance on 12 February 2026.",
    event: "Receipt records the advance", lang: "te"
  },
  {
    title: "Written statement", page: 7, date: "2026-04-20",
    heading: "Response to paragraph 6",
    intro: "The defendant admits the execution of the agreement for Plot 18 but disputes the amount paid.",
    quote: "The advance received on 12 February 2026 was ₹1,50,000.",
    tail: "The defendant denies receipt of any further advance.",
    event: "Defendant disputes the amount"
  }
];

function findPages(query) {
  const key = query.trim().normalize().toLowerCase();
  return pages.filter(p => [p.title, p.heading, p.intro, p.quote, p.tail]
    .some(value => value.normalize().toLowerCase().includes(key)));
}

function reviewNotes(decision) {
  return ["Rao v. Mehta | OS 42/2026 | Fictional demo", "Advance amount discrepancy",
    "Reviewer status: " + decision, "",
    ...pages.map(p => p.title + " · p. " + p.page + "\n" + p.quote)
  ].join("\n");
}

if (typeof module !== "undefined") module.exports = { pages, findPages, reviewNotes };

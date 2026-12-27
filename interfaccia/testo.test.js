"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analizza } = require("./testo.js");

const p = (...figli) => ({ t: "p", figli });
const b = (...figli) => ({ t: "b", figli });
const code = (testo) => ({ t: "code", testo });
// Tutto il testo che la persona vedrebbe.
const visto = (x) => {
  if (typeof x === "string") return x;
  if (Array.isArray(x)) return x.map(visto).join(" ");
  return [x.info, x.n, x.testo, x.dominio, x.figli, x.voci, x.testa, x.righe].filter((y) => y !== undefined).map(visto).join(" ");
};
const collegamenti = (x) => (Array.isArray(x) ? x.flatMap(collegamenti)
  : typeof x !== "object" ? [] : [...(x.t === "a" ? [x] : []), ...["figli", "voci", "testa", "righe"].flatMap((k) => collegamenti(x[k] || []))]);

test("CA1 titoli senza salti a partire da h4", () => {
  const livelli = (s) => analizza(s).map((x) => x.livello);
  assert.deepEqual(livelli("## a\n\n#### b\n\n## c\n\n### d"), [4, 5, 4, 5]);
  assert.deepEqual(livelli("# a\n## b\n### c\n#### d\n##### e"), [4, 5, 6, 6, 6]);
  assert.deepEqual(analizza("#12 e #\n#"), [p("#12 e #\n#")]);
});

test("CA1 elenchi annidati, numeri scritti e righe di continuazione", () => {
  assert.deepEqual(analizza("- a\n  segue\n  - b\n    1. c\n- d\n\n3. e\n7. f"), [
    { t: "ul", voci: [{ figli: ["a\nsegue", { t: "ul", voci: [{ figli: ["b", { t: "ol", voci: [{ n: 1, figli: ["c"] }] }] }] }] }, { figli: ["d"] }] },
    { t: "ol", voci: [{ n: 3, figli: ["e"] }, { n: 7, figli: ["f"] }] },
  ]);
  assert.deepEqual(analizza("007. agente\n\n- - -"), [p("007. agente"), p("- - -")]);
});

test("CA1 grassetto e codice in riga", () => {
  assert.deepEqual(analizza("un **forte `x**y`** e ``a`b`` fine"), [p("un ", b("forte ", code("x**y")), " e ", code("a`b"), " fine")]);
});

test("CA1 tabelle", () => {
  assert.deepEqual(analizza("| a | b |\n|:--|--:|\n| 1 \\| 2 | 3 | 4 |\n| 5 |"), [{
    t: "tabella", testa: [["a"], ["b"]], righe: [[["1 | 2"], ["3 | 4"]], [["5"], []]],
  }]);
  assert.deepEqual(analizza("a | b\n---"), [p("a | b\n---")]);
});

test("CA2 il codice a blocchi resta letterale, anche rientrato", () => {
  assert.deepEqual(analizza("```js\n# no **no** <!-- x -->\n~~~\n```"), [{ t: "pre", info: "js", testo: "# no **no** <!-- x -->\n~~~" }]);
  assert.deepEqual(analizza("````\n```\n````"), [{ t: "pre", testo: "```" }]);
  assert.deepEqual(analizza("- a\n\n  ```\n   x\n  ```"), [{ t: "ul", voci: [{ figli: ["a", { t: "pre", testo: " x" }] }] }]);
});

test("CA2 ciò che non è chiuso resta testo", () => {
  assert.deepEqual(analizza("prima\n```sh\n# a\n**b**"), [p("prima"), { t: "pre", testo: "```sh\n# a\n**b**" }]);
  for (const s of ["**aperto", "`aperto", "[a](http://x.it", "a ** b ** c", "src/**/*.js e test/**", "__no__ *no*"]) {
    assert.deepEqual(analizza(s).map(visto), [s], s);
  }
});

test("CA3 HTML e commenti restano testo, e nessun testo sparisce", () => {
  const s = '<!-- nascosto -->\n<script>alert(1)</script>\n<img src=x onerror="alert(1)"> &amp; \\*';
  assert.deepEqual(analizza(s), [p(s)]);
  const lungo = "# T\n> citazione\n\n- [ ] da fare\n| x |\n\nfine[^1]\n[r]: http://x\n~~no~~";
  for (const parola of ["T", "> citazione", "[ ] da fare", "| x |", "fine[^1]", "[r]: http://x", "~~no~~"]) assert.ok(visto(analizza(lungo)).includes(parola), parola);
});

test("CA4 solo https diventa collegamento e il dominio estraneo si vede", () => {
  assert.deepEqual(collegamenti(analizza("[a](https://github.com/x) https://github.com/y.")), [
    { t: "a", url: "https://github.com/x", figli: ["a"] },
    { t: "a", url: "https://github.com/y", figli: ["https://github.com/y"] },
  ]);
  for (const s of ["[a](http://x.it)", "[a](javascript:alert(1))", "[a](data:text/html,x)", "[a](//x.it)", "[a](https://github.com@male.it)",
    "https://utente:segreto@male.it", '[a](https://x.it "titolo nascosto")']) {
    const trovati = collegamenti(analizza(s));
    assert.ok(trovati.every((a) => a.dominio === "x.it"), s);
    assert.ok(visto(analizza(s)).replaceAll(" x.it", "").includes(s.replace("https://x.it", "").split(" ")[0]), s);
  }
  const dominio = (s) => collegamenti(analizza(s)).map((a) => a.dominio);
  assert.deepEqual(dominio("[https://github.com](https://male.it)"), ["male.it"]);
  assert.deepEqual(dominio("https://github.com.male.it https://gіthub.com"), ["github.com.male.it", new URL("https://gіthub.com").hostname]);
  assert.deepEqual(dominio("<https://male.it\\@github.com>"), ["male.it"]);
  assert.deepEqual(collegamenti(analizza("(vedi https://it.wikipedia.org/wiki/A_(b)).")).map((a) => a.figli[0]), ["https://it.wikipedia.org/wiki/A_(b)"]);
  assert.deepEqual(analizza("**https://github.com/a**")[0].figli[0].t, "b");
  assert.equal(visto(analizza("[](https://github.com/vuoto)")).trim(), "https://github.com/vuoto");
});

test("CA5 le immagini sono solo collegamenti", () => {
  assert.deepEqual(analizza("![gatto](https://x.it/g.png)"), [p({ t: "a", url: "https://x.it/g.png", dominio: "x.it", figli: ["Immagine: gatto"] })]);
  assert.deepEqual(analizza("![g](http://x.it/g.png)"), [p("![g](http://x.it/g.png)")]);
});

test("CA6 oltre i limiti il resto è grezzo, senza perdite", () => {
  const profondo = Array.from({ length: 8 }, (_, i) => `${"  ".repeat(i)}- v${i}`).join("\n");
  assert.deepEqual(analizza(`prima\n\n${profondo}`), [p("prima"), { t: "grezzo", testo: profondo }]);
  const larga = `${"|a".repeat(21)}|\n${"|-".repeat(21)}|`;
  assert.deepEqual(analizza(larga), [{ t: "grezzo", testo: larga }]);
  const tanti = "x\n\n".repeat(6000);
  const esito = analizza(tanti);
  assert.ok(esito.length < 5000 && esito.at(-1).t === "grezzo");
  assert.equal(esito.length - 1 + esito.at(-1).testo.split("x").length - 1, 6000);
});

test("CA6 65.536 caratteri ostili in meno di un secondo", () => {
  const pieno = (s) => s.repeat(Math.ceil(65536 / s.length)).slice(0, 65536);
  const casi = ["**", "**a ", " a**", "`", "` ``", "*", "[", "![", "[](", "[](https://", "[a](https://x.it/((", "https://", "https://)", "https://x.it/..",
    "- a\n", " ", "\t- ", "|", "|a|\n|-|\n", "|\n", "```\n", "~~~a\n", "# ", "- ", "1. a\n\n", "- a\n\n  b\n", "- - ", "-\n", "> ", "<!--", "\\|"];
  const testi = [...casi.map(pieno), Array.from({ length: 360 }, (_, i) => `${" ".repeat(i)}- a`).join("\n"),
    `|a|b|\n|-|-|\n${pieno("||\n")}`, `${pieno(" ").slice(0, 30000)}${pieno("-").slice(0, 30000)}x`,
    Array.from({ length: 300 }, (_, i) => "`".repeat(i + 1)).join(" ")];
  for (const s of testi) {
    const inizio = performance.now();
    analizza(s);
    assert.ok(performance.now() - inizio < 1000, JSON.stringify(s.slice(0, 30)));
  }
});

test("un collegamento senza etichetta visibile mostra l'indirizzo", () => {
  for (const vuota of ["", " ", "\u200b\u2060", "\u202e"]) {
    assert.deepEqual(analizza(`[${vuota}](https://github.com/x)`)[0].figli[0].figli, ["https://github.com/x"]);
  }
});

test("elenco, titolo o recinto subito dopo una tabella la chiudono", () => {
  for (const [riga, tipo] of [["- a | b", "ul"], ["1. a | b", "ol"], ["## a | b", "h"], ["``` |", "pre"]]) {
    assert.deepEqual(analizza(`|x|\n|-|\n|1|\n${riga}`).map((x) => x.t), ["tabella", tipo], riga);
  }
});

test("il | dentro il codice in riga non divide la cella", () => {
  assert.deepEqual(analizza("| a | b |\n|-|-|\n| `x | y` | ``|`` |\n| ` | z |")[0].righe,
    [[[code("x | y")], [code("|")]], [["`"], ["z"]]]);
});

test("riempitivi e segni invisibili non fanno da etichetta", () => {
  for (const vuota of ["\u3164", "\u115f\u1160", "\uffa0 \u2800", "\u0301", "\ufe0f"]) {
    assert.deepEqual(analizza(`[${vuota}](https://github.com/x)`)[0].figli[0].figli, ["https://github.com/x"], JSON.stringify(vuota));
  }
});

test("un backtick spaiato in celle diverse non fa sparire la tabella né i backtick", () => {
  assert.deepEqual(analizza("| ` | ` |\n|-|-|\n| ` | ` |"), [{ t: "tabella", testa: [["`"], ["`"]], righe: [[["`"], ["`"]]] }]);
});

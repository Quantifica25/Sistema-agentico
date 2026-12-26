const test = require("node:test");
const assert = require("node:assert/strict");

/* github.js è uno script da browser: si caricano i pochi oggetti globali che usa. */
global.window = { Logica: require("./logica.js") };
require("./github.js");

const rispondi = (corpo, status) => async () => new Response(JSON.stringify(corpo), { status });

test("CA3 la richiesta nasce con una sola chiamata, senza etichette", async (t) => {
  const chiamate = [];
  t.mock.method(global, "fetch", async (url, opzioni) => {
    chiamate.push([opzioni.method, url, JSON.parse(opzioni.body)]);
    return rispondi({ number: 42, title: "T", html_url: "u", labels: [], updated_at: "d" }, 201)();
  });
  const voce = await window.FonteGitHub.creaRichiesta("T", "C");
  assert.deepEqual(chiamate, [["POST", "https://api.github.com/repos/Quantifica25/Sistema-agentico/issues", { title: "T", body: "C" }]]);
  assert.deepEqual([voce.numero, voce.titolo, voce.url, voce.pr, voce.etichette], [42, "T", "u", false, []]);
});

test("CA6 un rifiuto di GitHub diventa un errore con un messaggio", async (t) => {
  t.mock.method(global, "fetch", rispondi({ message: "no" }, 422));
  await assert.rejects(window.FonteGitHub.creaRichiesta("T", "C"), /rifiutato la richiesta \(422\)/);
});

for (const [caso, risposta] of [
  ["un 500", rispondi({ message: "no" }, 500)],
  ["la rete caduta", async () => { throw new TypeError("rete"); }],
  ["un 201 con il corpo illeggibile", async () => new Response("{", { status: 201 })],
]) {
  test(`CA6 con ${caso} avvisa che la richiesta può essere già nata`, async (t) => {
    t.mock.method(global, "fetch", risposta);
    await assert.rejects(window.FonteGitHub.creaRichiesta("T", "C"), /Non so se la richiesta è stata creata/);
  });
}

/* Dati inventati per provare l'interfaccia senza toccare il repository. */
(function () {
  "use strict";
  const L = window.Logica;
  const F = window.Faccina;
  const faccina = (id) => F.nomeFile(F.PARTENZA[id]);
  const nomi = { "product-manager": "Bussola", architect: "Compasso", qa: "Lente", developer: "Codice", reviewer: "Bilancia", devops: "Razzo", "project-manager": "Metronomo" };
  const fa = (minuti) => new Date(Date.now() - minuti * 60000).toISOString();
  const CASA = "https://github.com/Quantifica25/Sistema-agentico";
  const voce = (numero, titolo, etichette, minuti, altro) => ({ numero, titolo, etichette, url: CASA, pr: false, bozza: false, chiude: [], sintesi: "", aggiornata: fa(minuti), ...altro });
  const lancio = (id, stato, conclusione, minuti, titolo) => ({ titolo, workflow: L.percorsoWorkflow(id), stato, conclusione, url: "", data: fa(minuti) });
  const caricate = {};
  let ultimoId = 0;
  const commento = (numero, minuti, testo, autore = "persona-di-esempio") => ({ id: ++ultimoId, numero, autore, legame: "OWNER", bot: false, creato: fa(minuti), testo, url: CASA });
  const passaggi = (numero, ruolo, minuti) => commento(numero, minuti, `### Passaggi della squadra\nAgenti al lavoro in Claude Code su questa issue. Orari in UTC.\n\n- ${ruolo}: inizio · ${fa(minuti).slice(0, 19)}Z`);
  // Quello che la finestra di lettura mostra oltre ai commenti: descrizione e, per le pull request, file e controlli.
  const giro = (id, name, conclusion) => ({ id, name, app: { id: 1 }, status: "completed", conclusion, html_url: CASA });
  const vercel = { context: "Vercel – interfaccia", state: "success", target_url: CASA };
  const testi = {
    12: "Chi prepara i report deve poter scaricare l'elenco clienti.",
    14: "Se un pagamento non riesce, nessuno se ne accorge finché il cliente non scrive.",
    15: "Fixes #11\n\nIl totale con IVA ora si arrotonda una sola volta, alla fine dell'ordine.",
    20: "Aggiunge il filtro per data all'elenco degli ordini.",
  };
  const pull = {
    15: { sha: "1111111", file: [["interfaccia/totale.js", "modified", 12, 4], ["interfaccia/totale.test.js", "added", 30, 0]], giri: [giro(1, "Test", "success"), giro(2, "Agenti compilati", "success")] },
    20: { sha: "2222222", file: [["interfaccia/filtro.js", "added", 48, 0]], giri: [giro(3, "Test", "failure"), giro(4, "Agenti compilati", "success")] },
  };
  const dati = {
    profili: Object.fromEntries(L.RUOLI.map(({ id }) => [id, { nome: nomi[id], avatar: faccina(id), modello: { architect: "opus", "project-manager": "haiku" }[id] || "sonnet" }])),
    avatar: L.RUOLI.map(({ id }) => faccina(id)),
    installati: L.RUOLI.map(({ id }) => id),
    voci: [
      voce(12, "Esporta l'elenco clienti in CSV", ["piano-da-approvare"], 18),
      voce(14, "Avvisa quando un pagamento non va a buon fine", ["requisiti-da-rivedere"], 42),
      voce(15, "Correggi il totale con IVA negli ordini", [], 180, { pr: true, chiude: [11] }),
      voce(11, "Totale con IVA sbagliato negli ordini", ["piano-da-approvare"], 200),
      voce(17, "Ricerca per codice prodotto", [], 6),
      voce(20, "Filtra gli ordini per data", [], 25, { pr: true }),
      voce(16, "Accesso con account aziendale", ["agente-progetta"], 2),
      voce(19, "Ricorda i filtri dell'elenco ordini", ["proposta"], 30, { sintesi: "Chi controlla gli ordini non deve reimpostare i filtri ogni volta." }),
      voce(18, "Segnala i clienti doppi durante l'inserimento", ["proposta"], 90, { sintesi: "Meno schede duplicate da unire a mano." }),
    ],
    commenti: [
      commento(12, 60, '<img src="x" alt=""> **Bussola** · Product Manager\n\n## Requisiti\n\n**Obiettivo:** scaricare l\'elenco clienti in CSV.\n\n- CA1. Il file ha una riga per cliente, con nome, email e città.\n- CA2. Le lettere accentate restano leggibili in un foglio di calcolo.'),
      commento(12, 20, "## Architettura\n\nIl CSV si compone nel browser, **senza librerie**: vedi `esporta.js`.\n\n### Task\n\n- T1. Funzione che scrive le righe, con i test:\n  - separatore `;`\n  - virgolette raddoppiate\n- T2. Pulsante «Esporta» sopra l'elenco.\n\n```js\nconst riga = (campi) => campi.map((c) => `\"${c.replaceAll('\"', '\"\"')}\"`).join(\";\");\n```\n\n| Colonna | Contenuto | Obbligatoria |\n|---|---|---|\n| Nome | Ragione sociale o nome e cognome | sì |\n| Email | Indirizzo principale | no |"),
      commento(15, 170, "## Validazione\n\nProvati 8 casi di arrotondamento: tutti corretti."),
      commento(15, 160, "## Revisione\n\nNessun problema di sicurezza. Da approvare."),
      commento(15, 150, "## Rilascio\n\nSi può rilasciare. Per tornare indietro basta annullare il commit."),
      passaggi(17, "Developer", 5),
      passaggi(15, "DevOps", 120),
    ],
    esecuzioni: [lancio("architect", "in_progress", null, 2, "#16"), lancio("product-manager", "completed", "success", 45, "#14"), lancio("reviewer", "completed", "failure", 170, "#15")],
  };
  const prompt = Object.fromEntries(L.RUOLI.map(({ id, ruolo, compito }) => [id, `# Ruolo\nNella squadra fai il lavoro di ${ruolo}.\n\n# Responsabilità principali\n1. ${compito}.\n\n# In questo progetto\n- Scrivi in italiano.\n`]));
  window.FonteEsempio = {
    esempio: true,
    collegato: () => true,
    carica: async () => structuredClone(dati),
    async creaRichiesta(titolo) {
      const nuova = voce(Math.max(...dati.voci.map((v) => v.numero)) + 1, titolo, [], 0);
      dati.voci.unshift(nuova);
      return structuredClone(nuova);
    },
    async salvaProfilo(id, { nome, avatar, modello, immagine }) {
      L.scriviProfilo({ nome, avatar, modello });
      if (immagine) { caricate[avatar] = immagine; dati.avatar.push(avatar); }
      dati.profili[id] = { nome: nome.trim(), avatar, modello };
      return {};
    },
    leggiPrompt: async (id) => ({ testo: prompt[id], sha: prompt[id] }),
    async salvaPrompt(id, testo) {
      const errore = L.controllaPrompt(testo);
      if (errore) throw new Error(errore);
      prompt[id] = L.pulisciPrompt(testo);
      return {};
    },
    async avvia(ruolo, { numero }) {
      const scelta = dati.voci.find((v) => v.numero === numero);
      scelta.aggiornata = fa(0);
      dati.esecuzioni.unshift(lancio(ruolo.id, "in_progress", null, 0, `#${numero}`));
    },
    async accettaProposta(numero) {
      const scelta = dati.voci.find((v) => v.numero === numero);
      if (!scelta) return "gia-chiusa";
      if (!scelta.etichette.includes("proposta")) return "gia-accettata";
      scelta.etichette = scelta.etichette.filter((e) => e !== "proposta");
      return "fatta";
    },
    async scartaProposta(numero) {
      const i = dati.voci.findIndex((v) => v.numero === numero);
      if (i < 0) return "gia-chiusa";
      dati.voci.splice(i, 1);
      return "fatta";
    },
    urlAvatar: (file) => caricate[file] || `esempio/${file}`,
    async leggiVoce({ numero }) {
      const v = dati.voci.find((x) => x.numero === numero);
      if (!v) throw new Error("La voce non c'è più.");
      const p = v.pr && (pull[numero] || { sha: "", file: [], giri: [] });
      const chiude = v.chiude;
      return structuredClone({
        voce: {
          numero, pr: v.pr, chiude, titolo: v.titolo, testo: testi[numero] || "", autore: "persona-di-esempio", creato: v.aggiornata, url: v.url, stato: "open",
          ...(p && { unita: false, bozza: v.bozza, base: "main", repo: "Quantifica25/Sistema-agentico", sha: p.sha, mergeable: true, statoUnione: "clean" }),
        },
        commenti: dati.commenti.filter((c) => [numero, ...chiude].includes(c.numero)),
        file: p ? p.file.map(([nome, stato, piu, meno]) => ({ nome, prima: "", stato, piu, meno })) : [],
        controlli: p ? L.controlli(p.giri, p.giri.length ? [vercel] : []) : [],
        completo: true,
      });
    },
    statoVoce: async (numero) => (dati.voci.some((v) => v.numero === numero) ? "open" : "closed"),
    async commenta(numero, testo) {
      const nuovo = commento(numero, 0, testo);
      dati.commenti.push(nuovo);
      return structuredClone(nuovo);
    },
    async unisci(numero) {
      const chiuse = [numero, ...(dati.voci.find((v) => v.numero === numero)?.chiude || [])];
      dati.voci = dati.voci.filter((v) => !chiuse.includes(v.numero));
    },
  };
})();

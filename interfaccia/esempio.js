/* Dati inventati per provare l'interfaccia senza toccare il repository. */
(function () {
  "use strict";
  const L = window.Logica;
  const nomi = { "product-manager": "Bussola", architect: "Compasso", qa: "Lente", developer: "Codice", reviewer: "Bilancia", devops: "Razzo", "project-manager": "Metronomo" };
  const fa = (minuti) => new Date(Date.now() - minuti * 60000).toISOString();
  const voce = (numero, titolo, etichette, minuti, altro) => ({ numero, titolo, etichette, url: "", pr: false, bozza: false, chiude: [], aggiornata: fa(minuti), ...altro });
  const lancio = (id, stato, conclusione, minuti, titolo) => ({ titolo, workflow: L.percorsoWorkflow(id), stato, conclusione, url: "", data: fa(minuti) });
  const caricate = {};
  const dati = {
    profili: Object.fromEntries(L.RUOLI.map(({ id }) => [id, { nome: nomi[id], avatar: `${id}.png`, modello: { architect: "opus", "project-manager": "haiku" }[id] || "sonnet" }])),
    avatar: L.RUOLI.map(({ id }) => `${id}.png`),
    installati: L.RUOLI.map(({ id }) => id),
    voci: [
      voce(12, "Esporta l'elenco clienti in CSV", ["piano-da-approvare"], 18),
      voce(14, "Avvisa quando un pagamento non va a buon fine", ["requisiti-da-rivedere"], 42),
      voce(15, "Correggi il totale con IVA negli ordini", [], 180, { pr: true, chiude: [11] }),
      voce(11, "Totale con IVA sbagliato negli ordini", ["piano-da-approvare"], 200),
      voce(17, "Ricerca per codice prodotto", [], 6),
      voce(16, "Accesso con account aziendale", ["agente-progetta"], 2),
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
    urlAvatar: (file) => caricate[file] || `esempio/${file}`,
  };
})();

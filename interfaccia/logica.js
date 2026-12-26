/* Regole pure dell'interfaccia: nessun accesso alla rete o alla pagina.
   Si caricano nel browser come `Logica` e nei test con require(). */
(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.Logica = crea();
})(this, function () {
  "use strict";

  // L'ordine è quello della linea di lavoro. `etichetta` avvia l'agente su GitHub.
  const RUOLI = [
    { id: "product-manager", ruolo: "Product Manager", compito: "Trasforma la richiesta in requisiti e compiti", etichetta: "agente-requisiti", su: "issue" },
    { id: "architect", ruolo: "Architect", compito: "Progetta l'architettura", etichetta: "agente-progetta", su: "issue" },
    { id: "developer", ruolo: "Developer", compito: "Scrive il codice e apre la pull request" },
    { id: "qa", ruolo: "QA", compito: "Verifica il codice rispetto ai requisiti" },
    { id: "reviewer", ruolo: "Reviewer", compito: "Controlla la pull request e segnala i problemi", etichetta: "agente-rivedi", su: "pr" },
    { id: "devops", ruolo: "DevOps", compito: "Verifica che la pull request si possa rilasciare", etichetta: "agente-rilascio", su: "pr" },
    { id: "project-manager", ruolo: "Project Manager", compito: "Dice a che punto è il lavoro e che cosa lo blocca", etichetta: "agente-coordina", su: "issue" },
  ];

  // I valori ammessi sono quelli letti da .github/workflows/shared/modello.md.
  const MODELLI = [
    { id: "haiku", nome: "Haiku", nota: "il più economico" },
    { id: "sonnet", nome: "Sonnet", nota: "equilibrato" },
    { id: "opus", nome: "Opus", nota: "più capace", caro: true },
    { id: "fable", nome: "Fable", nota: "il più capace e costoso", caro: true },
  ];
  const MODELLO_BASE = "sonnet";
  const modelloValido = (id) => MODELLI.some((m) => m.id === id);

  const CARTELLA = ".github/agenti/";
  const percorsoProfilo = (id) => `${CARTELLA}${id}.md`;
  const percorsoAvatar = (file) => `${CARTELLA}avatar/${file}`;
  const percorsoWorkflow = (id) => `.github/workflows/${id}.lock.yml`;

  function controllaNome(nome) {
    const n = nome.trim();
    if (!n) return "Scrivi un nome.";
    if (n.length > 40) return "Il nome può avere al massimo 40 caratteri.";
    // Il nome finisce nelle istruzioni dell'agente e in testo Markdown.
    if (/[<>{}$`*[\]]|\p{C}|\p{Zl}|\p{Zp}/u.test(n)) return "Togli i caratteri speciali: < > { } $ ` * [ ] non sono ammessi.";
    return "";
  }

  const avatarValido = (file) => /^[a-z0-9][a-z0-9-]*\.png$/.test(file);

  function leggiProfilo(testo) {
    const nome = /^Nome:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "";
    const avatar = /^Avatar:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "";
    const modello = (/^Modello:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "").toLowerCase();
    return {
      nome: controllaNome(nome) ? "" : nome,
      avatar: avatarValido(avatar) ? avatar : "",
      // Senza la riga l'agente usa il modello di base; un valore sbagliato lo ferma.
      modello: modello ? (modelloValido(modello) ? modello : "") : MODELLO_BASE,
    };
  }

  function scriviProfilo({ nome, avatar, modello }) {
    const errore = controllaNome(nome);
    if (errore) throw new Error(errore);
    if (!avatarValido(avatar)) throw new Error("Il file dell'avatar non è valido.");
    if (!modelloValido(modello)) throw new Error("Scegli un modello AI.");
    return `Nome: ${nome.trim()}\nAvatar: ${avatar}\nModello: ${modello}\n`;
  }

  function numeroDi(esecuzione) {
    const n = /#(\d+)$/.exec(esecuzione.titolo);
    return n ? Number(n[1]) : null;
  }

  /* Dice a che punto è una issue o una pull request, chi deve muoversi
     e quali agenti si possono avviare. GitHub toglie l'etichetta di avvio appena
     l'agente parte: da quel momento lo si riconosce dall'esecuzione aperta,
     se il suo nome finisce con il numero, come "Architect #12". */
  function tappa(voce, esecuzioni = []) {
    const ha = (e) => voce.etichette.includes(e);
    const adatti = RUOLI.filter((r) => r.su === (voce.pr ? "pr" : "issue"));
    const attivo = adatti.find((r) => esecuzioni.some((e) => e.workflow === percorsoWorkflow(r.id) && e.stato !== "completed" && numeroDi(e) === voce.numero));
    if (attivo) return { dove: attivo.id, tocca: "agente", testo: "In corso", avvia: [] };
    const richiesto = adatti.find((r) => ha(r.etichetta));
    if (richiesto) return { dove: richiesto.id, tocca: "agente", testo: "Avvio richiesto", avvia: [] };
    const persona = (dove, testo, ...avvia) => ({ dove, tocca: "persona", testo, avvia });
    if (voce.pr) {
      return voce.bozza
        ? persona("reviewer", "Bozza da completare", "reviewer")
        : persona("merge", "Controlla la pull request e decidi il merge", "reviewer", "devops");
    }
    if (ha("piano-da-approvare")) return persona("piano", "Leggi l'architettura e decidi se va bene", "project-manager");
    if (ha("requisiti-da-rivedere")) return persona("requisiti", "Leggi i requisiti, poi fai partire l'architettura", "architect", "project-manager");
    return persona("inizio", "Richiesta nuova", "product-manager", "project-manager");
  }

  /* `esecuzioni` va dalla più recente alla meno recente. Le esecuzioni saltate
     nascono dalle etichette che non riguardano l'agente e non contano. */
  function statoAgente(esecuzioni, installato) {
    if (!installato) return { stato: "assente", testo: "Non ancora attivo" };
    const ultima = esecuzioni.find((e) => e.conclusione !== "skipped");
    if (!ultima) return { stato: "attesa", testo: "Pronto, mai avviato" };
    if (ultima.stato !== "completed") return { stato: "lavoro", testo: "Al lavoro", ultima };
    if (ultima.conclusione === "success") return { stato: "attesa", testo: "Pronto", ultima };
    if (ultima.conclusione === "cancelled") return { stato: "attesa", testo: "Ultimo avvio annullato", ultima };
    return { stato: "errore", testo: "Ultimo avvio non riuscito", ultima };
  }

  return { RUOLI, MODELLI, percorsoProfilo, percorsoAvatar, percorsoWorkflow, controllaNome, avatarValido, leggiProfilo, scriviProfilo, tappa, numeroDi, statoAgente };
});

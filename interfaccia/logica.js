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
    { id: "architect", ruolo: "Architect", compito: "Propone il piano tecnico", etichetta: "agente-progetta", su: "issue" },
    { id: "qa", ruolo: "QA", compito: "Scrive i test prima del codice" },
    { id: "developer", ruolo: "Developer", compito: "Scrive il codice finché i test passano" },
    { id: "reviewer", ruolo: "Reviewer", compito: "Controlla la pull request e segnala i problemi", etichetta: "agente-rivedi", su: "pr" },
    { id: "devops", ruolo: "DevOps", compito: "Pubblica la versione approvata", automazione: true },
    { id: "project-manager", ruolo: "Project Manager", compito: "Tiene in ordine il flusso e segna i progressi", automazione: true },
  ];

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
    return {
      nome: controllaNome(nome) ? "" : nome,
      avatar: avatarValido(avatar) ? avatar : "",
    };
  }

  function scriviProfilo({ nome, avatar }) {
    const errore = controllaNome(nome);
    if (errore) throw new Error(errore);
    if (!avatarValido(avatar)) throw new Error("Il file dell'avatar non è valido.");
    return `Nome: ${nome.trim()}\nAvatar: ${avatar}\n`;
  }

  function numeroDi(esecuzione) {
    const n = /#(\d+)$/.exec(esecuzione.titolo);
    return n ? Number(n[1]) : null;
  }

  /* Dice a che punto è una issue o una pull request, chi deve muoversi
     e quale agente si può avviare. GitHub toglie l'etichetta di avvio appena
     l'agente parte: da quel momento lo si riconosce dall'esecuzione aperta,
     se il suo nome finisce con il numero, come "Architect #12". */
  function tappa(voce, esecuzioni = []) {
    const ha = (e) => voce.etichette.includes(e);
    const attivo = RUOLI.find((r) => r.su === (voce.pr ? "pr" : "issue") &&
      esecuzioni.some((e) => e.workflow === percorsoWorkflow(r.id) && e.stato !== "completed" && numeroDi(e) === voce.numero));
    if (attivo) return { dove: attivo.id, tocca: "agente", testo: "In corso" };
    if (voce.pr) {
      if (ha("agente-rivedi")) return { dove: "reviewer", tocca: "agente", testo: "Revisione richiesta" };
      if (voce.bozza) return { dove: "reviewer", tocca: "persona", testo: "Bozza da completare", avvia: "reviewer" };
      return { dove: "merge", tocca: "persona", testo: "Controlla la pull request e decidi il merge", avvia: "reviewer" };
    }
    if (ha("agente-progetta")) return { dove: "architect", tocca: "agente", testo: "Piano tecnico richiesto" };
    if (ha("agente-requisiti")) return { dove: "product-manager", tocca: "agente", testo: "Requisiti richiesti" };
    if (ha("piano-da-approvare")) return { dove: "piano", tocca: "persona", testo: "Leggi il piano tecnico e decidi se va bene" };
    if (ha("requisiti-da-rivedere")) return { dove: "requisiti", tocca: "persona", testo: "Leggi i requisiti, poi fai partire il piano", avvia: "architect" };
    return { dove: "inizio", tocca: "persona", testo: "Richiesta nuova", avvia: "product-manager" };
  }

  /* `esecuzioni` va dalla più recente alla meno recente. Le esecuzioni saltate
     nascono dalle etichette che non riguardano l'agente e non contano. */
  function statoAgente(ruolo, esecuzioni, installato) {
    if (!installato) return { stato: "assente", testo: ruolo.automazione ? "Automazione da creare" : "Non ancora attivo" };
    const ultima = esecuzioni.find((e) => e.conclusione !== "skipped");
    if (!ultima) return { stato: "attesa", testo: "Pronto, mai avviato" };
    if (ultima.stato !== "completed") return { stato: "lavoro", testo: "Al lavoro", ultima };
    if (ultima.conclusione === "success") return { stato: "attesa", testo: "Pronto", ultima };
    if (ultima.conclusione === "cancelled") return { stato: "attesa", testo: "Ultimo avvio annullato", ultima };
    return { stato: "errore", testo: "Ultimo avvio non riuscito", ultima };
  }

  return { RUOLI, percorsoProfilo, percorsoAvatar, percorsoWorkflow, controllaNome, avatarValido, leggiProfilo, scriviProfilo, tappa, numeroDi, statoAgente };
});

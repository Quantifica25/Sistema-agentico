# Sistema-agentico
adottare un'architettura multi-agente basata su ruoli specializzati e orchestrata tramite una pipeline CI/CD con punti di controllo umani


## Come funziona

Una issue diventa un elenco di requisiti, poi un'architettura e infine una pull request controllata. Una persona risponde alle domande strategiche e approva il merge e il rilascio. Il primo software su cui lavorano gli agenti è l'[interfaccia grafica](interfaccia/README.md) di questo stesso sistema.

| Agente | Come si avvia | Che cosa produce |
| --- | --- | --- |
| Product Manager | Etichetta `agente-requisiti` su una issue | Un commento con user story e criteri di accettazione, e l'etichetta `requisiti-da-rivedere` |
| Architect | Etichetta `agente-progetta` sulla stessa issue | Un commento con l'architettura e l'etichetta `piano-da-approvare` |
| Developer | Etichetta `agente-sviluppa` sulla issue, o sulla pull request per le correzioni | Una pull request in bozza, o nuovi commit su quella esistente. Tocca solo `interfaccia/` |
| QA | Etichetta `agente-verifica` sulla pull request | Un commento con stato, scenari e bug, e i test mancanti. Tocca solo i file `*.test.js` |
| Reviewer | Etichetta `agente-rivedi` su una pull request | Una review con l'esito e commenti sulle righe |
| DevOps | Etichetta `agente-rilascio` su una pull request | Un commento che dice se si può rilasciare e come tornare indietro |
| Project Manager | Etichetta `agente-coordina` su una issue | Un commento con stato, task, blocchi e prossimo passo |

Applicare `agente-sviluppa` a una issue vale come approvazione di requisiti e architettura. Solo gli amministratori del repository possono avviare gli agenti. Per ripetere un'esecuzione basta riapplicare l'etichetta. Ogni esecuzione ha un tetto di 2 $ per l'agente e di 1 $ per il controllo di sicurezza sui suoi output.

## Il supervisore

La squadra è gerarchica: il Project Manager affida i compiti agli altri sei agenti, controlla ogni consegna e procede da solo. Si ferma per le domande strategiche, definite in [`squadra.md`](.github/agenti/squadra.md), e prima di ogni push e di ogni merge. Ci sono due modi per usarla.

- **In Claude Code, con l'abbonamento Claude**: apri il repository e scrivi `/squadra` seguito dalla richiesta o dal numero di una issue. Il supervisore avvia gli agenti in [`.claude/agents`](.claude/agents) secondo la procedura in [`squadra`](.claude/skills/squadra/SKILL.md).
- **Su GitHub, con una chiave API**: per ora il supervisore indica il passo successivo e una persona applica l'etichetta.

Nome, prompt e modello degli agenti sono gli stessi nei due casi.

## Prima configurazione

Serve solo per usare gli agenti su GitHub.


1. Crea una chiave API nella [Console di Claude](https://platform.claude.com) e salvala in **Settings > Secrets and variables > Actions** con il nome `ANTHROPIC_API_KEY`. L'abbonamento Claude non è supportato.
2. Crea le etichette `agente-requisiti`, `agente-progetta`, `agente-sviluppa`, `agente-verifica`, `agente-rivedi`, `agente-rilascio` e `agente-coordina`.
3. Proteggi il branch `main`: richiedi una pull request e il controllo `Agenti compilati`.
4. In **Settings > Actions > General > Workflow permissions** attiva **Allow GitHub Actions to create and approve pull requests**. Senza, il Developer non può aprire pull request.

I controlli automatici non partono da soli sulle pull request degli agenti: partono quando applichi un'etichetta o le segni come pronte.

## Cambiare ruolo e compito di un agente

Ogni agente ha un prompt in [`.github/agenti/prompt`](.github/agenti/prompt), con ruolo, compito e consegna. Le regole comuni e i passaggi tra un agente e l'altro sono in [`squadra.md`](.github/agenti/squadra.md). Se cambi il titolo o il contenuto di una consegna, controlla anche `squadra.md` e il prompt di chi la riceve.

Non serve ricompilare: la modifica vale dalla prima esecuzione dopo il merge su `main`. Permessi, limiti di spesa e avvio non dipendono dal prompt: sono nei file `.md` in `.github/workflows`.

## Cambiare nome e avatar

Ogni agente ha un profilo in [`.github/agenti`](.github/agenti) e firma con quel nome e quell'avatar i propri commenti. Puoi modificare tutto dal sito di GitHub:

- **Nome**: apri il profilo, per esempio [`product-manager.md`](.github/agenti/product-manager.md), e cambia la riga `Nome`.
- **Avatar**: carica un'immagine quadrata in [`.github/agenti/avatar`](.github/agenti/avatar) e scrivi il nome del file nella riga `Avatar`.

Non serve ricompilare: la modifica vale dalla prima esecuzione dopo il merge su `main`. L'autore tecnico dei commenti resta `github-actions`.

## Scegliere il modello AI

La riga `Modello` del profilo decide con quale modello Claude lavora l'agente. Ogni agente può averne uno diverso.

| Valore | Modello | Prezzo per milione di token (input / output) |
| --- | --- | --- |
| `haiku` | Claude Haiku 5.5 | 0,10 $ / 0,50 $, cinque volte tanto oltre 100.000 token di contesto |
| `sonnet` | Claude Sonnet 5.5 | 2 $ / 10 $ |
| `opus` | Claude Opus 5.5 | 4 $ / 20 $ |
| `fable` | Claude Fable 5.1 | 10 $ / 50 $ |

Senza la riga si usa `sonnet`. Con un valore diverso l'esecuzione si ferma prima di chiamare il modello. Il tetto di 2 $ è uguale per tutti, quindi un modello più costoso può raggiungerlo prima di finire. Il controllo di sicurezza sugli output usa sempre `sonnet`.

Non serve ricompilare. Le versioni esatte e i prezzi sono in [`modello.md`](.github/workflows/shared/modello.md): se li cambi, ricompila.

## Cambiare permessi, limiti o avvio

Modifica il file `.md` in `.github/workflows/`, poi ricompila con [gh-aw](https://github.com/github/gh-aw) 1.0.0:

```bash
gh aw compile --strict --action-tag 8bb3a0c40b7e56f1434fb5658d689304d26c77a1
```

Il valore finale è il commit della versione 1.0.0 di gh-aw, così le azioni usate non cambiano senza una modifica esplicita.

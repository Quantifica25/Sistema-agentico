# Regole per gli agenti

Questo repository contiene le definizioni degli agenti che sviluppano software. Le leggono sia gli agenti sia le persone.

- Scrivi in italiano issue, piani, commenti e descrizioni delle pull request.
- Ruolo e compito di ogni agente sono in `.github/agenti/prompt`, le regole comuni in `.github/agenti/squadra.md`. Permessi, limiti e avvio sono nei file `.github/workflows/*.md`. I file `.lock.yml` sono generati: non modificarli a mano.
- Dopo ogni modifica ai file `.github/workflows/*.md` ricompila con gh-aw 1.0.0, usando il comando indicato nel README, e includi il file generato nello stesso commit.
- Nessun agente approva, unisce o rilascia: queste decisioni spettano a una persona.
- Il repository è pubblico, e lo sono anche i log di GitHub Actions. Non scrivere segreti o dati riservati in issue, commenti o codice.
- Il software in sviluppo è in `interfaccia/`: pagina statica senza dipendenze né compilazione. Test: `node --test interfaccia/*.test.js`.

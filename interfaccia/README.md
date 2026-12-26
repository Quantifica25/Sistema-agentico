# Interfaccia grafica

La cartella `interfaccia/` contiene una pagina statica, senza dipendenze né compilazione. Mostra gli agenti lungo la linea di lavoro, le decisioni che spettano a una persona e i lavori in corso. Permette di cambiare nome, avatar e modello AI di ogni agente e di avviarlo.

- **Aprirla**: basta aprire `interfaccia/index.html` nel browser. Con `?esempio` in fondo all'indirizzo usa dati inventati.
- **Modificare**: per salvare o avviare un agente serve un token GitHub limitato a questo repository. La pagina guida nella creazione. Il token resta nel browser.
- **Profili**: nome, avatar e modello sono salvati in `.github/agenti/`. Se `main` è protetto, la pagina apre una pull request.
- **Test**: `node --test` nella cartella `interfaccia/`.

---
# Legge dal profilo dell'agente, sul branch principale, il modello AI da usare.
import-schema:
  profilo:
    type: string
    required: true
    description: Nome del file del profilo in .github/agenti, senza estensione.
models:
  # Prezzi in dollari per token: servono a far rispettare il tetto di spesa.
  # Se cambi le versioni nel passaggio qui sotto, aggiorna anche questi valori.
  providers:
    anthropic:
      models:
        # Tariffa di Haiku oltre 100.000 token di contesto: sotto costa un quinto.
        claude-haiku-5-5:
          cost: {input: "5e-07", output: "2.5e-06", cache_read: "5e-08", cache_write: "6.25e-07"}
        claude-sonnet-5-5:
          cost: {input: "2e-06", output: "1e-05", cache_read: "1e-07", cache_write: "2.5e-06"}
        claude-opus-5-5:
          cost: {input: "4e-06", output: "2e-05", cache_read: "2e-07", cache_write: "5e-06"}
        claude-fable-5-1:
          cost: {input: "1e-05", output: "5e-05", cache_read: "2.5e-07", cache_write: "1.25e-05"}
jobs:
  modello:
    runs-on: ubuntu-latest
    needs: [pre_activation]
    if: needs.pre_activation.outputs.activated == 'true'
    permissions:
      contents: read
    outputs:
      id: ${{ steps.leggi.outputs.id }}
    steps:
      - name: Leggi il modello dal profilo
        id: leggi
        env:
          GH_TOKEN: ${{ github.token }}
          RAMO: ${{ github.event.repository.default_branch }}
          PROFILO: ${{ github.aw.import-inputs.profilo }}
        run: |
          set -euo pipefail
          testo=$(gh api -H "Accept: application/vnd.github.raw+json" "repos/$GITHUB_REPOSITORY/contents/.github/agenti/$PROFILO.md?ref=$RAMO")
          scelta=$(printf '%s\n' "$testo" | tr -d '\r' | sed -n 's/^Modello:[[:space:]]*//p' | sed -n '1s/[[:space:]]*$//p' | tr '[:upper:]' '[:lower:]')
          case "${scelta:-sonnet}" in
            haiku) id=claude-haiku-5-5 ;;
            sonnet) id=claude-sonnet-5-5 ;;
            opus) id=claude-opus-5-5 ;;
            fable) id=claude-fable-5-1 ;;
            *)
              echo "::error::Modello non valido nel profilo $PROFILO.md. Valori ammessi: haiku, sonnet, opus, fable."
              exit 1
              ;;
          esac
          echo "id=$id" >> "$GITHUB_OUTPUT"
          echo "Modello usato da $PROFILO: $id" >> "$GITHUB_STEP_SUMMARY"
---

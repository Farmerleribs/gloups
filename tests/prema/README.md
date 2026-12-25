# Mode prématuré : contrôles automatiques

Prototype, **pas en ligne**. Le mode s'allume par `prema: true` dans `js/config.js`, ou dans la bêta. Éteint, aucun code du mode ne s'exécute.

1. `git worktree add /tmp/avant <version en ligne>`, y copier `js/supabase.js`, `fonts/` et `tests/qa/mock.js` d'ici, puis `python3 tests/qa/serve.py 8765` dedans.
2. Ici : `python3 tests/qa/serve.py 8766`.
3. `python3 tests/prema/identique.py` : mêmes écrans, mêmes écritures, mêmes images pour les autres bébés. Attendu : 0 écart.
4. `python3 tests/prema/scenarios.py` puis `--device 320`, et `--engine webkit` là où Safari est disponible. Attendu : 0 problème.
5. `tests/prema/base.sh` : migration essayée sur une base PostgreSQL jetable. Attendu : que des OK.
6. `node tests/prema/sieste.js <dossier> [avance] [maturation] [facteur]` : l'estimation de sieste, mesurée sur 3 carnets publics (Agenoria, Baby-data-viz, licence MIT), jamais sur les familles de Gloups. Naissance en avance simulée : aucun carnet n'est connu comme celui d'un prématuré.

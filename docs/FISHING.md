# Pêche

Le joueur pêche à l'étang (Cove Pond), sur les 9 spots décrits dans `ASSETS_STYLE_GUIDE.md` §9 (`fishingSpots` du manifeste, lus par le front et par `socket/src/world.ts`).

## Boucle de jeu (attraper et relâcher)

Au bord d'un spot, la touche d'interaction (clic droit ou G) lance la ligne. Le bouchon vole jusqu'à la bouée, flotte, puis coule quand un poisson mord : il faut alors appuyer de nouveau pour ferrer.

Le socket décide de tout : le moment de la touche, la fenêtre pour ferrer, le poisson et si le joueur est bien au bord. Le front n'envoie que « lancer » et « ferrer », et affiche ce que le socket répond.

| Phase (front) | Ce que voit le joueur | Touche d'interaction | Passe à la suivante quand |
|---|---|---|---|
| `idle` | bulle « Fish » au-dessus de l'eau | `fishing_cast` → `waiting` | — |
| `waiting` | le bouchon vole (0,6 s) puis flotte ; bulle « Strike » | `fishing_strike` (trop tôt) | le socket envoie `fishing_bite` → `biting` |
| `biting` | le bouchon coule et tremble, un cercle s'élargit sur l'eau | `fishing_strike` | le socket envoie `fishing_result` → `caught` ou `missed` |
| `caught` / `missed` | carte du poisson ou message d'échec, 3 s | relance | 3 s → `idle` |

Rien n'est encore donné au joueur : le poisson est relâché.

## Règles du socket (`socket/src/fishing.ts`)

- La touche arrive 0,6 s (vol du bouchon) + entre 2 et 7 s après le lancer, tirée au hasard par le socket.
- Un ferrage compte de la touche jusqu'à 0,9 s après, plus 250 ms de marge réseau (la touche arrive en retard chez le joueur, et son ferrage revient en retard).
- Le poisson est tiré au moment du ferrage, selon le type de spot (sur 100) :

| Spot | Gardon | Perche | Truite | Carpe koï | Arowana doré |
|---|---|---|---|---|---|
| `bank` (berges) | 45 | 35 | 12 | 7 | 1 |
| `jetty` (ponton) | 35 | 30 | 20 | 13 | 2 |
| `mare` | 50 | 20 | 0 | 29 | 1 |

## Contrat des messages

Client → socket :

| Message | Champs | Vérifications du socket |
|---|---|---|
| `fishing_cast` | `spotId` : chaîne de 64 caractères au plus, id d'un spot du manifeste | joueur connecté, pas KO ; à moins de `radius + 0,5 m` du spot (position du serveur, en retard de 50 ms au plus sur celle du joueur, soit 0,43 m en sprint) ; 1 lancer par seconde au plus. Un nouveau lancer remplace la ligne en cours. |
| `fishing_strike` | aucun | une ligne est dehors ; jugé avec l'horloge du serveur et la position du joueur à cet instant. Sans ligne, ignoré. |
| `fishing_cancel` | aucun | retire la ligne, sans réponse. |

Socket → client :

| Message | Champs |
|---|---|
| `fishing_bite` | aucun : le bouchon coule maintenant |
| `fishing_result` | `{ outcome: 'caught', fish: { key, rarity } }` ou `{ outcome: 'missed', reason: 'too_early' \| 'too_late' \| 'walked_away' }` |
| `fishing_error` | `{ message, code }`, `code` = `fishing_not_at_spot` ou `fishing_cooldown` |

## Ce que le joueur peut faire pendant la pêche

- **Bouger, regarder ailleurs** : autorisé. Jusqu'à `radius + 0,5 m` du spot, la ligne tient et la touche d'interaction ferre toujours. Au-delà, le front remonte la ligne et envoie `fishing_cancel`. Le socket vérifie aussi la distance lui-même à la touche et au ferrage (`walked_away`), sans faire confiance au client.
- **Ferrer trop tôt** : `too_early`. Une nouvelle pression relance.
- **Ne pas ferrer** : le socket termine seul la ligne à la fin de la fenêtre (`too_late`).
- **Appuyer plusieurs fois** : le premier ferrage termine la ligne, les suivants sont ignorés.
- **Lancer en courant** : la bulle « Fish » s'affiche à `radius` du spot ; le socket accepte le lancer jusqu'à `radius + 0,5 m`, car sa position du joueur est un peu en retard.
- **Spammer le lancer** : refusé à moins d'une seconde d'intervalle (`fishing_cooldown`). Relancer ne change rien au tirage, qui se fait au ferrage.
- **Être KO** : lancer et ferrer sont ignorés ; la ligne se termine seule.
- **Se déconnecter** : les minuteries de la ligne ne font plus rien.
- **Ouvrir l'inventaire ou un menu** : la pêche continue ; si le poisson mord pendant ce temps, il part (`too_late`).

Chaque cas est couvert par `socket/src/fishing.test.ts` ; l'affichage par `front/src/game/fishing/fishing.test.ts` et le spot visé par la touche par `front/src/game/town/fishingSpots.test.ts`.

## Fichiers

- `socket/src/fishing.ts` : les règles et les trois messages (enregistrés dans `CityRoom.ts`).
- `front/src/game/fishing/fishing.ts` : l'état affiché, construit à partir des messages du socket.
- `front/src/game/town/fishingSpots.ts` : le spot sur lequel agit la touche d'interaction, et jusqu'où la ligne tient.
- `front/src/game/fishing/fishingBobber.ts` : le bouchon, la ligne et le cercle sur l'eau en Three.js.
- `front/src/composables/game/useFishing.ts` : envoie les intentions, reçoit les réponses (`handlers`), anime le bouchon.
- `front/src/components/game/GameFishing.vue` : le panneau en bas de l'écran.
- Constantes partagées : `FISHING_CAST_FLIGHT_MS` et `FISHING_BITE_WINDOW_MS` dans `socket/src/fishing.ts`, recopiées dans `front/src/game/gameRoomConstants.ts`.

## Étapes suivantes

1. **Inventaire** : Laravel ajoute le poisson attrapé (le socket l'appellera avec le résultat qu'il a calculé).
2. **Objets** : poissons et cannes dans `catalog.ts` et la boutique ; la canne en main (modèles déjà prêts dans `public/assets/items/`).
3. **Économie** : vente des poissons (passer par l'`economist`, la pêche est le second métier).
4. **Sons dédiés** : lancer, plouf, touche. Pour l'instant : `whoosh` au lancer, `petanque_point` à la prise.

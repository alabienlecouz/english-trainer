# English Trainer

Application locale pour préparer le **TOEFL** et l'**IELTS** avec de vrais articles et de vraies vidéos. Claude écrit les questions et corrige vos rédactions.

- **Reading** : un article de 600 à 800 mots, sur l'actualité économique ou un sujet au hasard.
- **Listening** : une vidéo YouTube de 4 à 10 minutes, avec la transcription après le quiz.
- **Exercices** : 5 questions expliquées, une rédaction notée et corrigée, 5 expressions à retenir.
- **Flashcards** : vos fautes, du vocabulaire français-anglais, des verbes et des phrases à trou, avec des révisions espacées.

L'application tourne sur votre ordinateur, avec **votre propre compte Claude**. Vos scores et vos cartes restent dans votre navigateur.

## Installation

Il faut [Node.js](https://nodejs.org) 20.9 ou plus récent.

```bash
git clone https://github.com/alabienlecouz/english-trainer
cd english-trainer
npm install
```

Connectez ensuite votre compte Claude avec **l'une** des deux méthodes ci-dessous.

### Méthode 1 : se connecter depuis le terminal

Aucune clé à copier. Installez l'outil officiel `ant` :

```bash
brew install anthropics/tap/ant
```

Sans Homebrew (Windows, Linux), suivez les instructions du [dépôt officiel](https://github.com/anthropics/anthropic-cli). Puis :

```bash
ant auth login
```

Votre navigateur s'ouvre pour valider. La connexion expire au bout de quelques semaines : relancez alors la même commande.

### Méthode 2 : utiliser une clé API

1. Créez une clé sur [platform.claude.com](https://platform.claude.com/settings/keys).
2. Copiez le fichier d'exemple :

   ```bash
   cp .env.example .env.local
   ```

3. Dans `.env.local`, collez la clé après `ANTHROPIC_API_KEY=`.

Si les deux méthodes sont en place, la clé est utilisée en priorité.

### Lancer l'application

```bash
npm run dev
```

Ouvrez http://localhost:3000. La page d'accueil indique si vous êtes connecté à Claude.

## Coût

L'API Claude se paie à l'usage, séparément d'un abonnement claude.ai. Le modèle par défaut, `claude-haiku-5-5`, est le moins cher : comptez moins d'un centime par session (estimation). Vous pouvez fixer une limite de dépense dans la Console Claude.

| Variable de `.env.local` | Rôle |
| --- | --- |
| `ANTHROPIC_API_KEY` | Votre clé. À laisser vide avec `ant auth login`. |
| `ANTHROPIC_MODEL` | Facultative. `claude-haiku-5-5` par défaut, `claude-sonnet-5-5` pour une correction plus fine mais environ 20 fois plus chère. |
| `YOUTUBE_API_KEY` | Facultative. Cherche les vidéos avec l'API officielle de YouTube. |

## Sécurité

- **Ne publiez jamais `.env.local`.** Git l'ignore déjà. Si une clé a été publiée, supprimez-la tout de suite dans la Console : l'effacer du dépôt ne suffit pas.
- Les identifiants restent côté serveur, sur votre ordinateur. Ils ne sont jamais envoyés au navigateur.
- Le serveur n'écoute que sur `localhost`, et l'API refuse toute requête qui ne vient pas des pages de l'application.
- **Cette version n'est pas faite pour être hébergée en ligne.** Elle n'a pas de comptes utilisateurs : tous les visiteurs dépenseraient votre crédit. C'est pourquoi l'API refuse de répondre ailleurs que sur `localhost`.
- Le contenu étudié, vos rédactions, vos fautes récentes et vos mots enregistrés sont envoyés à Claude pour créer les exercices.

## Flashcards

| Paquet | Contenu |
| --- | --- |
| My mistakes | Les fautes de vos rédactions, ajoutées automatiquement |
| Vocabulary | Traduction à écrire ; vos mots enregistrés passent en premier |
| Verbs | Conjugaison, sans appel à Claude |
| Missing word | Grammaire à choix multiple, orientée vers vos fautes récentes |

Une carte réussie revient après 1, 3, 7, 16 puis 35 jours. Une carte ratée revient dans la même série, puis le lendemain.

## Sources et limites

- **Finance** : The Conversation, NPR et le blog de la BCE, sur les 60 derniers jours. Vidéos du dernier mois. **Random** : Wikipedia ou NPR.
- Les textes sont téléchargés à la demande et ne font pas partie de ce dépôt. Ils appartiennent à leurs auteurs. Ceux de The Conversation sont sous licence CC BY-ND : ne publiez pas les versions raccourcies par l'application.
- La recherche et les sous-titres YouTube passent par des bibliothèques non officielles, qui peuvent cesser de fonctionner.
- Les notes sont des estimations faites par une IA, pas des résultats officiels. Ce projet n'est affilié ni à ETS, ni à l'IELTS, ni à Anthropic.

## Développement

```
src/app/api          routes : contenu, exercices, correction, cartes, état de la connexion
src/lib/server       sources, appels à Claude et contrôle des requêtes (http.ts)
src/lib/cards.ts     cartes, vérification des réponses et calendrier de révision
src/lib/storage.ts   données gardées dans le navigateur (localStorage)
src/components       interface ; Trainer.tsx enchaîne les étapes d'une session
```

```bash
npm run lint
npm run build
```

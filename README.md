# Deux cœurs, un projet

Page d’inscription au séminaire et au talk-show pour célibataires, fiancé(e)s et jeunes.
Paroisse EEC de Bonamoutongo, vendredi 11 décembre, 18h à 20h (séminaire puis talk-show, le même soir).

- `site/index.html` : la page d’inscription publique (sections claires et sombres, animations, compte à rebours)
- `site/images/` : les photos et le logo
- `site/admin.html` : la page admin (liste des inscrits et statistiques), protégée par mot de passe
- `site/config.js` : contient l’adresse du script Google (remplie automatiquement par Coolify)
- `apps-script/Code.gs` : le script Google qui enregistre les inscriptions dans une feuille Google Sheets et fournit les données à la page admin
- `Dockerfile` + `docker/` : l’image nginx utilisée par Coolify

## 1. Préparer la feuille Google (une seule fois)

1. Créez une feuille Google Sheets vide, puis ouvrez **Extensions → Apps Script**.
2. Collez tout le contenu de `apps-script/Code.gs` et enregistrez.
3. Choisissez la fonction `installer` et cliquez sur **Exécuter**. Acceptez les autorisations.
   Cela crée les onglets : Tableau de bord, Toutes les inscriptions, Célibataires, Fiancé(e)s, Jeunes,
   Questions aux couples.
4. **Déployer → Nouveau déploiement → Application Web**.
   Exécuter en tant que : **Moi**. Accès : **Tout le monde**. Copiez l’URL qui se termine par `/exec`.
5. Revenez sur la feuille Google et rechargez-la (F5). Un menu **Deux cœurs** apparaît.
   Cliquez sur **Deux cœurs → Définir le mot de passe admin** et choisissez un mot de passe
   (8 caractères minimum). C’est ce mot de passe qui ouvre la page admin.
6. Partagez la feuille Google avec les organisateurs si besoin (Lecteur ou Éditeur).

> Si vous modifiez `Code.gs` plus tard, il faut publier une nouvelle version :
> **Déployer → Gérer les déploiements → ✏️ Modifier → Version : Nouvelle version → Déployer.**
> L’URL `/exec` reste la même.

## 2. Déployer sur Coolify

1. Dans Coolify : **+ New → Resource → Private Repository (with GitHub App)**
   (le dépôt GitHub est privé ; connectez d’abord l’application GitHub de Coolify à votre compte si ce n’est pas fait).
2. Choisissez le dépôt `deux-coeurs-un-projet`, branche `main`.
3. **Build Pack : Dockerfile.** Laissez l’emplacement du Dockerfile sur `/Dockerfile`.
4. **Ports Exposes : `80`.**
5. **Environment Variables** : ajoutez `SCRIPT_URL` = l’URL du script Google (celle qui se termine par `/exec`).
   Sans elle, le formulaire fonctionne en mode démonstration et n’enregistre rien, et la page admin ne peut rien afficher.
6. **Domains** : indiquez votre domaine, par exemple `https://deuxcoeurs.example.com`. Coolify crée le certificat HTTPS.
7. Cliquez sur **Deploy**.

Adresse de contrôle de santé : `/healthz`.

Pour changer `SCRIPT_URL` plus tard : modifiez la variable dans Coolify puis cliquez sur **Restart** (pas besoin de reconstruire).
Pour changer un texte ou une photo : modifiez `site/`, poussez sur GitHub, puis redéployez
(ou activez le déploiement automatique à chaque push dans Coolify).

## 3. Ouvrir la page admin

Allez sur `https://votre-domaine/admin.html` et entrez le mot de passe défini à l’étape 1.5.

Vous y trouvez :

- le total des inscrits ;
- la répartition par statut (célibataires, fiancé(e)s, jeunes) ;
- le nombre d’inscriptions reçues chaque jour ;
- la liste complète des inscrits, avec recherche, filtre par statut et export CSV (ouvrable dans Excel) ;
- les questions posées pour les couples, avec celles déjà cochées « traitée » dans la feuille Google.

Le bouton **Actualiser** recharge les dernières inscriptions. Le mot de passe reste en mémoire
jusqu’à la fermeture de l’onglet ; utilisez **Se déconnecter** sur un ordinateur partagé.

Sécurité : le mot de passe n’est jamais écrit dans le code ni sur GitHub, il est gardé dans les
propriétés du script Google. Après 8 essais ratés, la page admin est bloquée 15 minutes.
Pour changer le mot de passe, refaites **Deux cœurs → Définir le mot de passe admin** dans la feuille.

Pour marquer une question comme traitée, cochez la case dans l’onglet « Questions aux couples » de la feuille Google.

## Tester sur son ordinateur

```sh
docker build -t deux-coeurs-un-projet .
docker run --rm -p 8080:80 -e SCRIPT_URL="https://script.google.com/macros/s/XXXX/exec" deux-coeurs-un-projet
```

Puis ouvrez http://localhost:8080 (et http://localhost:8080/admin.html pour l’admin).

## Modifier la date ou l’heure

La date (vendredi 11 décembre) et l’heure (18h – 20h) sont écrites dans `site/index.html`.
Le compte à rebours utilise la ligne `const EVENT_START = new Date('2026-12-11T18:00:00+01:00');`
en bas du fichier : changez-la aussi si l’heure de début change.

# Guide Firebase Firestore & Vercel — JEUX SCORE GT (25 Ans)

Sans configuration Firebase, le jeu bascule automatiquement en **mode local hors-ligne (`localStorage`)** sans aucune erreur. Pour activer le **Top 5 du Jour temps réel**, le **Top 20 Général** et le **Fantôme Holographique #1 partagé** entre TV, PC et mobiles :

## 1. Créer le projet Firebase
1. Ouvrez [console.firebase.google.com](https://console.firebase.google.com) → **Ajouter un projet** (ex. `jeux-score-gt-25ans`).
2. Dans le menu gauche → **Création > Firestore Database** → **Créer une base de données** (région `eur3` / `europe-west1`).
3. Dans **Firestore > Règles**, copiez-collez le contenu du fichier `firestore.rules` présent à la racine du dépôt et cliquez sur **Publier**.
4. Dans **Paramètres du projet (⚙) > Vos applications > Web (`</>`)**, enregistrez l’application et copiez les 6 valeurs `firebaseConfig`.

## 2. Configurer en local (`.env.local`)
Copiez `.env.example` vers `.env.local` et renseignez :
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

## 3. Configurer en production sur Vercel
1. Ouvrez votre projet Vercel (`jeux-score-gt`) → **Settings > Environment Variables**.
2. Ajoutez les 6 variables `VITE_FIREBASE_*` ci-dessus pour **Production** et **Preview**.
3. Redéployez : la pastille en haut à droite du menu passera automatiquement de **💾 Mode Local** à **🟢 Firebase Live**.

## 4. Portage Stores (iOS App Store / Android Play Store / Steam)
L’architecture Vite + TypeScript + Phaser 3 (`dist/`) est prête pour :
- **iOS & Android** : `npm i @capacitor/core @capacitor/cli && npx cap init` pointant sur `webDir: "dist"`.
- **Desktop (Windows / macOS / Steam)** : wrapper **Tauri** ou **Electron** pointant sur `dist/`.

# 📦 Guide de Compilation — JEUX SCORE GT (25 Ans)

Ce projet est **100 % prêt** à être déployé à l'échelle du groupe GT Logistics sous 3 formats :

## 1. Web & PWA (Déjà actif — Zéro installation)
- URL publique : **https://jeux-score-gt-v2-sigma.vercel.app**
- **Installation 1-clic** sur PC (Chrome/Edge → icône Installer), Android (Chrome → *Ajouter à l'écran d'accueil*), iOS (Safari → *Partager → Sur l'écran d'accueil*).
- Fonctionne **hors-ligne** grâce au Service Worker (`public/sw.js`).

## 2. Application Native Android (APK / Google Play Interne)
Prérequis : Node.js 20+ et Android Studio.
```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
Dans Android Studio : **Build → Build Bundle(s) / APK(s) → Build APK(s)** (identifiant configuré : `com.gtlogistics.scoregt25`).

## 3. Borne Arcade / Application Windows (.exe)
Avec **Electron** ou **Tauri** :
```bash
npm run build
# Option rapide Electron :
npx electron-packager . "JEUX-SCORE-GT-25Ans" --platform=win32 --arch=x64 --overwrite
```
Pour un démarrage plein écran sur TV / Borne Windows, lancer Chrome/Edge en mode Kiosque :
```powershell
msedge --kiosk https://jeux-score-gt-v2-sigma.vercel.app --edge-kiosk-type=fullscreen
```

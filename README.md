# Grimoire — JDR texte avec un MJ IA

Jeu de rôle en texte, règles D&D 5e (SRD 5.1, CC-BY-4.0). Le MJ est Gemini (Google AI Studio, gratuit), appelé par `api/mj.js` côté serveur. Les dés sont lancés par l'app.

## Clé Gemini
Vercel → projet → Settings → Environment Variables : `GEMINI_API_KEY` (et optionnel `GEMINI_MODEL`, défaut gemini-2.5-flash), puis Redeploy.

## Multijoueur (plus tard)
Les données sont déjà structurées pour : `partie.joueurs`, `perso.joueurId`, `perso.secrets` (à n'afficher qu'au joueur propriétaire). Il faudra ajouter des comptes et une base partagée (ex. Supabase).

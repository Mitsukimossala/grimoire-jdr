/* Grimoire — JDR texte, D&D 5e (SRD), MJ = Gemini via /api/mj. Les dés sont lancés ici, jamais par l'IA.
   Structure prête pour le multijoueur : chaque partie a des "joueurs", chaque perso un "joueurId",
   et les "secrets" d'un perso ne doivent être montrés qu'à son joueur (en solo : tout est à vous). */
(() => {
  const R = window.REGLES;
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const CLE_STOCKAGE = "grimoire_parties_v1";
  let parties = charger();
  let partie = null;
  let enCours = false;
  let ongletMobile = "journal";
  let cleOk = null;

  // ---------- stockage ----------
  function charger() { try { return JSON.parse(localStorage.getItem(CLE_STOCKAGE)) || {}; } catch { return {}; } }
  function sauver() { if (partie) { partie.maj = Date.now(); parties[partie.id] = partie; } localStorage.setItem(CLE_STOCKAGE, JSON.stringify(parties)); }
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>");
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.remove("cache"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add("cache"), 2600); }

  // ---------- dés ----------
  const d = (n) => 1 + Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * n);
  function lancerFormule(formule, critique = false) {
    const f = String(formule).replace(/\s/g, "").toLowerCase();
    if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(f)) return null;
    let total = 0; const details = [];
    for (const m of f.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
      const s = m[1] === "-" ? -1 : 1;
      if (m[2].includes("d")) {
        let [n, f2] = m[2].split("d").map((x) => parseInt(x || "1", 10));
        n = Math.min(n, 100); if (critique) n *= 2;
        const r = Array.from({ length: n }, () => d(f2));
        total += s * r.reduce((a, b) => a + b, 0); details.push((s < 0 ? "-" : "") + `[${r.join(",")}]`);
      } else { total += s * parseInt(m[2], 10); details.push((s < 0 ? "-" : "+") + m[2]); }
    }
    return { total, details: details.join(" ") };
  }
  function d20(mode, chanceux) {
    const un = () => { let v = d(20); if (chanceux && v === 1) v = d(20); return v; };
    const a = un(), b = un();
    if (mode === "avantage") return { garde: Math.max(a, b), des: [a, b] };
    if (mode === "desavantage") return { garde: Math.min(a, b), des: [a, b] };
    return { garde: a, des: [a] };
  }

  // ---------- personnages ----------
  function caracsFinales(p) {
    const c = { ...p.base }; const race = R.RACES[p.race] || { bonus: {} };
    for (const k in race.bonus) c[k] += race.bonus[k];
    (p.bonusLibres || []).forEach((k) => { if (k) c[k] += 1; });
    return c;
  }
  function derive(p) {
    const c = caracsFinales(p); const m = {}; R.CARACS.forEach((k) => (m[k] = R.mod(c[k])));
    const cl = R.CLASSES[p.classe]; const mt = R.maitrise(p.niveau);
    const comps = new Set([...(p.competences || []), ...(R.HISTORIQUES[p.historique] || []), ...((R.RACES[p.race] || {}).competences || [])]);
    const arme = p.arme || cl.arme;
    return { c, m, mt, ca: cl.ca(m), comps, sauvegardes: cl.sauvegardes, arme,
      attaqueArme: m[arme.carac] + mt, degatsArme: `${arme.des}${R.signe(m[arme.carac])}`,
      ddSort: cl.lanceur ? 8 + mt + m[cl.lanceur] : null, attaqueSort: cl.lanceur ? mt + m[cl.lanceur] : null };
  }
  function bonusCompetence(p, nom) {
    const x = derive(p); const car = R.COMPETENCES[nom]; let b = x.m[car];
    if (x.comps.has(nom)) b += x.mt * ((p.expertises || []).includes(nom) ? 2 : 1);
    return b;
  }
  function emplacementsPour(classe, niv) {
    const cl = R.CLASSES[classe]; if (!cl) return [];
    const plein = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2]];
    const demi = [[], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2]];
    if (cl.pacte) { const n = niv < 2 ? 1 : niv < 11 ? 2 : 3; return [n]; }
    if (cl.lanceur) return plein[Math.min(niv, 10) - 1];
    if (classe === "Paladin" || classe === "Rôdeur") return demi[Math.min(niv, 10) - 1];
    return [];
  }
  function trouverPerso(nom) {
    if (!partie) return null; const n = String(nom || "").toLowerCase().trim();
    return partie.persos.find((p) => p.nom.toLowerCase() === n) || partie.persos.find((p) => n && (p.nom.toLowerCase().includes(n) || n.includes(p.nom.toLowerCase().split(" ")[0])));
  }

  // ---------- écrans ----------
  function accueil() {
    partie = null; $("#titrePartie").textContent = "";
    const liste = Object.values(parties).sort((a, b) => b.maj - a.maj);
    app.innerHTML = `
      <section class="hero">
        <h1>Grimoire</h1>
        <p>Un jeu de rôle en texte. Une IA fait le Maître du Jeu, vous jouez vos héros, et les dés sont lancés pour de vrai par l'app. Règles de Donjons &amp; Dragons 5e.</p>
        <div class="ligne" style="justify-content:center;margin-top:1em">
          <button id="btnNouvelle">⚔️ Nouvelle partie</button>
          <button class="secondaire" id="btnImport">📂 Importer une sauvegarde</button>
          <input type="file" id="fichierImport" accept=".json" class="cache">
        </div>
        <div id="alerteCle"></div>
      </section>
      <h2>Vos parties</h2>
      <div class="grille-accueil">${liste.length ? liste.map((p) => `
        <div class="carte">
          <h3 style="margin-top:0">${esc(p.titre)}</h3>
          <div class="mini">${p.persos.map((x) => esc(x.nom) + " (" + esc(x.race) + " " + esc(x.classe) + " niv. " + x.niveau + ")").join(", ") || "Aucun personnage"}</div>
          <div class="mini">Dernière partie : ${new Date(p.maj).toLocaleString("fr-FR")}</div>
          <div class="ligne" style="margin-top:.7em">
            <button data-ouvrir="${p.id}">Continuer</button>
            <button class="secondaire petit" data-exporter="${p.id}">Exporter</button>
            <button class="danger petit" data-suppr="${p.id}">Supprimer</button>
          </div>
        </div>`).join("") : `<p class="mini">Aucune partie pour l'instant.</p>`}
      </div>`;
    $("#btnNouvelle").onclick = nouvellePartie;
    $("#btnImport").onclick = () => $("#fichierImport").click();
    $("#fichierImport").onchange = importer;
    app.querySelectorAll("[data-ouvrir]").forEach((b) => (b.onclick = () => ouvrir(b.dataset.ouvrir)));
    app.querySelectorAll("[data-exporter]").forEach((b) => (b.onclick = () => exporter(parties[b.dataset.exporter])));
    app.querySelectorAll("[data-suppr]").forEach((b) => (b.onclick = () => { if (confirm("Supprimer cette partie pour de bon ?")) { delete parties[b.dataset.suppr]; sauver(); accueil(); } }));
    verifierCle().then(afficherAlerteCle);
  }
  async function verifierCle() {
    if (cleOk !== null) return cleOk;
    try { const r = await fetch("/api/mj"); cleOk = r.ok ? (await r.json()).cle : false; } catch { cleOk = false; }
    return cleOk;
  }
  function blocCle() {
    return `<div class="alerte"><b>🔑 Le MJ n'est pas encore branché.</b> Il faut une clé Gemini (gratuite) :
      <ol><li>Allez sur <b>aistudio.google.com/apikey</b> avec votre compte Google.</li>
      <li>Cliquez sur <b>« Create API key »</b>, puis copiez la clé.</li>
      <li>Ajoutez-la sur Vercel : projet → <b>Settings → Environment Variables</b>, nom <code>GEMINI_API_KEY</code>, valeur = la clé, puis <b>Redeploy</b>.</li></ol>
      <span class="mini">La clé reste sur le serveur, jamais dans le navigateur. Vous pouvez déjà créer vos persos en attendant.</span></div>`;
  }
  function afficherAlerteCle(ok) { const el = $("#alerteCle"); if (el) el.innerHTML = ok ? "" : blocCle(); }

  function nouvellePartie() {
    modal(`<h2>Nouvelle partie</h2>
      <label>Nom de la partie</label><input id="npTitre" value="Les Terres Oubliées">
      <label>Ambiance / univers</label>
      <select id="npUnivers">
        <option>Fantasy classique : taverne, forêt maudite, ruines anciennes</option>
        <option>Fantasy sombre : malédictions, horreur gothique, choix moraux</option>
        <option>Aventure épique et pleine d'humour</option>
        <option>Cité de voleurs : intrigues, complots, cambriolages</option>
        <option>Exploration : îles inconnues, pirates, monstres marins</option>
        <option value="libre">Autre (je l'écris)…</option>
      </select>
      <textarea id="npLibre" class="cache" placeholder="Décrivez l'univers ou le début que vous voulez"></textarea>
      <label>Difficulté</label>
      <select id="npDiff"><option>Normale</option><option>Facile (on découvre)</option><option>Dure (les erreurs coûtent cher)</option></select>
      <div class="ligne" style="margin-top:1em;justify-content:flex-end"><button class="secondaire" id="npAnnuler">Annuler</button><button id="npOk">Créer mon premier perso →</button></div>`);
    $("#npUnivers").onchange = (e) => $("#npLibre").classList.toggle("cache", e.target.value !== "libre");
    $("#npAnnuler").onclick = fermerModal;
    $("#npOk").onclick = () => {
      const u = $("#npUnivers").value === "libre" ? $("#npLibre").value.trim() || "Fantasy classique" : $("#npUnivers").value;
      partie = { id: uid(), titre: $("#npTitre").value.trim() || "Nouvelle partie", univers: u, difficulte: $("#npDiff").value,
        joueurs: [{ id: "moi", nom: "Moi" }], persos: [], journal: [], memo: "", carte: null, legende: {}, ennemis: [], jetsEnAttente: [], cree: Date.now(), maj: Date.now() };
      sauver(); fermerModal(); creationPerso(true);
    };
  }

  // ---------- création de personnage ----------
  function creationPerso(premier) {
    $("#titrePartie").textContent = partie.titre;
    const etat = { methode: "standard", base: { FOR: 15, DEX: 14, CON: 13, INT: 12, SAG: 10, CHA: 8 }, tirages: null };
    app.innerHTML = `<div class="creation carte">
      <h2>${premier ? "Votre héros" : "Nouveau personnage"}</h2>
      <div class="alerte ligne" style="justify-content:space-between"><span>🎸 <b>Grukk Voixdefer</b>, demi-orc barde, niveau 1</span><button id="cpGrukk">Jouer Grukk</button></div>
      <div class="deux">
        <div><label>Nom</label><input id="cpNom" placeholder="ex. Grok le Doux"></div>
        <div><label>Race</label><select id="cpRace">${Object.keys(R.RACES).map((r) => `<option ${r === "Demi-orque" ? "selected" : ""}>${r}</option>`).join("")}</select></div>
        <div><label>Classe</label><select id="cpClasse">${Object.keys(R.CLASSES).map((c) => `<option ${c === "Barbare" ? "selected" : ""}>${c}</option>`).join("")}</select></div>
        <div><label>Historique</label><select id="cpHist">${Object.keys(R.HISTORIQUES).map((h) => `<option>${h}</option>`).join("")}</select></div>
      </div>
      <div id="cpLibres"></div>
      <h3>Caractéristiques</h3>
      <div class="ligne">
        <select id="cpMethode" style="width:auto">
          <option value="standard">Tableau standard (15, 14, 13, 12, 10, 8)</option>
          <option value="4d6">Lancer 4d6, garder les 3 meilleurs</option>
          <option value="achat">Achat de points (27 points)</option>
        </select>
        <button class="secondaire petit cache" id="cpLancer">🎲 Lancer les caracs</button>
        <button class="secondaire petit" id="cpAuto">Répartir pour ma classe</button>
      </div>
      <div class="trois" id="cpStats" style="margin-top:.5em"></div>
      <div class="mini" id="cpInfoStats"></div>
      <h3>Compétences de classe <span class="mini" id="cpNbComp"></span></h3>
      <div class="choix-comp" id="cpComps"></div>
      <div id="cpExpertise"></div>
      <h3>Apparence, histoire et secrets</h3>
      <label>Apparence et caractère</label><textarea id="cpApp" placeholder="À quoi il ressemble, comment il parle, ce qu'il aime"></textarea>
      <label>Histoire</label><textarea id="cpHistoire" placeholder="D'où il vient, ce qui lui est arrivé. Le MJ s'en servira, y compris pour des histoires en attente."></textarea>
      <label>🔒 Secrets (le MJ les connaît, mais ne les révèle jamais à votre place)</label><textarea id="cpSecrets" placeholder="ex. Il a été élevé par une famille humaine et cache que sa vraie mère est la cheffe d'un clan orc…"></textarea>
      <label>Sorts connus / préparés (si lanceur de sorts)</label><input id="cpSorts" placeholder="ex. Trait de feu, Main de mage, Bouclier, Projectile magique">
      <h3>Aperçu</h3><div class="apercu" id="cpApercu"></div>
      <div class="ligne" style="margin-top:1em;justify-content:flex-end">
        <button class="secondaire" id="cpAnnuler">${premier ? "Plus tard" : "Annuler"}</button>
        <button id="cpOk">✅ ${premier ? "Commencer l'aventure" : "Ajouter à la partie"}</button>
      </div></div>`;

    const lire = () => {
      const race = $("#cpRace").value, classe = $("#cpClasse").value;
      const libres = [...app.querySelectorAll("[data-libre]")].map((s) => s.value);
      const comps = [...app.querySelectorAll("#cpComps input:checked")].map((i) => i.value);
      const compsLibres = [...app.querySelectorAll("[data-complibre]")].map((s) => s.value).filter(Boolean);
      const exp = [...app.querySelectorAll("#cpExpertise input:checked")].map((i) => i.value);
      return { race, classe, historique: $("#cpHist").value, bonusLibres: libres, competences: [...comps, ...compsLibres], expertises: exp };
    };
    const dessinerStats = () => {
      const box = $("#cpStats"); const valeurs = etat.methode === "standard" ? R.TABLEAU_STANDARD : etat.methode === "4d6" ? (etat.tirages || []) : null;
      box.innerHTML = R.CARACS.map((k) => {
        let champ;
        if (etat.methode === "achat") champ = `<input type="number" min="8" max="15" value="${etat.base[k]}" data-stat="${k}">`;
        else champ = `<select data-stat="${k}">${(valeurs || []).map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select>`;
        return `<div><label>${R.NOMS_CARACS[k]} <span data-final="${k}"></span></label>${champ}</div>`;
      }).join("");
      if (etat.methode !== "achat") {
        const vals = valeurs || [];
        R.CARACS.forEach((k, i) => { const s = box.querySelector(`[data-stat="${k}"]`); const idx = etat.idx?.[k] ?? i; if (s && vals.length) s.value = String(idx); });
      }
      box.querySelectorAll("[data-stat]").forEach((el) => (el.onchange = () => { lireStats(); majApercu(); }));
      lireStats();
    };
    const lireStats = () => {
      const info = $("#cpInfoStats"); info.textContent = "";
      if (etat.methode === "achat") {
        let cout = 0; R.CARACS.forEach((k) => { let v = parseInt(app.querySelector(`[data-stat="${k}"]`).value, 10) || 8; v = Math.max(8, Math.min(15, v)); etat.base[k] = v; cout += R.COUT_ACHAT[v]; });
        info.textContent = `Points dépensés : ${cout} / 27${cout > 27 ? " — trop !" : ""}`; etat.coutOk = cout <= 27;
      } else {
        const vals = etat.methode === "standard" ? R.TABLEAU_STANDARD : etat.tirages || [];
        etat.idx = {}; const vus = new Set(); let doublon = false;
        R.CARACS.forEach((k) => { const i = parseInt(app.querySelector(`[data-stat="${k}"]`)?.value, 10); etat.idx[k] = i; etat.base[k] = vals[i] ?? 10; if (vus.has(i)) doublon = true; vus.add(i); });
        etat.coutOk = !doublon && vals.length === 6;
        if (doublon) info.textContent = "Chaque valeur ne peut être utilisée qu'une fois.";
        if (etat.methode === "4d6" && !etat.tirages) info.textContent = "Cliquez sur « Lancer les caracs ».";
      }
    };
    const dessinerLibres = () => {
      const race = R.RACES[$("#cpRace").value]; let h = "";
      if (race.bonusLibres) h += `<label>+1 à deux caractéristiques au choix</label><div class="ligne">${[0, 1].map((i) => `<select data-libre style="width:auto">${R.CARACS.filter((k) => k !== "CHA").map((k, j) => `<option ${j === i ? "selected" : ""}>${k}</option>`).join("")}</select>`).join("")}</div>`;
      if (race.competencesLibres) h += `<label>2 compétences au choix (demi-elfe)</label><div class="ligne">${[0, 1].map(() => `<select data-complibre style="width:auto"><option value="">—</option>${Object.keys(R.COMPETENCES).map((c) => `<option>${c}</option>`).join("")}</select>`).join("")}</div>`;
      $("#cpLibres").innerHTML = h;
      $("#cpLibres").querySelectorAll("select").forEach((s) => (s.onchange = majApercu));
    };
    const dessinerComps = () => {
      const cl = R.CLASSES[$("#cpClasse").value]; const dejà = new Set([...(R.HISTORIQUES[$("#cpHist").value] || []), ...((R.RACES[$("#cpRace").value] || {}).competences || [])]);
      $("#cpNbComp").textContent = `(choisissez ${cl.nbComp} ; déjà maîtrisées par l'historique/la race : ${[...dejà].join(", ") || "aucune"})`;
      $("#cpComps").innerHTML = cl.comp.map((c) => `<label><input type="checkbox" value="${c}" ${dejà.has(c) ? "disabled" : ""}> ${c} <span class="mini">(${R.COMPETENCES[c]})</span></label>`).join("");
      $("#cpComps").querySelectorAll("input").forEach((i) => (i.onchange = () => {
        const n = $("#cpComps").querySelectorAll("input:checked").length;
        if (n > cl.nbComp) { i.checked = false; toast(`${cl.nbComp} compétences maximum pour cette classe`); }
        dessinerExpertise(); majApercu();
      }));
      dessinerExpertise();
    };
    const dessinerExpertise = () => {
      const box = $("#cpExpertise");
      if ($("#cpClasse").value !== "Roublard") { box.innerHTML = ""; return; }
      const p = lire(); const toutes = new Set([...p.competences, ...(R.HISTORIQUES[p.historique] || []), ...((R.RACES[p.race] || {}).competences || [])]);
      box.innerHTML = `<label>Expertise du roublard : 2 compétences maîtrisées (bonus doublé)</label><div class="choix-comp">${[...toutes].map((c) => `<label><input type="checkbox" value="${c}"> ${c}</label>`).join("")}</div>`;
      box.querySelectorAll("input").forEach((i) => (i.onchange = () => { if (box.querySelectorAll("input:checked").length > 2) i.checked = false; majApercu(); }));
    };
    const majApercu = () => {
      const p = { ...lire(), base: { ...etat.base }, niveau: 1 };
      const x = derive(p); const cl = R.CLASSES[p.classe]; const race = R.RACES[p.race];
      R.CARACS.forEach((k) => { const el = app.querySelector(`[data-final="${k}"]`); if (el) el.textContent = `→ ${x.c[k]} (${R.signe(x.m[k])})`; });
      const pv = cl.de + x.m.CON + (race.pvParNiveau || 0);
      $("#cpApercu").innerHTML = `<b>PV</b> ${pv} · <b>CA</b> ${x.ca} (${cl.armure}) · <b>Vitesse</b> ${race.vitesse} m · <b>Maîtrise</b> +2<br>
        <b>Arme</b> ${x.arme.nom} : attaque ${R.signe(x.attaqueArme)}, dégâts ${x.degatsArme}${cl.lanceur ? `<br><b>Sorts</b> (${cl.lanceur}) : DD ${x.ddSort}, attaque ${R.signe(x.attaqueSort)}, ${cl.tours} sorts mineurs, emplacements niv. 1 : ${emplacementsPour(p.classe, 1)[0] || 0}` : ""}
        <br><b>Sauvegardes</b> ${cl.sauvegardes.join(", ")} · <b>Compétences</b> ${[...x.comps].join(", ") || "—"}
        <br><b>Traits</b> : ${race.traits.join(" ; ")}<br><b>Capacités</b> : ${cl.capacites.join(" ; ")}`;
    };
    const auto = () => {
      const cl = R.CLASSES[$("#cpClasse").value];
      const prio = { Barbare: ["FOR", "CON", "DEX", "SAG", "CHA", "INT"], Barde: ["CHA", "DEX", "CON", "SAG", "INT", "FOR"], Clerc: ["SAG", "CON", "FOR", "CHA", "DEX", "INT"], Druide: ["SAG", "CON", "DEX", "INT", "CHA", "FOR"],
        Ensorceleur: ["CHA", "CON", "DEX", "SAG", "INT", "FOR"], Guerrier: ["FOR", "CON", "DEX", "SAG", "CHA", "INT"], Magicien: ["INT", "CON", "DEX", "SAG", "CHA", "FOR"], Moine: ["DEX", "SAG", "CON", "FOR", "INT", "CHA"],
        Occultiste: ["CHA", "CON", "DEX", "SAG", "INT", "FOR"], Paladin: ["FOR", "CHA", "CON", "SAG", "DEX", "INT"], Rôdeur: ["DEX", "SAG", "CON", "FOR", "INT", "CHA"], Roublard: ["DEX", "CON", "INT", "CHA", "SAG", "FOR"] }[$("#cpClasse").value];
      if (etat.methode === "achat") { const v = [15, 15, 15, 8, 8, 8]; prio.forEach((k, i) => (etat.base[k] = v[i])); dessinerStats(); }
      else {
        const vals = etat.methode === "standard" ? R.TABLEAU_STANDARD : etat.tirages; if (!vals) return toast("Lancez d'abord les dés");
        const ordre = vals.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]); etat.idx = {}; prio.forEach((k, i) => (etat.idx[k] = ordre[i][1])); dessinerStats();
      }
      majApercu(); void cl;
    };
    $("#cpMethode").onchange = (e) => { etat.methode = e.target.value; etat.idx = null; if (etat.methode === "achat") etat.base = { FOR: 8, DEX: 8, CON: 8, INT: 8, SAG: 8, CHA: 8 }; $("#cpLancer").classList.toggle("cache", etat.methode !== "4d6"); dessinerStats(); majApercu(); };
    $("#cpLancer").onclick = () => {
      etat.tirages = Array.from({ length: 6 }, () => { const r = [d(6), d(6), d(6), d(6)].sort((a, b) => b - a); return r[0] + r[1] + r[2]; });
      toast("🎲 Tirages : " + etat.tirages.join(", ")); etat.idx = null; dessinerStats(); majApercu();
    };
    $("#cpAuto").onclick = auto;
    $("#cpRace").onchange = () => { dessinerLibres(); dessinerComps(); majApercu(); };
    $("#cpClasse").onchange = () => { dessinerComps(); auto(); };
    $("#cpHist").onchange = () => { dessinerComps(); majApercu(); };
    $("#cpAnnuler").onclick = () => (partie.persos.length ? jeu() : accueil());
    $("#cpOk").onclick = () => {
      const nom = $("#cpNom").value.trim(); if (!nom) return toast("Donnez un nom à votre personnage");
      lireStats(); if (!etat.coutOk) return toast("Vérifiez vos caractéristiques");
      const base = lire(); const cl = R.CLASSES[base.classe];
      const dispo = app.querySelectorAll("#cpComps input:not(:disabled)").length;
      if (app.querySelectorAll("#cpComps input:checked").length < Math.min(cl.nbComp, dispo)) return toast(`Choisissez ${cl.nbComp} compétences de classe`);
      const p = { id: uid(), joueurId: "moi", nom, ...base, base: { ...etat.base }, niveau: 1, xp: 0,
        apparence: $("#cpApp").value.trim(), histoire: $("#cpHistoire").value.trim(), secrets: $("#cpSecrets").value.trim(), sorts: $("#cpSorts").value.trim(), notes: "", conditions: "" };
      ajouterPerso(p, premier);
    };
    $("#cpGrukk").onclick = () => ajouterPerso(grukk(), premier);
    dessinerLibres(); dessinerComps(); dessinerStats(); auto(); majApercu();
  }
  function grukk() {
    return { id: uid(), joueurId: "moi", nom: "Grukk Voixdefer", race: "Demi-orque", classe: "Barde", historique: "Artiste",
      bonusLibres: [], competences: ["Persuasion", "Tromperie", "Perspicacité"], expertises: [],
      base: { FOR: 12, DEX: 12, CON: 11, INT: 10, SAG: 10, CHA: 16 }, niveau: 1, xp: 0,
      arme: { nom: "Dague", des: "1d4", carac: "DEX" },
      apparence: "Un grand demi-orc aux bras épais qui chante d'une voix grave et puissante. Un gros bras qui chante, ça ouvre plus de portes qu'un crochet.",
      histoire: "", secrets: "",
      sorts: "Sorts mineurs : Moquerie cruelle, Prestidigitation. Sorts de niveau 1 : Charme-personne, Soins (+2 à choisir)",
      notes: "Luth cabossé, dague, armure de cuir, sac d'artiste, 15 pièces d'or", conditions: "" };
  }
  function ajouterPerso(p, premier) {
    const cl = R.CLASSES[p.classe]; const x = derive(p);
    p.pvMax = cl.de + x.m.CON + (R.RACES[p.race].pvParNiveau || 0); p.pv = p.pvMax; p.desVie = p.niveau;
    p.emplacements = emplacementsPour(p.classe, p.niveau).map((n) => ({ max: n, utilises: 0 }));
    partie.persos.push(p);
    if (!premier && partie.journal.length) partie.journal.push({ role: "systeme", texte: `${p.nom} (${p.race} ${p.classe}) rejoint la partie.` });
    sauver(); jeu();
    if (premier || !partie.journal.length) demarrer();
    else envoyer(`[NOUVEAU PERSONNAGE] ${p.nom}, ${p.race} ${p.classe}, rejoint l'aventure. Intègre-le naturellement à la scène actuelle.`, true);
  }

  // ---------- écran de jeu ----------
  function jeu() {
    $("#titrePartie").textContent = partie.titre;
    app.innerHTML = `
      <div class="onglets">${["persos", "journal", "monde"].map((o) => `<button class="${o === ongletMobile ? "" : "secondaire"}" data-onglet="${o}">${{ persos: "🧙 Persos", journal: "📜 Récit", monde: "🗺️ Carte" }[o]}</button>`).join("")}</div>
      <div class="jeu">
        <aside class="col carte" data-col="persos" id="colPersos"></aside>
        <section class="col carte journal" data-col="journal">
          <div class="fil" id="fil"></div>
          <div id="zoneJets"></div>
          <div class="saisie">
            <textarea id="entree" placeholder="Que faites-vous ? (ex. « Je fouille le coffre » — /r 2d6+3 pour lancer des dés libres)"></textarea>
            <button id="btnEnvoyer">Agir</button>
          </div>
        </section>
        <aside class="col carte" data-col="monde" id="colMonde"></aside>
      </div>`;
    app.querySelectorAll("[data-onglet]").forEach((b) => (b.onclick = () => { ongletMobile = b.dataset.onglet; majOnglets(); }));
    majOnglets();
    $("#btnEnvoyer").onclick = () => soumettre();
    $("#entree").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); soumettre(); } };
    rendreTout();
  }
  function majOnglets() {
    app.querySelectorAll("[data-onglet]").forEach((b) => b.classList.toggle("secondaire", b.dataset.onglet !== ongletMobile));
    app.querySelectorAll("[data-col]").forEach((c) => c.classList.toggle("actif", c.dataset.col === ongletMobile));
  }
  function rendreTout() { rendrePersos(); rendreFil(); rendreJets(); rendreMonde(); }

  function rendrePersos() {
    const col = $("#colPersos"); if (!col) return;
    col.innerHTML = `<h2>Le groupe</h2>` + partie.persos.map((p) => {
      const x = derive(p); const cl = R.CLASSES[p.classe]; const prochain = R.XP_NIVEAUX[p.niveau] ?? Infinity;
      return `<div class="perso">
        <h3>${esc(p.nom)} <span class="mini">niv. ${p.niveau}</span></h3>
        <div class="sous">${esc(p.race)} ${esc(p.classe)} · ${esc(p.historique)}</div>
        <div class="pv"><i style="width:${Math.max(0, (p.pv / p.pvMax) * 100)}%"></i></div>
        <div class="ligne mini"><b style="color:var(--texte)">PV ${p.pv}/${p.pvMax}</b> · CA ${x.ca} · Init ${R.signe(x.m.DEX)} · Vit. ${R.RACES[p.race].vitesse} m
          <button class="secondaire petit" data-pv="${p.id}" data-delta="-1">−</button><button class="secondaire petit" data-pv="${p.id}" data-delta="1">+</button></div>
        ${p.pv === 0 ? `<div class="mini ko">Inconscient : jets contre la mort (${p.mort?.s || 0} ✓ / ${p.mort?.e || 0} ✗)</div>` : ""}
        <div class="stats">${R.CARACS.map((k) => `<div class="stat">${k}<b>${x.c[k]}</b>${R.signe(x.m[k])}</div>`).join("")}</div>
        <div class="mini">⚔️ ${esc(x.arme.nom)} ${R.signe(x.attaqueArme)} · ${x.degatsArme}${cl.lanceur ? ` · ✨ DD ${x.ddSort}, att. ${R.signe(x.attaqueSort)}` : ""}</div>
        ${p.emplacements?.length ? `<div class="slots mini">Emplacements : ${p.emplacements.map((e, i) => `niv.${i + 1} ` + Array.from({ length: e.max }, (_, j) => `<button class="slot ${j < e.utilises ? "utilise" : ""}" data-slot="${p.id}" data-niv="${i}" title="Cliquer pour dépenser/rendre"></button>`).join("")).join(" ")}</div>` : ""}
        <div class="mini">XP ${p.xp}${isFinite(prochain) ? " / " + prochain : ""} ${p.xp >= prochain ? `<button class="petit" data-niveau="${p.id}">⬆ Monter niveau ${p.niveau + 1}</button>` : ""}</div>
        <details><summary>Compétences et sauvegardes</summary>
          <div class="badges">${Object.keys(R.COMPETENCES).map((c) => `<span class="badge ${x.comps.has(c) ? "m" : ""}">${c} ${R.signe(bonusCompetence(p, c))}</span>`).join("")}</div>
          <div class="badges">${R.CARACS.map((k) => `<span class="badge ${x.sauvegardes.includes(k) ? "m" : ""}">Sauv. ${k} ${R.signe(x.m[k] + (x.sauvegardes.includes(k) ? x.mt : 0))}</span>`).join("")}</div>
        </details>
        <details><summary>Traits, capacités, sorts</summary><div class="mini">${R.RACES[p.race].traits.map(esc).join("<br>")}<br>${cl.capacites.map(esc).join("<br>")}${p.sorts ? "<br><b>Sorts :</b> " + esc(p.sorts) : ""}</div></details>
        <details><summary>Histoire</summary><div class="mini" style="white-space:pre-wrap">${esc(p.apparence)}${p.apparence && p.histoire ? "\n\n" : ""}${esc(p.histoire) || "—"}</div></details>
        ${p.secrets ? `<details><summary>🔒 Secrets</summary><div class="secret">${esc(p.secrets)}</div></details>` : ""}
        <details><summary>Modifier</summary>
          <label>Histoire</label><textarea data-champ="histoire" data-id="${p.id}">${esc(p.histoire)}</textarea>
          <label>🔒 Secrets</label><textarea data-champ="secrets" data-id="${p.id}">${esc(p.secrets)}</textarea>
          <label>Sorts</label><input data-champ="sorts" data-id="${p.id}" value="${esc(p.sorts)}">
          <label>Inventaire / notes</label><textarea data-champ="notes" data-id="${p.id}">${esc(p.notes)}</textarea>
          <button class="danger petit" data-retirer="${p.id}" style="margin-top:.4em">Retirer de la partie</button>
        </details>
      </div>`;
    }).join("") + `
      <div class="ligne"><button class="secondaire petit" id="btnAjoutPerso">➕ Ajouter un perso</button></div>
      <h3>Repos</h3>
      <div class="ligne"><button class="secondaire petit" id="btnReposCourt">☕ Repos court</button><button class="secondaire petit" id="btnReposLong">🌙 Repos long</button></div>
      <h3>Dés libres</h3>
      <div class="ligne">${["d4", "d6", "d8", "d10", "d12", "d20", "d100"].map((x) => `<button class="secondaire petit" data-libre-de="1${x}">${x}</button>`).join("")}</div>`;
    col.querySelectorAll("[data-pv]").forEach((b) => (b.onclick = () => { const p = partie.persos.find((q) => q.id === b.dataset.pv); p.pv = Math.max(0, Math.min(p.pvMax, p.pv + +b.dataset.delta)); sauver(); rendrePersos(); }));
    col.querySelectorAll("[data-slot]").forEach((b) => (b.onclick = () => { const p = partie.persos.find((q) => q.id === b.dataset.slot); const e = p.emplacements[+b.dataset.niv]; e.utilises = b.classList.contains("utilise") ? e.utilises - 1 : Math.min(e.max, e.utilises + 1); sauver(); rendrePersos(); }));
    col.querySelectorAll("[data-niveau]").forEach((b) => (b.onclick = () => monterNiveau(partie.persos.find((q) => q.id === b.dataset.niveau))));
    col.querySelectorAll("[data-champ]").forEach((el) => (el.onchange = () => { const p = partie.persos.find((q) => q.id === el.dataset.id); p[el.dataset.champ] = el.value; sauver(); toast("Enregistré"); }));
    col.querySelectorAll("[data-retirer]").forEach((b) => (b.onclick = () => { if (!confirm("Retirer ce personnage ?")) return; partie.persos = partie.persos.filter((q) => q.id !== b.dataset.retirer); sauver(); rendrePersos(); }));
    col.querySelectorAll("[data-libre-de]").forEach((b) => (b.onclick = () => deLibre(b.dataset.libreDe)));
    $("#btnAjoutPerso").onclick = () => creationPerso(false);
    $("#btnReposCourt").onclick = reposCourt;
    $("#btnReposLong").onclick = reposLong;
  }

  function rendreFil() {
    const fil = $("#fil"); if (!fil) return;
    fil.innerHTML = partie.journal.map((m) => {
      if (m.role === "mj") return `<div class="msg mj"><span class="qui">Maître du Jeu</span>${md(m.texte)}</div>`;
      if (m.role === "joueur") return `<div class="msg joueur"><span>${md(m.texte)}</span></div>`;
      if (m.role === "des") return `<div class="msg des">${esc(m.texte)}</div>`;
      if (m.cache) return "";
      return `<div class="msg systeme">${esc(m.texte)}</div>`;
    }).join("") + (enCours ? `<div class="msg attente">Le MJ réfléchit…</div>` : "");
    fil.scrollTop = fil.scrollHeight;
  }

  function libelleJet(j) {
    const t = { competence: j.cle, caracteristique: "Test de " + j.cle, sauvegarde: "Sauvegarde de " + j.cle, attaque: "Attaque", degats: "Dégâts " + j.cle + (j.critique ? " (critique)" : ""), initiative: "Initiative", mort: "Jet contre la mort", ennemi: j.cle }[j.type] || j.cle;
    return `${t}${j.dd ? ` · DD ${j.dd}` : ""}${j.avantage && j.avantage !== "normal" ? ` · ${j.avantage === "avantage" ? "avantage" : "désavantage"}` : ""}`;
  }
  function rendreJets() {
    const z = $("#zoneJets"); if (!z) return;
    const js = partie.jetsEnAttente || [];
    if (!js.length) { z.innerHTML = ""; return; }
    z.innerHTML = `<div class="jets">${js.map((j, i) => `<div class="jet ${j.resultat ? "fait" : ""}">
        <div class="info"><b>${esc(j.perso || "")}</b> — ${esc(libelleJet(j))}${j.raison ? `<br><span class="mini">${esc(j.raison)}</span>` : ""}${j.resultat ? `<br><span class="res ${j.resultat.classe}">${esc(j.resultat.texte)}</span>` : ""}</div>
        ${j.resultat ? "" : `<button data-jet="${i}">🎲 Lancer</button>`}</div>`).join("")}
      ${js.some((j) => !j.resultat) && js.filter((j) => !j.resultat).length > 1 ? `<button class="secondaire petit" id="btnToutLancer">Tout lancer</button>` : ""}</div>`;
    z.querySelectorAll("[data-jet]").forEach((b) => (b.onclick = () => { resoudreJet(js[+b.dataset.jet]); apresJet(); }));
    const t = $("#btnToutLancer"); if (t) t.onclick = () => { js.forEach((j) => !j.resultat && resoudreJet(j)); apresJet(); };
  }

  function resoudreJet(j) {
    const p = trouverPerso(j.perso) || (j.type !== "ennemi" ? partie.persos[0] : null);
    const mode = j.avantage || "normal"; const chanceux = p && /Halfelin/.test(p.race);
    let bonus = 0, texte = "", classe = "", total;
    const fmt = (r, b) => `d20 ${r.des.length > 1 ? `[${r.des.join(", ")}] → ${r.garde}` : r.garde} ${R.signe(b)} = ${r.garde + b}`;
    if (j.type === "degats" || (j.type === "ennemi" && !/^1?d20/i.test(String(j.cle).replace(/\s/g, "")))) {
      const r = lancerFormule(j.cle, !!j.critique) || lancerFormule("1d6");
      total = r.total; texte = `${j.cle}${j.critique ? " ×2 dés" : ""} : ${r.details} = ${total}`;
    } else if (j.type === "ennemi") {
      const f = String(j.cle).replace(/\s/g, ""); bonus = parseInt((f.match(/d20([+-]\d+)?/i) || [])[1] || "0", 10);
      const r = d20(mode, false); total = r.garde + bonus; texte = fmt(r, bonus);
      if (j.dd) { const ok = r.garde === 20 || (r.garde !== 1 && total >= j.dd); texte += ok ? " → touche/réussit" : " → rate"; classe = ok ? "ko" : "ok"; }
      if (r.garde === 20) texte += " (20 naturel !)"; if (r.garde === 1) texte += " (1 naturel)";
      j.nat = r.garde;
    } else if (j.type === "mort") {
      const r = d20("normal", chanceux); total = r.garde; p.mort = p.mort || { s: 0, e: 0 };
      if (r.garde === 20) { p.pv = 1; p.mort = { s: 0, e: 0 }; texte = "20 naturel ! Revient à 1 PV"; classe = "crit"; }
      else if (r.garde === 1) { p.mort.e += 2; texte = "1 naturel : 2 échecs"; classe = "ko"; }
      else if (r.garde >= 10) { p.mort.s++; texte = `${r.garde} : succès`; classe = "ok"; } else { p.mort.e++; texte = `${r.garde} : échec`; classe = "ko"; }
      texte += ` (${p.mort.s} ✓ / ${p.mort.e} ✗)`; if (p.mort.s >= 3) texte += " → stabilisé"; if (p.mort.e >= 3) texte += " → MORT";
    } else {
      const x = p ? derive(p) : null;
      if (!x) bonus = 0;
      else if (j.type === "competence") bonus = R.COMPETENCES[j.cle] ? bonusCompetence(p, j.cle) : (x.m[String(j.cle).toUpperCase()] ?? 0);
      else if (j.type === "caracteristique") bonus = x.m[String(j.cle).toUpperCase()] ?? 0;
      else if (j.type === "sauvegarde") { const k = String(j.cle).toUpperCase(); bonus = (x.m[k] ?? 0) + (x.sauvegardes.includes(k) ? x.mt : 0); }
      else if (j.type === "initiative") bonus = x.m.DEX;
      else if (j.type === "attaque") bonus = /sort/i.test(j.cle) && x.attaqueSort !== null ? x.attaqueSort : x.attaqueArme;
      const r = d20(mode, chanceux); total = r.garde + bonus; texte = fmt(r, bonus); j.nat = r.garde;
      if (j.type === "attaque") {
        if (r.garde === 20) { texte += " → COUP CRITIQUE !"; classe = "crit"; }
        else if (r.garde === 1) { texte += " → échec automatique"; classe = "ko"; }
        else if (j.dd) { const ok = total >= j.dd; texte += ok ? " → touche" : " → rate"; classe = ok ? "ok" : "ko"; }
      } else if (j.dd) { const ok = total >= j.dd; texte += ok ? " → réussite" : " → échec"; classe = ok ? "ok" : "ko"; }
    }
    j.total = total; j.resultat = { texte, classe };
    partie.journal.push({ role: "des", jet: true, texte: `🎲 ${j.perso || ""} — ${libelleJet(j)} : ${texte}` });
  }
  function apresJet() {
    sauver(); rendreFil(); rendreJets(); rendrePersos();
    const js = partie.jetsEnAttente;
    if (js.length && js.every((j) => j.resultat)) {
      const lignes = js.map((j) => `- ${j.perso || "?"} | ${j.type} ${j.cle}${j.dd ? " (DD/CA " + j.dd + ")" : ""} : ${j.resultat.texte}`);
      partie.jetsEnAttente = []; sauver(); rendreJets();
      envoyer("[RÉSULTATS DES JETS]\n" + lignes.join("\n"), true);
    }
  }

  function rendreMonde() {
    const col = $("#colMonde"); if (!col) return;
    let h = `<h2>Le monde</h2>`;
    if (partie.carte && partie.carte.length) {
      const larg = Math.max(...partie.carte.map((l) => [...l].length));
      h += `<div class="plan" style="grid-template-columns:repeat(${larg},24px)">` + partie.carte.flatMap((l) => [...l.padEnd(larg, " ")].map((ch) => {
        const cls = { "#": "c-mur", ".": "c-sol", "~": "c-eau", "^": "c-arbre", "=": "c-porte", "o": "c-obs", "*": "c-tresor", " ": "c-vide" }[ch] || (/[A-Z]/.test(ch) ? "c-pj" : /[a-z]/.test(ch) ? "c-en" : "c-sol");
        const titre = partie.legende?.[ch] || "";
        return `<div class="case ${cls}" title="${esc(titre)}">${/[A-Za-z*]/.test(ch) ? esc(ch) : ""}</div>`;
      })).join("") + `</div>`;
      const leg = Object.entries(partie.legende || {});
      if (leg.length) h += `<div class="legende">${leg.map(([k, v]) => `<b>${esc(k)}</b> ${esc(v)}`).join(" · ")}</div><div class="mini">1 case = 1,5 m</div>`;
    } else h += `<p class="mini">La carte apparaîtra pendant les combats et l'exploration.</p>`;
    if (partie.ennemis?.length) h += `<h3>Adversaires</h3>` + partie.ennemis.map((e) => `<div class="ennemi"><span>${esc(e.nom)}</span><span class="mini">${e.pv ?? "?"}/${e.pvMax ?? "?"} PV · CA ${e.ca ?? "?"}</span></div>`).join("");
    h += `<h3>Journal du MJ</h3><div class="mini" style="white-space:pre-wrap">${esc(partie.memo || "Rien encore.")}</div>
      <h3>Partie</h3><div class="mini">${esc(partie.univers)} · ${esc(partie.difficulte)}</div>
      <div class="ligne" style="margin-top:.6em"><button class="secondaire petit" id="btnExport">💾 Exporter</button><button class="secondaire petit" id="btnAnnuler">↩️ Annuler le dernier tour</button></div>`;
    col.innerHTML = h;
    $("#btnExport").onclick = () => exporter(partie);
    $("#btnAnnuler").onclick = annulerTour;
  }

  // ---------- actions ----------
  function soumettre() {
    if (enCours) return; const el = $("#entree"); const t = el.value.trim(); if (!t) return;
    if (/^\/r(oll)?\s+/i.test(t)) { el.value = ""; return deLibre(t.replace(/^\/r(oll)?\s+/i, "")); }
    if (partie.jetsEnAttente?.some((j) => !j.resultat)) return toast("Lancez d'abord les dés demandés par le MJ");
    el.value = ""; envoyer(t);
  }
  function deLibre(f) {
    const r = lancerFormule(f); if (!r) return toast("Formule inconnue (ex. 2d6+3)");
    partie.journal.push({ role: "des", texte: `🎲 Jet libre ${f} : ${r.details} = ${r.total}` }); sauver(); rendreFil();
  }
  function etatTexte() {
    const fiches = partie.persos.map((p) => {
      const x = derive(p); const cl = R.CLASSES[p.classe];
      return `### ${p.nom} (joueur : ${p.joueurId}) — ${p.race} ${p.classe} niveau ${p.niveau}, historique ${p.historique}
PV ${p.pv}/${p.pvMax} · CA ${x.ca} · vitesse ${R.RACES[p.race].vitesse} m · maîtrise +${x.mt} · XP ${p.xp}${p.pv === 0 ? " · INCONSCIENT (jets contre la mort " + (p.mort?.s || 0) + " succès / " + (p.mort?.e || 0) + " échecs)" : ""}
Caracs : ${R.CARACS.map((k) => `${k} ${x.c[k]} (${R.signe(x.m[k])})`).join(", ")}
Sauvegardes maîtrisées : ${x.sauvegardes.join(", ")} · Compétences maîtrisées : ${[...x.comps].join(", ")}${p.expertises?.length ? " · Expertise : " + p.expertises.join(", ") : ""}
Arme : ${x.arme.nom} (attaque ${R.signe(x.attaqueArme)}, dégâts ${x.degatsArme}) · Armure : ${cl.armure}
${cl.lanceur ? `Lanceur (${cl.lanceur}) : DD ${x.ddSort}, attaque de sort ${R.signe(x.attaqueSort)}, ${cl.tours} sorts mineurs. Emplacements : ${(p.emplacements || []).map((e, i) => `niv.${i + 1} ${e.max - e.utilises}/${e.max}`).join(", ")}. Sorts : ${p.sorts || "à choisir avec le joueur (sorts SRD de sa classe)"}\n` : ""}Traits : ${R.RACES[p.race].traits.join(" ; ")}
Capacités : ${cl.capacites.join(" ; ")}
Apparence : ${p.apparence || "—"}
Histoire : ${p.histoire || "—"}
SECRETS (ne jamais révéler à la place du joueur) : ${p.secrets || "aucun"}
Inventaire / notes : ${p.notes || "équipement de départ standard"}${p.conditions ? "\nConditions : " + p.conditions : ""}`;
    }).join("\n\n");
    return `Univers : ${partie.univers}\nDifficulté : ${partie.difficulte}\n\n${fiches}\n\nMÉMO DE CAMPAGNE : ${partie.memo || "(début)"}\nADVERSAIRES : ${JSON.stringify(partie.ennemis || [])}\nCARTE ACTUELLE : ${partie.carte ? partie.carte.join(" / ") : "aucune"}`;
  }
  function messagesPourIA() {
    const out = [];
    for (const m of partie.journal) {
      if (m.jet) continue;
      const role = m.role === "mj" ? "mj" : "joueur";
      const texte = m.role === "mj" ? m.texte : m.role === "des" ? m.texte : m.role === "systeme" && !m.cache ? `[${m.texte}]` : m.texte;
      if (out.length && out[out.length - 1].role === role) out[out.length - 1].texte += "\n" + texte; else out.push({ role, texte });
    }
    while (out.length && out[0].role === "mj") out.shift();
    return out;
  }
  function demarrer() {
    const noms = partie.persos.map((p) => `${p.nom} (${p.race} ${p.classe})`).join(", ");
    envoyer(`[DÉBUT DE PARTIE] Lance l'aventure pour ${noms}. Présente une scène d'ouverture forte, en lien avec l'histoire du ou des personnages, et laisse-moi agir.`, true);
  }
  async function envoyer(texte, cache = false) {
    if (enCours) return;
    partie.journal.push(cache ? { role: "systeme", texte, cache: true } : { role: "joueur", texte });
    sauver(); enCours = true; rendreFil(); const btn = $("#btnEnvoyer"); if (btn) btn.disabled = true;
    try {
      const r = await fetch("/api/mj", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: messagesPourIA(), etat: etatTexte() }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = { cle_manquante: "🔑 Le MJ n'a pas encore de clé Gemini. Ajoutez GEMINI_API_KEY sur Vercel (voir l'accueil).", cle_invalide: "🔑 La clé Gemini est refusée. Vérifiez-la sur Vercel.", limite: "⏳ Limite gratuite de Gemini atteinte pour le moment. Réessayez dans une minute (ou demain si c'est la limite du jour)." }[data.erreur] || "Le MJ n'a pas répondu (" + (data.erreur || r.status) + "). Réessayez.";
        partie.journal.push({ role: "systeme", texte: msg }); partie.dernierEchec = true;
      } else appliquerReponse(data);
    } catch (e) { partie.journal.push({ role: "systeme", texte: "Connexion impossible. Réessayez." }); }
    enCours = false; sauver(); if ($("#btnEnvoyer")) $("#btnEnvoyer").disabled = false; rendreTout();
  }
  function appliquerReponse(r) {
    partie.journal.push({ role: "mj", texte: r.narration || "…" });
    (r.pv || []).forEach((c) => { const p = trouverPerso(c.perso); if (!p || typeof c.delta !== "number") return; p.pv = Math.max(0, Math.min(p.pvMax, p.pv + c.delta)); if (p.pv > 0) p.mort = null; partie.journal.push({ role: "systeme", texte: `${p.nom} : ${c.delta > 0 ? "+" : ""}${c.delta} PV (${p.pv}/${p.pvMax})` }); });
    if (r.xp > 0) { partie.persos.forEach((p) => (p.xp += Math.round(r.xp))); partie.journal.push({ role: "systeme", texte: `✨ +${Math.round(r.xp)} XP chacun` }); }
    if (Array.isArray(r.ennemis)) partie.ennemis = r.ennemis;
    if (Array.isArray(r.carte) && r.carte.length) { partie.carte = r.carte.map(String).slice(0, 20).map((l) => l.slice(0, 24)); partie.legende = r.legende || {}; }
    else if (r.carte && Array.isArray(r.carte.lignes)) { partie.carte = r.carte.lignes.map(String); partie.legende = r.carte.legende || r.legende || {}; }
    if (r.memo) partie.memo = r.memo;
    partie.jetsEnAttente = (r.jets || []).filter((j) => j && j.type).map((j) => ({ ...j, dd: j.dd ? +j.dd : null }));
    // Les jets des monstres sont lancés automatiquement ; ceux des joueurs attendent le bouton.
    const auto = partie.jetsEnAttente.filter((j) => j.type === "ennemi");
    if (auto.length) { auto.forEach(resoudreJet); if (partie.jetsEnAttente.every((j) => j.resultat)) setTimeout(apresJet, 50); }
  }
  function annulerTour() {
    if (enCours) return; const i = partie.journal.map((m) => m.role).lastIndexOf("joueur");
    if (i < 0) return toast("Rien à annuler");
    if (!confirm("Revenir avant votre dernière action ? (les PV et XP ne sont pas recalculés)")) return;
    const t = partie.journal[i].texte; partie.journal = partie.journal.slice(0, i); partie.jetsEnAttente = []; sauver(); rendreTout(); $("#entree").value = t;
  }
  function reposCourt() {
    const lignes = []; partie.persos.forEach((p) => {
      const x = derive(p); const cl = R.CLASSES[p.classe];
      if (p.desVie > 0 && p.pv < p.pvMax) { const r = d(cl.de); const gain = Math.max(1, r + x.m.CON); p.pv = Math.min(p.pvMax, p.pv + gain); p.desVie--; lignes.push(`${p.nom} dépense 1 dé de vie : d${cl.de} [${r}] ${R.signe(x.m.CON)} = +${gain} PV`); }
      if (cl.pacte) p.emplacements.forEach((e) => (e.utilises = 0));
    });
    partie.journal.push({ role: "des", texte: "☕ Repos court (1 h). " + (lignes.join(" · ") || "Personne n'avait besoin de soins.") });
    sauver(); rendreTout(); envoyer("[REPOS COURT] Le groupe prend un repos court d'une heure. Raconte brièvement ce qui se passe pendant ce temps.", true);
  }
  function reposLong() {
    partie.persos.forEach((p) => { p.pv = p.pvMax; p.mort = null; p.desVie = Math.min(p.niveau, p.desVie + Math.max(1, Math.floor(p.niveau / 2))); (p.emplacements || []).forEach((e) => (e.utilises = 0)); });
    partie.journal.push({ role: "systeme", texte: "🌙 Repos long : PV et emplacements de sorts récupérés." });
    sauver(); rendreTout(); envoyer("[REPOS LONG] Le groupe prend un repos long de 8 heures. Raconte la nuit (et ce qui pourrait l'interrompre, selon la situation).", true);
  }
  function monterNiveau(p) {
    const cl = R.CLASSES[p.classe]; const x = derive(p);
    const choix = confirm(`Niveau ${p.niveau + 1} ! OK = lancer le dé de vie (d${cl.de}), Annuler = prendre la moyenne (${cl.de / 2 + 1}).`);
    const r = choix ? d(cl.de) : cl.de / 2 + 1; const gain = Math.max(1, r + x.m.CON + (R.RACES[p.race].pvParNiveau || 0));
    p.niveau++; p.pvMax += gain; p.pv += gain; p.desVie++;
    const anc = p.emplacements || []; p.emplacements = emplacementsPour(p.classe, p.niveau).map((n, i) => ({ max: n, utilises: Math.min(n, anc[i]?.utilises || 0) }));
    partie.journal.push({ role: "systeme", texte: `⬆ ${p.nom} passe niveau ${p.niveau} : ${choix ? `d${cl.de} [${r}]` : "moyenne " + r} ${R.signe(x.m.CON)} = +${gain} PV max. Bonus de maîtrise +${R.maitrise(p.niveau)}.` });
    if ([4, 8, 12, 16, 19].includes(p.niveau)) toast("Amélioration de caractéristiques : ajustez dans « Modifier » (notes) et parlez-en au MJ");
    sauver(); rendreTout();
    envoyer(`[MONTÉE DE NIVEAU] ${p.nom} passe au niveau ${p.niveau}. Indique-moi en 2-3 lignes, selon le SRD, les nouvelles capacités de ${p.classe} niveau ${p.niveau} (et les sorts à choisir s'il y en a).`, true);
  }
  function exporter(p) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: "application/json" }));
    a.download = `grimoire-${p.titre.replace(/[^\w-]+/g, "-")}.json`; a.click();
  }
  function importer(e) {
    const f = e.target.files[0]; if (!f) return; const lecteur = new FileReader();
    lecteur.onload = () => { try { const p = JSON.parse(lecteur.result); if (!p.persos || !p.journal) throw 0; p.id = p.id || uid(); parties[p.id] = p; sauver(); toast("Partie importée"); accueil(); } catch { toast("Fichier invalide"); } };
    lecteur.readAsText(f);
  }
  function ouvrir(id) { partie = parties[id]; partie.jetsEnAttente = partie.jetsEnAttente || []; if (!partie.persos.length) return creationPerso(true); jeu(); }

  // ---------- modal / aide ----------
  function modal(html) { $("#modalBoite").innerHTML = html; $("#modal").classList.remove("cache"); }
  function fermerModal() { $("#modal").classList.add("cache"); }
  $("#modal").onclick = (e) => { if (e.target.id === "modal") fermerModal(); };
  $("#btnAccueil").onclick = accueil;
  $("#btnRegles").onclick = () => modal(`<h2>Comment jouer</h2>
    <p>Écrivez ce que fait votre personnage, comme dans un roman : « Je m'approche du garde et je lui propose une pièce d'or ». Le MJ raconte la suite.</p>
    <p>Quand une action est incertaine, le MJ demande un <b>jet de dés</b>. Cliquez sur <b>🎲 Lancer</b> : c'est l'app qui lance, avec vos vrais bonus (caracs, maîtrise, avantage…). Les jets des monstres sont lancés automatiquement.</p>
    <p><b>Règles :</b> D&amp;D 5e (SRD). d20 + bonus contre un DD ; 20 naturel en attaque = critique, 1 = raté. Avantage = 2d20 on garde le meilleur.</p>
    <p><b>Astuces :</b> <code>/r 2d6+3</code> lance des dés libres. Ajoutez des persos quand vous voulez (bouton « Ajouter un perso »). Vos parties sont sauvegardées sur cet appareil ; exportez-les pour les garder ailleurs.</p>
    <p>🔒 Les <b>secrets</b> sont connus du MJ, qui s'en sert pour l'histoire sans jamais les révéler à votre place.</p>
    <div class="ligne" style="justify-content:flex-end"><button id="fermer">Compris</button></div>`) || ($("#fermer").onclick = fermerModal);

  accueil();
})();

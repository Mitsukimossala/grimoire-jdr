// Règles D&D 5e (SRD 5.1, licence CC-BY-4.0) — données utilisées par l'app.
window.REGLES = (() => {
  const CARACS = ["FOR", "DEX", "CON", "INT", "SAG", "CHA"];
  const NOMS_CARACS = { FOR: "Force", DEX: "Dextérité", CON: "Constitution", INT: "Intelligence", SAG: "Sagesse", CHA: "Charisme" };

  const COMPETENCES = {
    "Acrobaties": "DEX", "Arcanes": "INT", "Athlétisme": "FOR", "Discrétion": "DEX",
    "Dressage": "SAG", "Escamotage": "DEX", "Histoire": "INT", "Intimidation": "CHA",
    "Investigation": "INT", "Médecine": "SAG", "Nature": "INT", "Perception": "SAG",
    "Perspicacité": "SAG", "Persuasion": "CHA", "Religion": "INT", "Représentation": "CHA",
    "Survie": "SAG", "Tromperie": "CHA",
  };
  const TOUTES = Object.keys(COMPETENCES);

  const RACES = {
    "Humain": { bonus: { FOR: 1, DEX: 1, CON: 1, INT: 1, SAG: 1, CHA: 1 }, vitesse: 9, traits: ["+1 à toutes les caractéristiques"], langues: "Commun + 1 au choix" },
    "Demi-orque": { bonus: { FOR: 2, CON: 1 }, vitesse: 9, competences: ["Intimidation"], traits: ["Vision dans le noir (18 m)", "Menaçant : maîtrise d'Intimidation", "Endurance implacable : une fois par repos long, tombé à 0 PV sans mourir, vous restez à 1 PV", "Attaques sauvages : sur un coup critique au corps à corps, +1 dé de dégâts de l'arme"], langues: "Commun, orc" },
    "Elfe (haut-elfe)": { bonus: { DEX: 2, INT: 1 }, vitesse: 9, competences: ["Perception"], traits: ["Vision dans le noir (18 m)", "Sens aiguisés : maîtrise de Perception", "Ascendance féerique : avantage contre charme, immunisé au sommeil magique", "Transe : 4 h de méditation = repos long", "1 sort mineur de magicien (INT)"], langues: "Commun, elfique + 1" },
    "Nain (des collines)": { bonus: { CON: 2, SAG: 1 }, vitesse: 7.5, pvParNiveau: 1, traits: ["Vision dans le noir (18 m)", "Résistance naine : avantage aux sauvegardes contre le poison, résistance aux dégâts de poison", "Ténacité naine : +1 PV max par niveau", "Connaissance de la pierre"], langues: "Commun, nain" },
    "Halfelin (pied-léger)": { bonus: { DEX: 2, CHA: 1 }, vitesse: 7.5, traits: ["Chanceux : relancez un 1 naturel sur un d20 (attaque, caractéristique, sauvegarde)", "Brave : avantage contre la peur", "Agilité halfeline", "Discrétion naturelle"], langues: "Commun, halfelin" },
    "Demi-elfe": { bonus: { CHA: 2 }, bonusLibres: 2, vitesse: 9, competencesLibres: 2, traits: ["Vision dans le noir (18 m)", "Ascendance féerique", "+1 à deux caractéristiques au choix", "Maîtrise de 2 compétences au choix"], langues: "Commun, elfique + 1" },
    "Gnome (des roches)": { bonus: { INT: 2, CON: 1 }, vitesse: 7.5, traits: ["Vision dans le noir (18 m)", "Ruse gnome : avantage aux sauvegardes d'INT, SAG et CHA contre la magie", "Bricoleur"], langues: "Commun, gnome" },
    "Drakéide": { bonus: { FOR: 2, CHA: 1 }, vitesse: 9, traits: ["Souffle (selon l'ascendance, ex. feu) : 2d6 dégâts, sauvegarde DD 8 + CON + maîtrise, 1 fois par repos", "Résistance au type de dégâts de son ascendance"], langues: "Commun, draconique" },
    "Tieffelin": { bonus: { CHA: 2, INT: 1 }, vitesse: 9, traits: ["Vision dans le noir (18 m)", "Résistance infernale : résistance au feu", "Ascendance infernale : sort mineur Thaumaturgie"], langues: "Commun, infernal" },
  };

  // armure : fonction (mods) -> CA ; arme : {nom, des, carac}
  const CLASSES = {
    "Barbare": { de: 12, sauvegardes: ["FOR", "CON"], nbComp: 2, comp: ["Athlétisme", "Dressage", "Intimidation", "Nature", "Perception", "Survie"],
      ca: (m) => 10 + m.DEX + m.CON, armure: "Défense sans armure (10 + DEX + CON)", arme: { nom: "Hache à deux mains", des: "1d12", carac: "FOR" },
      capacites: ["Rage (2/repos long) : +2 dégâts au corps à corps, résistance aux dégâts contondants/perforants/tranchants, avantage aux tests de FOR", "Défense sans armure"] },
    "Barde": { de: 8, sauvegardes: ["DEX", "CHA"], nbComp: 3, comp: TOUTES, ca: (m) => 11 + m.DEX, armure: "Armure de cuir", arme: { nom: "Rapière", des: "1d8", carac: "DEX" },
      lanceur: "CHA", emplacements: [2], tours: 2, sortsConnus: 4, capacites: ["Inspiration bardique (d6, CHA fois/repos long)", "Incantation (CHA)"] },
    "Clerc": { de: 8, sauvegardes: ["SAG", "CHA"], nbComp: 2, comp: ["Histoire", "Perspicacité", "Médecine", "Persuasion", "Religion"], ca: (m) => 14 + Math.min(m.DEX, 2) + 2, armure: "Armure d'écailles + bouclier", arme: { nom: "Masse d'armes", des: "1d6", carac: "FOR" },
      lanceur: "SAG", emplacements: [2], tours: 3, capacites: ["Incantation (SAG), sorts préparés = SAG + niveau", "Domaine divin (ex. Vie : soins +2 + niveau du sort)"] },
    "Druide": { de: 8, sauvegardes: ["INT", "SAG"], nbComp: 2, comp: ["Arcanes", "Dressage", "Perspicacité", "Médecine", "Nature", "Perception", "Religion", "Survie"], ca: (m) => 11 + m.DEX + 2, armure: "Armure de cuir + bouclier en bois", arme: { nom: "Cimeterre", des: "1d6", carac: "DEX" },
      lanceur: "SAG", emplacements: [2], tours: 2, capacites: ["Druidique (langue secrète)", "Incantation (SAG), sorts préparés = SAG + niveau"] },
    "Ensorceleur": { de: 6, sauvegardes: ["CON", "CHA"], nbComp: 2, comp: ["Arcanes", "Tromperie", "Perspicacité", "Intimidation", "Persuasion", "Religion"], ca: (m) => 10 + m.DEX, armure: "Aucune", arme: { nom: "Dague", des: "1d4", carac: "DEX" },
      lanceur: "CHA", emplacements: [2], tours: 4, sortsConnus: 2, capacites: ["Incantation (CHA)", "Origine magique (ex. lignée draconique)"] },
    "Guerrier": { de: 10, sauvegardes: ["FOR", "CON"], nbComp: 2, comp: ["Acrobaties", "Dressage", "Athlétisme", "Histoire", "Perspicacité", "Intimidation", "Perception", "Survie"], ca: () => 16 + 1, armure: "Cotte de mailles (style Défense +1)", arme: { nom: "Épée longue", des: "1d8", carac: "FOR" },
      capacites: ["Style de combat : Défense (+1 CA)", "Second souffle : 1 action bonus, récupère 1d10 + niveau PV, 1/repos court"] },
    "Magicien": { de: 6, sauvegardes: ["INT", "SAG"], nbComp: 2, comp: ["Arcanes", "Histoire", "Perspicacité", "Investigation", "Médecine", "Religion"], ca: (m) => 10 + m.DEX, armure: "Aucune", arme: { nom: "Bâton", des: "1d6", carac: "FOR" },
      lanceur: "INT", emplacements: [2], tours: 3, capacites: ["Incantation (INT), grimoire de 6 sorts", "Restauration arcanique (1/jour après un repos court)"] },
    "Moine": { de: 8, sauvegardes: ["FOR", "DEX"], nbComp: 2, comp: ["Acrobaties", "Athlétisme", "Histoire", "Perspicacité", "Religion", "Discrétion"], ca: (m) => 10 + m.DEX + m.SAG, armure: "Défense sans armure (10 + DEX + SAG)", arme: { nom: "Épée courte", des: "1d6", carac: "DEX" },
      capacites: ["Arts martiaux (1d4, frappe à mains nues en action bonus)", "Défense sans armure"] },
    "Occultiste": { de: 8, sauvegardes: ["SAG", "CHA"], nbComp: 2, comp: ["Arcanes", "Tromperie", "Histoire", "Intimidation", "Investigation", "Nature", "Religion"], ca: (m) => 11 + m.DEX, armure: "Armure de cuir", arme: { nom: "Dague", des: "1d4", carac: "DEX" },
      lanceur: "CHA", emplacements: [1], pacte: true, tours: 2, sortsConnus: 2, capacites: ["Magie de pacte (CHA), emplacements récupérés au repos court", "Protecteur d'outre-monde (ex. le Fiélon)"] },
    "Paladin": { de: 10, sauvegardes: ["SAG", "CHA"], nbComp: 2, comp: ["Athlétisme", "Perspicacité", "Intimidation", "Médecine", "Persuasion", "Religion"], ca: () => 16 + 2, armure: "Cotte de mailles + bouclier", arme: { nom: "Épée longue", des: "1d8", carac: "FOR" },
      capacites: ["Sens divin", "Imposition des mains : réserve de 5 × niveau PV"] },
    "Rôdeur": { de: 10, sauvegardes: ["FOR", "DEX"], nbComp: 3, comp: ["Dressage", "Athlétisme", "Perspicacité", "Investigation", "Nature", "Perception", "Discrétion", "Survie"], ca: (m) => Math.max(11 + m.DEX, 14 + Math.min(m.DEX, 2)), armure: "Armure de cuir ou d'écailles", arme: { nom: "Arc long", des: "1d8", carac: "DEX" },
      capacites: ["Ennemi juré", "Explorateur-né"] },
    "Roublard": { de: 8, sauvegardes: ["DEX", "INT"], nbComp: 4, comp: ["Acrobaties", "Athlétisme", "Tromperie", "Perspicacité", "Intimidation", "Investigation", "Perception", "Représentation", "Persuasion", "Escamotage", "Discrétion"], ca: (m) => 11 + m.DEX, armure: "Armure de cuir", arme: { nom: "Rapière", des: "1d8", carac: "DEX" },
      capacites: ["Attaque sournoise : +1d6 (avantage ou allié à côté de la cible)", "Expertise : double maîtrise sur 2 compétences", "Jargon des voleurs"] },
  };

  const HISTORIQUES = {
    "Acolyte": ["Perspicacité", "Religion"], "Artiste": ["Acrobaties", "Représentation"], "Criminel": ["Tromperie", "Discrétion"],
    "Enfant des rues": ["Escamotage", "Discrétion"], "Héros du peuple": ["Dressage", "Survie"], "Noble": ["Histoire", "Persuasion"],
    "Sage": ["Arcanes", "Histoire"], "Soldat": ["Athlétisme", "Intimidation"], "Ermite": ["Médecine", "Religion"], "Marin": ["Athlétisme", "Perception"],
  };

  const TABLEAU_STANDARD = [15, 14, 13, 12, 10, 8];
  const COUT_ACHAT = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const XP_NIVEAUX = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

  const mod = (v) => Math.floor((v - 10) / 2);
  const maitrise = (niv) => 2 + Math.floor((niv - 1) / 4);
  const signe = (n) => (n >= 0 ? "+" + n : String(n));

  return { CARACS, NOMS_CARACS, COMPETENCES, RACES, CLASSES, HISTORIQUES, TABLEAU_STANDARD, COUT_ACHAT, XP_NIVEAUX, mod, maitrise, signe };
})();

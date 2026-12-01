/**
 * « Deux cœurs, un projet » : réception des inscriptions dans Google Sheets
 * Paroisse EEC Bonamoutongo, 11 & 12 décembre
 *
 * Installation : voir GUIDE-INSTALLATION.md
 *  1. Exécuter une fois la fonction  installer  (crée les onglets).
 *  2. Déployer > Nouveau déploiement > Application Web
 *     Exécuter en tant que : Moi   |   Accès : Tout le monde
 *  3. Copier l’URL obtenue dans la page d’inscription (SCRIPT_URL).
 *  4. Page admin : menu « Deux cœurs » > « Définir le mot de passe admin »
 *     (dans la feuille Google), puis ouvrir /admin.html sur le site.
 */

var ONGLETS = {
  TOUS:       'Toutes les inscriptions',
  CELIB:      'Célibataires',
  FIANCES:    'Fiancé(e)s',
  JEUNES:     'Jeunes',
  JOUR1:      'Jour 1 - Séminaire',
  JOUR2:      'Jour 2 - Talk-show',
  QUESTIONS:  'Questions aux couples',
  BILAN:      'Tableau de bord'
};

var ENTETES = ['Date d’inscription', 'Nom et prénom', 'Téléphone', 'E-mail', 'Statut',
               'Jour 1 (Séminaire)', 'Jour 2 (Talk-show)', 'Question aux couples', 'Question anonyme'];
var ENTETES_QUESTIONS = ['Date', 'Question', 'Posée par', 'Statut', 'Traitée ?'];

var STATUT_VERS_ONGLET = {
  'Célibataire': ONGLETS.CELIB,
  'Fiancé(e)':   ONGLETS.FIANCES,
  'Jeune':       ONGLETS.JEUNES
};

/** Reçoit une inscription envoyée par la page. */
function doPost(e) {
  var p0 = (e && e.parameter) || {};
  if (p0.action === 'admin') return admin_(p0);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var p = (e && e.parameter) || {};
    var nettoyer = function (v, max) {
      v = String(v || '').trim().slice(0, max || 200);
      // évite qu’un texte soit interprété comme une formule dans Sheets
      return /^[=+\-@]/.test(v) ? "'" + v : v;
    };

    var nom = nettoyer(p.nom, 120);
    var tel = nettoyer(p.telephone, 40);
    if (!nom || !tel) return repondre({ ok: false, erreur: 'champs manquants' });

    var statut = STATUT_VERS_ONGLET[p.statut] ? p.statut : 'Jeune';
    var jour1 = p.jour1 === 'Oui' ? 'Oui' : 'Non';
    var jour2 = p.jour2 === 'Oui' ? 'Oui' : 'Non';
    var question = nettoyer(p.question, 1000);
    var anonyme = p.anonyme === 'Non' ? 'Non' : 'Oui';
    var maintenant = new Date();

    var ligne = [maintenant, nom, tel, nettoyer(p.email, 120), statut, jour1, jour2, question, anonyme];

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ajouter_(ss, ONGLETS.TOUS, ligne);
    ajouter_(ss, STATUT_VERS_ONGLET[statut], ligne);
    if (jour1 === 'Oui') ajouter_(ss, ONGLETS.JOUR1, ligne);
    if (jour2 === 'Oui') ajouter_(ss, ONGLETS.JOUR2, ligne);
    if (question) {
      ajouter_(ss, ONGLETS.QUESTIONS,
        [maintenant, question, anonyme === 'Oui' ? 'Anonyme' : nom, statut, false]);
      var q = ss.getSheetByName(ONGLETS.QUESTIONS);
      q.getRange(q.getLastRow(), 5).insertCheckboxes();
    }
    return repondre({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/** Petite page de test : ouvrir l’URL de l’application Web dans le navigateur. */
function doGet() {
  return ContentService.createTextOutput('Le service d’inscription « Deux cœurs, un projet » fonctionne.');
}

/* ---------- page admin ---------- */

var CLE_MDP = 'ADMIN_MOT_DE_PASSE';
var MAX_ECHECS = 8;          // tentatives ratées avant blocage
var DUREE_BLOCAGE = 900;     // secondes (15 min)

/** Renvoie toutes les inscriptions et questions si le mot de passe est bon. */
function admin_(p) {
  var cache = CacheService.getScriptCache();
  var echecs = Number(cache.get('admin_echecs') || 0);
  if (echecs >= MAX_ECHECS) {
    return repondre({ ok: false, erreur: 'Trop de tentatives. Réessayez dans 15 minutes.' });
  }
  var attendu = PropertiesService.getScriptProperties().getProperty(CLE_MDP);
  if (!attendu) {
    return repondre({ ok: false, erreur: 'Aucun mot de passe admin n’est défini. Dans la feuille Google : menu « Deux cœurs » > « Définir le mot de passe admin ».' });
  }
  if (String(p.motdepasse || '') !== attendu) {
    cache.put('admin_echecs', String(echecs + 1), DUREE_BLOCAGE);
    Utilities.sleep(1000);
    return repondre({ ok: false, erreur: 'Mot de passe incorrect.' });
  }
  cache.remove('admin_echecs');

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var lire = function (nom) {
    var s = ss.getSheetByName(nom);
    if (!s || s.getLastRow() < 2) return [];
    return s.getRange(2, 1, s.getLastRow() - 1, s.getLastColumn()).getValues();
  };
  var dateIso = function (d) {
    return d instanceof Date ? Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm") : String(d || '');
  };
  var texte = function (v) { v = String(v || ''); return v.charAt(0) === "'" ? v.slice(1) : v; };

  var inscrits = lire(ONGLETS.TOUS).filter(function (r) { return r[1]; }).map(function (r) {
    return { date: dateIso(r[0]), nom: texte(r[1]), telephone: texte(r[2]), email: texte(r[3]),
             statut: r[4], jour1: r[5] === 'Oui', jour2: r[6] === 'Oui',
             question: texte(r[7]), anonyme: r[8] !== 'Non' };
  });
  var questions = lire(ONGLETS.QUESTIONS).filter(function (r) { return r[1]; }).map(function (r) {
    return { date: dateIso(r[0]), question: texte(r[1]), auteur: texte(r[2]), statut: r[3], traitee: r[4] === true };
  });
  return repondre({ ok: true, maj: dateIso(new Date()), inscrits: inscrits, questions: questions });
}

/** Ajoute le menu « Deux cœurs » dans la feuille Google. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Deux cœurs')
    .addItem('Définir le mot de passe admin', 'definirMotDePasse')
    .addToUi();
}

/** Demande et enregistre le mot de passe de la page admin. */
function definirMotDePasse() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Mot de passe de la page admin',
    'Choisissez un mot de passe d’au moins 8 caractères. Il sera demandé sur la page /admin.html.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var mdp = r.getResponseText().trim();
  if (mdp.length < 8) { ui.alert('Trop court : au moins 8 caractères.'); return; }
  PropertiesService.getScriptProperties().setProperty(CLE_MDP, mdp);
  ui.alert('Mot de passe enregistré.');
}

/** À exécuter UNE fois : crée et met en forme tous les onglets. */
function installer() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetLocale('fr_FR');
  ss.setSpreadsheetTimeZone('Africa/Douala');

  [ONGLETS.TOUS, ONGLETS.CELIB, ONGLETS.FIANCES, ONGLETS.JEUNES, ONGLETS.JOUR1, ONGLETS.JOUR2]
    .forEach(function (nom) { preparer_(ss, nom, ENTETES, [150, 200, 130, 200, 110, 110, 110, 320, 90]); });
  preparer_(ss, ONGLETS.QUESTIONS, ENTETES_QUESTIONS, [150, 480, 180, 110, 90]);

  // Tableau de bord
  var b = ss.getSheetByName(ONGLETS.BILAN) || ss.insertSheet(ONGLETS.BILAN, 0);
  b.clear();
  var T = "'" + ONGLETS.TOUS + "'!";
  var donnees = [
    ['Deux cœurs, un projet : tableau de bord', ''],
    ['', ''],
    ['Total des inscrits', '=COUNTA(' + T + 'B2:B)'],
    ['Célibataires', '=COUNTIF(' + T + 'E2:E,"Célibataire")'],
    ['Fiancé(e)s', '=COUNTIF(' + T + 'E2:E,"Fiancé(e)")'],
    ['Jeunes', '=COUNTIF(' + T + 'E2:E,"Jeune")'],
    ['', ''],
    ['Inscrits Jour 1 (Séminaire, ven. 11 déc.)', '=COUNTIF(' + T + 'F2:F,"Oui")'],
    ['Inscrits Jour 2 (Talk-show, sam. 12 déc.)', '=COUNTIF(' + T + 'G2:G,"Oui")'],
    ['Inscrits aux deux soirées', '=COUNTIFS(' + T + 'F2:F,"Oui",' + T + 'G2:G,"Oui")'],
    ['', ''],
    ['Questions reçues pour les couples', "=COUNTA('" + ONGLETS.QUESTIONS + "'!B2:B)"],
    ['Questions déjà traitées', "=COUNTIF('" + ONGLETS.QUESTIONS + "'!E2:E,TRUE)"]
  ];
  b.getRange(1, 1, donnees.length, 2).setValues(donnees);
  b.getRange('A1').setFontSize(16).setFontWeight('bold').setFontColor('#8a6a35');
  b.getRange('A3:A13').setFontWeight('bold');
  b.getRange('B3:B13').setFontSize(14).setFontColor('#2f7a3b').setFontWeight('bold').setHorizontalAlignment('center');
  b.setColumnWidth(1, 340); b.setColumnWidth(2, 120);
  b.setTabColor('#b08a4f');

  // Supprime l’onglet vide par défaut s’il existe
  ['Feuille 1', 'Sheet1', 'Feuille1'].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  ss.setActiveSheet(b);
  Logger.log('Installation terminée.');
}

/* ---------- outils internes ---------- */

function ajouter_(ss, nomOnglet, ligne) {
  var s = ss.getSheetByName(nomOnglet);
  if (!s) { installer(); s = ss.getSheetByName(nomOnglet); }
  s.appendRow(ligne);
  s.getRange(s.getLastRow(), 1).setNumberFormat('dd/MM/yyyy HH:mm');
}

function preparer_(ss, nom, entetes, largeurs) {
  var s = ss.getSheetByName(nom) || ss.insertSheet(nom);
  s.getRange(1, 1, 1, entetes.length).setValues([entetes])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#2f7a3b').setWrap(true);
  s.setFrozenRows(1);
  largeurs.forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  s.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
  s.getRange(2, 1, Math.max(s.getMaxRows() - 1, 1), entetes.length).setWrap(true).setVerticalAlignment('top');
  if (!s.getFilter()) s.getRange(1, 1, s.getMaxRows(), entetes.length).createFilter();
  return s;
}

function repondre(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

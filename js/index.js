// ─── Configuration ───────────────────────────────────────────
const MAX_BUILT_DAY = 25; // dernier jour dont la page existe réellement
const TOTAL_DAYS = 25;

// Code à saisir pour déverrouiller le Jour N (obtenu à la fin du Jour N-1)
// Écrits avec des tirets pour rester identiques à ce qui s'affiche en fin de journée.
const unlockCodes = {
  2: 'VITAL-07-STABLE',
  3: 'FEST-PONT-04',
  4: 'ANCRE-21-3-07',
  5: '03-RISQUE-226',
  6: 'SOS-BALISE-3',
  7: 'SOUTE-217-27',
  8: 'DEMAIN-CABLE-3',
  9: 'ACTE1-BALISES-SAUVETAGE-GO',
  // ─ Acte II ─
  10: 'CAP-48-2LOY',
  11: 'CEINTURE-12-ADNA',
  12: 'NUAGE-GRELOT-DUO-PHOTO',
  13: 'RELAIS-LANGIS-6',
  14: 'HELIX-CARTON-3',
  15: 'TEMPETE-20-TNADNAMMOC',
  16: 'GIVRE-MINUIT-ATTENDS',
  // ─ Acte III ─
  17: 'MIROIR-VERROU-16-ENFIN',
  18: 'SAS-17-BIENVENUE',
  19: 'BOULES-18-SOUVENIRS',
  20: 'CABLE-19-TINTEMENT',
  21: 'REVEIL-20-NOEL-TERRE',
  22: 'VIRAGE-21-LUMIERE',
  23: 'FRONDE-22-RELAIS',
  24: 'BOUCLIER-23-VOEUX',
  25: 'ORBITE-24-SCEAU'
};

// ─── État ────────────────────────────────────────────────────
function getUnlocked(){
  const v = parseInt(localStorage.getItem('lutyn_unlocked') || '1', 10);
  return isNaN(v) ? 1 : v;
}
function setUnlocked(v){
  localStorage.setItem('lutyn_unlocked', String(v));
}

let pendingDay = null;

// ─── Rendu de la grille ──────────────────────────────────────
function buildGrid(){
  const unlocked = getUnlocked();
  const grid = document.getElementById('grid');
  grid.innerHTML = '';

  for(let d = 1; d <= TOTAL_DAYS; d++){
    const box = document.createElement('div');
    box.className = 'box';

    const beyondBuilt = d > MAX_BUILT_DAY;

    // Mode test : tout jour construit s'ouvre directement, sans code ni jours précédents.
    // La case garde son statut de progression ; un cadenas ouvert 🔓 signale un jour verrouillé mais accessible.
    if(LUTYN.isTestMode() && !beyondBuilt){
      const st = d < unlocked ? ['done','✔'] : d === unlocked ? ['next','◈'] : ['locked','🔓'];
      box.classList.add(st[0]);
      box.innerHTML = `<div class="num">${d}</div><div class="icon">${st[1]}</div>`;
      box.addEventListener('click', () => openDay(d));
      grid.appendChild(box);
      continue;
    }

    // Une case est VERROUILLÉE si le jour n'est pas encore débloqué par les codes
    // OU si sa date n'est pas encore arrivée (version publiée uniquement, voir LUTYN.isDayOpenByDate).
    const dateOpen = LUTYN.isDayOpenByDate(d);
    const locked = d > unlocked || !dateOpen;

    if(d < unlocked && dateOpen){
      box.classList.add(beyondBuilt ? 'soon' : 'done');
      box.innerHTML = `<div class="num">${d}</div><div class="icon">${beyondBuilt ? '…' : '✔'}</div>`;
      if(!beyondBuilt){
        box.addEventListener('click', () => openDay(d));
      }
    } else if(!locked){
      // d === unlocked et sa date est arrivée : jour à faire
      if(beyondBuilt){
        box.classList.add('soon');
        box.innerHTML = `<div class="num">${d}</div><div class="icon">…</div>`;
      } else {
        box.classList.add('next');
        box.innerHTML = `<div class="num">${d}</div><div class="icon">◈</div>`;
        box.addEventListener('click', () => openDay(d));
      }
    } else {
      // Verrouillé (codes ou date). Le jour juste après celui débloqué peut être touché pour
      // saisir le code trouvé la veille, si le jour qui donne ce code est lui-même ouvert.
      const isNextToUnlock = d === unlocked + 1 && d <= MAX_BUILT_DAY + 1 && LUTYN.isDayOpenByDate(d - 1);
      box.classList.add('locked');
      box.innerHTML = `<div class="num">${d}</div><div class="icon">🔒</div>`;
      if(isNextToUnlock){
        box.classList.add('unlockable');
        box.addEventListener('click', () => showUnlockPanel(d));
      } else if(!dateOpen){
        box.addEventListener('click', () => showNotice('Patience : le Jour ' + d + ' s\'ouvrira le ' + LUTYN.openDateLabel(d) + '.'));
      }
    }

    grid.appendChild(box);
  }
}

function openDay(d){
  window.location.href = 'jour' + d + '.html';
}

function openNextUnlockPanel(){
  const unlocked = getUnlocked();
  const next = unlocked + 1;
  const fb = document.getElementById('unlockFeedback');

  if(next > TOTAL_DAYS){
    document.getElementById('unlockPanel').classList.remove('visible');
    return;
  }
  if(next > MAX_BUILT_DAY + 1){
    // Le jour actuel n'est même pas encore construit : rien à débloquer pour l'instant.
    return;
  }
  showUnlockPanel(next);
}

function showUnlockPanel(d){
  pendingDay = d;
  document.getElementById('panelTitle').textContent = 'Déverrouiller le Jour ' + d;
  document.getElementById('panelText').textContent =
    'Saisis le code obtenu à la fin du Jour ' + (d - 1) + '.';
  document.getElementById('codeInput').value = '';
  document.getElementById('unlockFeedback').textContent = '';
  document.getElementById('unlockPanel').classList.add('visible');
  document.getElementById('codeInput').focus();
}

async function tryUnlock(){
  if(pendingDay === null) return;
  const raw = document.getElementById('codeInput').value;
  const val = raw.trim().toUpperCase().replace(/[\s-]/g,'');
  const fb = document.getElementById('unlockFeedback');

  // Phrase secrète : active / désactive le mode test sur ce téléphone (version publiée)
  const testToggle = await LUTYN.toggleTestModeIfSecret(raw);
  if(testToggle !== null){
    fb.className = 'feedback ok';
    fb.textContent = testToggle ? '✔ Mode test activé sur cet appareil : les dates sont ignorées.' : '✔ Mode test désactivé : les dates s\'appliquent de nouveau.';
    renderTestBadge();
    buildGrid();
    return;
  }

  // Un code ne peut pas être saisi avant que le jour qui le donne soit ouvert
  if(!LUTYN.isDayOpenByDate(pendingDay - 1)){
    fb.className = 'feedback err';
    fb.textContent = '✘ Trop tôt : ce code ne peut être saisi qu\'à partir du ' + LUTYN.openDateLabel(pendingDay - 1) + '.';
    return;
  }

  const expected = unlockCodes[pendingDay].toUpperCase().replace(/[\s-]/g,'');

  if(val === expected){
    setUnlocked(pendingDay);
    fb.className = 'feedback ok';
    buildGrid();
    if(pendingDay <= MAX_BUILT_DAY && !LUTYN.isDayOpenByDate(pendingDay)){
      // Code bon, mais le jour suivant n'ouvre qu'à sa date
      fb.textContent = '✔ Code accepté. Le Jour ' + pendingDay + ' s\'ouvrira le ' + LUTYN.openDateLabel(pendingDay) + ' — ta progression est enregistrée.';
    } else if(pendingDay <= MAX_BUILT_DAY){
      fb.textContent = '✔ Code accepté.';
      setTimeout(() => openDay(pendingDay), 500);
    } else {
      // Code bon, mais la page du jour n'est pas encore en ligne
      fb.textContent = '✔ Code accepté. LUTYN prépare encore le Jour ' + pendingDay + ' : reviens le moment venu, ta progression est enregistrée.';
    }
  } else {
    fb.textContent = '✘ Code refusé.';
    fb.className = 'feedback err';
  }
}

function resetProgress(){
  if(!confirm('Réinitialiser toute la progression du calendrier ?')) return;
  localStorage.removeItem('lutyn_unlocked');
  document.getElementById('unlockPanel').classList.remove('visible');
  pendingDay = null;
  buildGrid();
}

// ─── Arrivée via QR code ou bouton "retour à l'index" (#jourX) ─
function handleHash(){
  const m = window.location.hash.match(/^#jour(\d+)$/);
  if(!m) return;
  const d = parseInt(m[1], 10);
  const unlocked = getUnlocked();
  if(LUTYN.isTestMode()){
    // Mode test : on reste sur la grille (tous les jours y sont accessibles d'un clic)
    return;
  } else if(d <= unlocked && d <= MAX_BUILT_DAY && !LUTYN.isDayOpenByDate(d)){
    // Débloqué, mais sa date n'est pas encore arrivée
    showNotice('Patience : le Jour ' + d + ' s\'ouvrira le ' + LUTYN.openDateLabel(d) + '.');
  } else if(d <= unlocked && d <= MAX_BUILT_DAY){
    // Jour déjà débloqué : on y retourne directement.
    openDay(d);
  } else if(d === unlocked + 1 && d <= MAX_BUILT_DAY + 1){
    // Jour suivant : on propose directement la saisie du code trouvé la veille.
    showUnlockPanel(d);
  } else if(d <= unlocked){
    // Jour débloqué mais page pas encore construite
    showNotice('Le Jour ' + d + ' est bien débloqué, mais LUTYN le prépare encore. Reviens le moment venu.');
  } else if(d > MAX_BUILT_DAY + 1 && unlocked >= MAX_BUILT_DAY){
    // Tous les jours construits sont faits : la suite n'existe pas encore
    showNotice('Le Jour ' + d + ' n\'est pas encore en ligne : LUTYN le prépare encore. Reviens le moment venu.');
  } else {
    // Jour trop loin dans la progression : expliquer quoi faire au lieu de ne rien afficher
    showNotice('Le Jour ' + d + ' n\'est pas encore accessible. Ta progression en est au Jour ' + unlocked + ' : débloque d\'abord le Jour ' + (unlocked + 1) + ' avec le code obtenu à la fin du Jour ' + unlocked + ' (bouton « 🔑 J\'ai un code à saisir » en bas de page).');
  }
}

// Petit badge discret quand le mode test est actif sur la version publiée
function renderTestBadge(){
  const b = document.getElementById('testBadge');
  if(b) b.style.display = (LUTYN.DATE_LOCK && LUTYN.isTestMode()) ? 'block' : 'none';
}

function showNotice(text){
  const n = document.getElementById('notice');
  n.textContent = text;
  n.classList.add('visible');
}

// ─── Neige ───────────────────────────────────────────────────
const snowContainer = document.getElementById('snow');
const flakeChars = ['✦','·','✧'];
for(let n=0; n<10; n++){
  const f = document.createElement('span');
  f.className = 'flake';
  f.textContent = flakeChars[n % flakeChars.length];
  f.style.left = (Math.random()*100) + 'vw';
  f.style.animationDuration = (9 + Math.random()*10) + 's';
  f.style.animationDelay = (Math.random()*10) + 's';
  f.style.fontSize = (7 + Math.random()*6) + 'px';
  snowContainer.appendChild(f);
}

buildGrid();
handleHash();
renderTestBadge();

// ─── PWA : service worker + bouton d'installation ────────────
if('serviceWorker' in navigator){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* hors HTTPS (fichier local) : pas de PWA, le site fonctionne quand même */ });
  });
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  // Chrome propose l'installation : on garde l'événement pour l'offrir via notre propre bouton
  e.preventDefault();
  deferredInstall = e;
  document.getElementById('installBanner').classList.add('visible');
});
document.getElementById('installBtn').addEventListener('click', async () => {
  if(!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  document.getElementById('installBanner').classList.remove('visible');
});
window.addEventListener('appinstalled', () => {
  document.getElementById('installBanner').classList.remove('visible');
});

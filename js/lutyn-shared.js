/* ============================================================
   LUTYN — Script partagé
   À inclure dans chaque page de jour via :
   <script src="js/lutyn-shared.js"></script>
   Doit être chargé APRÈS le contenu HTML de la page (juste avant
   le <script> propre au jour), pour que les éléments existent déjà.
   La logique propre à chaque jour (mini-jeux, validations) reste
   dans le <script> local à chaque fichier jourX.html.

   Organisation par sections :
     [COMMUN]   fonctions utilisées par tous les actes — toute
                modification ici impacte les 25 jours : retester
                au moins un jour de chaque acte déjà construit.
     [ACTE I]   jours 1-8  — schéma du vaisseau (renderShip)
     [ACTE II]  jours 9-16 — carte du trajet (renderMap)
     [ACTE III] jours 17-25 — vaisseau décoré (renderShipFestive)
   Règle : une section d'acte ne modifie jamais une fonction d'une
   autre section ; elle ajoute ses propres fonctions et ses propres
   classes CSS (préfixe propre à l'acte).
   ============================================================ */

const LUTYN = (function(){

  /* ══════════════════════════════════════════════════════════
     [COMMUN] — tous les actes
     ══════════════════════════════════════════════════════════ */

  // ─── [COMMUN] Neige ──────────────────────────────────────
  function initSnow(count = 10){
    const container = document.getElementById('snow');
    if(!container) return;
    const flakeChars = ['✦', '·', '✧'];
    for(let n = 0; n < count; n++){
      const f = document.createElement('span');
      f.className = 'flake';
      f.textContent = flakeChars[n % flakeChars.length];
      f.style.left = (Math.random() * 100) + 'vw';
      f.style.animationDuration = (9 + Math.random() * 10) + 's';
      f.style.animationDelay = (Math.random() * 10) + 's';
      f.style.fontSize = (7 + Math.random() * 6) + 'px';
      container.appendChild(f);
    }
  }

  // ─── [COMMUN] Révélation d'étape + défilement ────────────
  function revealStep(id){
    const el = document.getElementById(id);
    if(el) el.classList.add('visible');
  }

  function scrollToEl(id, delay = 120){
    setTimeout(() => {
      const el = document.getElementById(id);
      if(el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, delay);
  }

  // ─── [COMMUN] Effet de frappe sur la mission ─────────────
  // text : le texte à écrire (sans le préfixe "MISSION — ", déjà en dur dans le HTML)
  // onDone : callback optionnel une fois la frappe terminée (avant l'affichage du bouton Démarrer)
  let missionSkip = false;   // passe à true en mode « Relire l'histoire » : la frappe s'arrête net
  function typeMission(text, onDone){
    const span = document.getElementById('missionText');
    if(!span) return;
    let i = 0;
    (function step(){
      if(missionSkip){ span.textContent = text; return; }
      if(i <= text.length){
        span.innerHTML = text.slice(0, i) + '<span class="typed-cursor"></span>';
        i += 2;
        setTimeout(step, 12);
      } else {
        span.textContent = text;
        const startContainer = document.getElementById('startContainer');
        if(startContainer) startContainer.style.display = 'block';
        if(onDone) onDone();
      }
    })();
  }

  // ─── [COMMUN] Démarrage de la mission (bouton) ───────────
  // firstStepId : id de la première étape à révéler (par défaut "step1")
  function startMission(firstStepId = 'step1'){
    const startContainer = document.getElementById('startContainer');
    if(startContainer) startContainer.style.display = 'none';
    revealStep(firstStepId);
    scrollToEl(firstStepId);
  }

  // ─── [COMMUN] Ouverture des jours selon la date ──────────
  // DATE_LOCK vaut false dans le dépôt privé : version de test, tous les jours s'enchaînent.
  // scripts/build.sh le passe à true dans la version publiée : le Jour N ne s'ouvre qu'à
  // partir du N décembre (date du téléphone), en plus de la progression par codes.
  // Un jour en retard reste jouable ; un jour futur reste fermé jusqu'à sa date.
  const DATE_LOCK = true;
  const CAL_YEAR = 2026;          // décembre de cette année
  const TEST_KEY = 'lutyn_test';  // mode test (téléphone de l'autrice) : ignore le verrou de date
  // Empreinte SHA-256 de la phrase secrète qui active/désactive le mode test (la phrase n'est pas dans le code)
  const TEST_HASH = '2a5766cfc07d22c6ad4a22eb3ded06b25052c318ec13a3f793f456d132919872';

  function isTestMode(){ try { return localStorage.getItem(TEST_KEY) === '1'; } catch(e){ return false; } }
  function dateLockActive(){ return DATE_LOCK && !isTestMode(); }
  function isDayOpenByDate(d){ return !dateLockActive() || new Date() >= new Date(CAL_YEAR, 11, d); }
  function openDateLabel(d){ return d + (d === 1 ? 'er' : '') + ' décembre'; }
  function getUnlockedDay(){
    const v = parseInt(localStorage.getItem('lutyn_unlocked') || '1', 10);
    return isNaN(v) ? 1 : v;
  }

  // Renvoie true (activé) / false (désactivé) si la saisie est la phrase secrète, null sinon
  async function toggleTestModeIfSecret(input){
    if(!window.crypto || !crypto.subtle) return null;
    const norm = String(input).toUpperCase().replace(/[\s-]/g, '');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm));
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    if(hex !== TEST_HASH) return null;
    const on = !isTestMode();
    if(on) localStorage.setItem(TEST_KEY, '1'); else localStorage.removeItem(TEST_KEY);
    return on;
  }

  // Garde : sur une page de jour de la version publiée, retour à l'accueil si le jour
  // n'est pas encore débloqué par les codes ou pas encore ouvert par la date.
  (function guardDayPage(){
    if(!DATE_LOCK || isTestMode()) return;
    const m = location.pathname.match(/jour(\d+)\.html$/);
    if(!m) return;
    const d = parseInt(m[1], 10);
    if(d > getUnlockedDay() || !isDayOpenByDate(d)){
      document.documentElement.style.visibility = 'hidden';
      location.replace('index.html#jour' + d);
    }
  })();

  // ─── [COMMUN] Jour terminé : relire l'histoire sans rejouer ─
  // Quand le code final d'un jour est accepté (#codeReveal devient visible), le jour est noté
  // « terminé » sur l'appareil (localStorage lutyn_done_N). En rouvrant ce jour, un encadré
  // propose « Relire l'histoire » (tout l'épisode affiché, sans les jeux) ou « Rejouer les épreuves ».
  // Une page peut définir window.lutynReviewExtras() pour compléter l'affichage (carte, nom révélé…).
  const STORY_NOTES = '.header-reveal, .lloy-message, .reverse-note, .manual-note, .reread, .reveal, .recall';

  (function setupDoneDays(){
    const m = location.pathname.match(/jour(\d+)\.html$/);
    if(!m) return;
    const d = parseInt(m[1], 10);
    const KEY = 'lutyn_done_' + d;
    const codeReveal = document.getElementById('codeReveal');
    if(!codeReveal) return;

    // 1. Noter le jour comme terminé dès que le code final est accepté
    new MutationObserver(() => {
      if(codeReveal.classList.contains('visible')){ try { localStorage.setItem(KEY, '1'); } catch(e){} }
    }).observe(codeReveal, { attributes: true, attributeFilter: ['class'] });

    // 2. Jour déjà terminé : affichage par défaut en mode « Relire l'histoire »,
    //    avec un seul bouton « Refaire les épreuves » (recharge la page en mode jeu, une fois)
    let done = false;
    try { done = localStorage.getItem(KEY) === '1'; } catch(e){}
    if(!done) return;
    const REPLAY_KEY = 'lutyn_replay_' + d;
    let replay = false;
    try { replay = sessionStorage.getItem(REPLAY_KEY) === '1'; sessionStorage.removeItem(REPLAY_KEY); } catch(e){}
    if(replay) return;   // l'utilisateur a demandé à refaire les épreuves : page de jeu normale
    const anchor = document.querySelector('.content .narrative');
    if(!anchor) return;
    const banner = document.createElement('div');
    banner.className = 'done-banner';
    banner.innerHTML =
      '<div class="done-title">✔ Jour terminé — relecture</div>' +
      '<div class="done-text">Voici tout l\'épisode, à relire tranquillement.</div>' +
      '<div class="done-actions"><button class="validate-btn" id="replayBtn">↻ Refaire les épreuves</button></div>';
    anchor.parentNode.insertBefore(banner, anchor);
    document.getElementById('replayBtn').addEventListener('click', () => {
      try { sessionStorage.setItem(REPLAY_KEY, '1'); } catch(e){}
      location.reload();
    });
    // La page du jour définit ses fonctions (showFinal, lutynReviewExtras) après ce script : on attend la fin du chargement
    if(document.readyState === 'complete') enterReview();
    else window.addEventListener('load', enterReview);
  })();

  function enterReview(){
    document.body.classList.add('review-mode');
    missionSkip = true;
    const start = document.getElementById('startContainer');
    if(start) start.style.display = 'none';
    // Toutes les épreuves affichées comme réussies (seuls leurs titres restent visibles, cf. CSS)
    document.querySelectorAll('.step').forEach(s => s.classList.add('visible', 'done'));
    // Passages d'histoire révélés en cours de jeu
    document.querySelectorAll(STORY_NOTES).forEach(n => n.classList.add('visible'));
    // Fin de l'épisode : fragments, photo, code et conclusion
    if(typeof window.showFinal === 'function') window.showFinal();
    ['finalBlock', 'photoFrame', 'codeReveal'].forEach(id => { const el = document.getElementById(id); if(el) el.classList.add('visible'); });
    if(typeof window.lutynReviewExtras === 'function') window.lutynReviewExtras();
  }

  /* ══════════════════════════════════════════════════════════
     [ACTE I] — jours 1 à 8 — schéma du vaisseau
     Utilisé par jour1.html … jour8.html. Ne pas modifier pour
     les besoins d'un autre acte : créer une nouvelle fonction.
     ══════════════════════════════════════════════════════════ */

  // ─── [ACTE I] Schéma du vaisseau ─────────────────────────
  // activeZones : tableau parmi ['nav','pont','archives','vital','soute','propulsion','comm','alerte']
  //   + 'signalPing' (optionnel) pour l'animation de signal détecté sur l'antenne
  // caption : texte optionnel affiché sous le schéma (ou null)
  // containerId : id du conteneur (par défaut "shipDiagram")
  function renderShip(activeZones, caption, containerId = 'shipDiagram'){
    const container = document.getElementById(containerId);
    if(!container) return;
    const on = (key) => activeZones.includes(key) ? ' active' : '';

    const order = [
      { key:'nav',        x:60,  label:'NAVIGATION',  labelX:100 },
      { key:'pont',       x:140, label:'PONT',        labelX:180 },
      { key:'archives',   x:220, label:'ARCHIVES',    labelX:260 },
      { key:'vital',      x:300, label:'VITAL',       labelX:340 },
      { key:'soute',      x:380, label:'SOUTE',       labelX:420 },
      { key:'propulsion', x:460, label:'PROPULSION',  labelX:500 }
    ];

    let rects = order.map(z => `<rect x="${z.x}" y="50" width="80" height="60" class="zone-rect${on(z.key)}"/>`).join('');
    let labels = order.map(z => `<text x="${z.labelX}" y="128" class="zone-label${on(z.key)}">${z.label}</text>`).join('');

    const pingHtml = activeZones.includes('signalPing')
      ? `<circle cx="180" cy="18" r="4" class="signal-ping"/>`
      : '';

    const svg = `
      <svg viewBox="0 0 600 160" xmlns="http://www.w3.org/2000/svg">
        <path d="M60,50 L30,80 L60,110 Z" class="hull-static"/>
        ${rects}
        <path d="M540,58 L560,65 L540,72 Z" class="hull-static"/>
        <path d="M540,88 L560,95 L540,102 Z" class="hull-static"/>
        <line x1="180" y1="50" x2="180" y2="20" class="antenna-line${on('comm')}"/>
        <circle cx="180" cy="18" r="4" class="zone-rect${on('comm')}"/>
        ${pingHtml}
        <circle cx="340" cy="45" r="4" class="zone-rect${on('alerte')}"/>
        ${labels}
        <text x="180" y="14" class="zone-label${on('comm')}">COMM</text>
      </svg>`;

    container.innerHTML =
      `<div class="ship-diagram-title">Schéma du vaisseau — statut</div>` +
      svg +
      (caption ? `<div class="ship-diagram-caption">${caption}</div>` : '');
  }

  /* ══════════════════════════════════════════════════════════
     [ACTE II] — jours 9 à 16 — carte du trajet
     Utilisé par jour9.html … jour16.html. Indépendant de l'Acte I :
     aucune fonction ni classe CSS partagée avec renderShip
     (classes CSS préfixées "trip-map" / "map-").
     ══════════════════════════════════════════════════════════ */

  // ─── [ACTE II] Carte du trajet ───────────────────────────
  // reached : index de l'étape où se trouve le vaisseau (0 = départ … 8 = navette atteinte)
  //   Règle : le Jour N affiche reached = N - 9 (acquis de la veille) ;
  //   au Jour 16, après validation du code final, appeler renderMap(8, ...).
  // caption : texte optionnel sous la carte (ou null)
  // containerId : id du conteneur (par défaut "tripMap")
  const MAP_STEPS = ['Zone de dérive','Sortie de dérive','Ceinture d\'astéroïdes','Nuage de poussière','Relais abandonné','Station Hélix','Tempête ionique','Corridor gelé','Navette 2LOY'];
  const MAP_TOTAL_UA = 48; // distance fictive totale du trajet
  const MAP_ROUTE = [[40,110],[105,60],[170,100],[235,40],[300,90],[365,30],[430,80],[495,30],[560,65]]
    .map(p => [20 + p[0] * 0.62, 30 + p[1] * 1.15]); // route compressée à gauche, panneau à droite

  // Courbe lisse passant par les points (Catmull-Rom → Bézier), segments [from, to)
  function mapCurve(pts, from, to){
    let d = `M${pts[from][0]},${pts[from][1]}`;
    for(let i = from; i < to; i++){
      const p0 = pts[i-1] || pts[i], p1 = pts[i], p2 = pts[i+1], p3 = pts[i+2] || p2;
      const c1 = [p1[0] + (p2[0]-p0[0])/6, p1[1] + (p2[1]-p0[1])/6];
      const c2 = [p2[0] - (p3[0]-p1[0])/6, p2[1] - (p3[1]-p1[1])/6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }

  // targetName : nom affiché pour la destination (par défaut '2LOY' ; 'SIGNAL' tant qu'elle n'est pas identifiée)
  function renderMap(reached, caption, containerId = 'tripMap', targetName = '2LOY'){
    const targetFull = targetName === '2LOY' ? 'Navette 2LOY' : targetName;
    const container = document.getElementById(containerId);
    if(!container) return;
    const LAST = MAP_STEPS.length - 1;
    const r = Math.max(0, Math.min(LAST, reached));
    const pts = MAP_ROUTE;
    const pct = Math.round(r / LAST * 100);
    const remaining = Math.round(MAP_TOTAL_UA * (1 - r / LAST));

    let s = `<path class="map-route-todo" d="${mapCurve(pts, 0, LAST)}"/>`;
    if(r > 0) s += `<path class="map-route-done" d="${mapCurve(pts, 0, r)}"/>`;

    pts.forEach((p, i) => {
      if(i === LAST){
        s += `<circle cx="${p[0]}" cy="${p[1]}" r="5" class="map-ping"/><circle cx="${p[0]}" cy="${p[1]}" r="5" class="map-target"/>`;
      } else if(i !== r){
        s += `<circle cx="${p[0]}" cy="${p[1]}" r="5" class="map-node${i < r ? ' done' : ''}"/>`;
      }
      // Sur la route, seules l'étape actuelle et la destination sont nommées
      if(i === r || i === LAST){
        const cls = i === LAST ? (r === LAST ? 'here' : 'target') : 'here';
        const name = i === LAST ? targetName : MAP_STEPS[i];
        const above = i % 2 === 1;
        const anchor = i === 0 ? ' style="text-anchor:start"' : '';
        const x = i === 0 ? p[0] - 8 : p[0];
        s += `<text x="${x}" y="${above ? p[1]-14 : p[1]+22}" class="map-label ${cls}"${anchor}>${name}</text>`;
      }
    });

    // Vaisseau : flèche orientée vers l'étape suivante
    const a = pts[r], b = r < LAST ? pts[r+1] : pts[r-1];
    let ang = Math.atan2(b[1]-a[1], b[0]-a[0]) * 180 / Math.PI;
    if(r === LAST) ang += 180;
    s += `<g transform="translate(${a[0]},${a[1]}) rotate(${ang.toFixed(1)})"><path class="map-ship" d="M11,0 L-7,-7 L-3,0 L-7,7 Z"/></g>`;

    // Panneau de bord
    const px = 420;
    const current = r === LAST ? targetFull : MAP_STEPS[r];
    const next = r === LAST ? '—' : (r === LAST - 1 ? targetFull : '???');
    s += `<rect x="${px-14}" y="10" width="194" height="190" rx="4" class="map-panel"/>`;
    s += `<text x="${px}" y="34" class="map-hud">TRAJET PARCOURU</text>`;
    s += `<text x="${px}" y="62" class="map-hud big xl">${pct} %</text>`;
    s += `<rect x="${px}" y="72" width="166" height="6" rx="3" class="map-bar-bg"/>`;
    if(r > 0) s += `<rect x="${px}" y="72" width="${(166 * r / LAST).toFixed(1)}" height="6" rx="3" class="map-bar-fill"/>`;
    s += `<text x="${px}" y="102" class="map-hud">DISTANCE RESTANTE</text>`;
    s += `<text x="${px}" y="120" class="map-hud big">${remaining} UA</text>`;
    s += `<text x="${px}" y="146" class="map-hud">ÉTAPE ACTUELLE</text>`;
    s += `<text x="${px}" y="162" class="map-hud big sm">${current}</text>`;
    s += `<text x="${px}" y="180" class="map-hud">SUIVANTE : <tspan class="map-hud-value">${next}</tspan></text>`;

    container.innerHTML =
      `<div class="trip-map-title">Carte du trajet — navigation</div>` +
      `<svg viewBox="0 0 600 210" xmlns="http://www.w3.org/2000/svg">${s}</svg>` +
      (caption ? `<div class="trip-map-caption">${caption}</div>` : '');
  }

  /* ══════════════════════════════════════════════════════════
     [ACTE III] — jours 17 à 25 — vaisseau décoré
     Utilisé par jour17.html … jour25.html. Indépendant des Actes I
     et II : fonctions et classes CSS propres (préfixe "festive-").
     ══════════════════════════════════════════════════════════ */

  // ─── [ACTE III] Nom de la passagère ──────────────────────
  // Jamais écrit en clair dans les fichiers publiés : reconstitué à l'exécution
  // (signature + immatriculation développée, lue à l'envers — cf. Jour 16).
  const CREW_PILOT = 'ADNA', CREW_HULL = '2LOY';
  function crewName(){
    const full = CREW_PILOT + CREW_HULL.replace(/(\d)([A-Z])/g, (m, n, l) => l.repeat(parseInt(n, 10)));
    return full.split('').reverse().join('');
  }
  // Remplit automatiquement tous les <span class="yname"></span> de la page
  document.querySelectorAll('.yname').forEach(el => { el.textContent = crewName(); });

  // ─── [ACTE III] Photos des années (extension libre) ──────
  // <img data-photo="images/photo-jour17"> : essaie .PNG, .png, .jpg, .JPG, .jpeg ;
  // si aucun fichier n'existe, affiche le .photo-fallback du cadre.
  const PHOTO_EXTS = ['PNG', 'png', 'jpg', 'JPG', 'jpeg'];
  document.querySelectorAll('img[data-photo]').forEach(img => {
    let i = 0;
    img.addEventListener('error', () => {
      i++;
      if(i < PHOTO_EXTS.length){ img.src = img.dataset.photo + '.' + PHOTO_EXTS[i]; return; }
      img.style.display = 'none';
      const fb = img.closest('.photo-frame') && img.closest('.photo-frame').querySelector('.photo-fallback');
      if(fb) fb.style.display = 'block';
    });
    img.src = img.dataset.photo + '.' + PHOTO_EXTS[0];
  });

  // ─── [ACTE III] Vaisseau décoré ──────────────────────────
  // hung : nombre de photos-boules accrochées (0 à 9 ; une par année, une par jour)
  //   Règle : le Jour N affiche hung = N - 17 (acquis de la veille) ;
  //   après validation du code final du jour, appeler renderShipFestive(N - 16, ...).
  // caption : texte optionnel sous le schéma (ou null)
  // La 2LOY est toujours dessinée amarrée (du Jour 17 au Jour 25).
  // opts.grelot : true = grelot accroché à l'antenne ; opts.allLit : true = illumination complète (Jour 25)
  // opts.dark : true = vaisseau plongé dans le noir (panne du Jour 21)
  // opts.tenth : true = 10e boule « en route » (toute fin du Jour 25 uniquement)
  // containerId : id du conteneur (par défaut "festiveShip")
  const FESTIVE_SLOTS = 9;
  function renderShipFestive(hung, caption, opts = {}, containerId = 'festiveShip'){
    const container = document.getElementById(containerId);
    if(!container) return;
    const n = Math.max(0, Math.min(FESTIVE_SLOTS, hung));
    const lit = !!opts.allLit;
    let s = '';

    // Coque (même silhouette que le vaisseau de l'Acte I, dessinée avec ses propres classes)
    s += `<path d="M70,50 L40,80 L70,110 Z" class="festive-hull"/>`;
    s += `<rect x="70" y="50" width="480" height="60" rx="3" class="festive-hull"/>`;
    s += `<path d="M550,58 L570,65 L550,72 Z" class="festive-hull"/>`;
    s += `<path d="M550,88 L570,95 L550,102 Z" class="festive-hull"/>`;
    [150, 230, 310, 390, 470].forEach(x => { s += `<line x1="${x}" y1="54" x2="${x}" y2="106" class="festive-seam"/>`; });
    s += `<line x1="190" y1="50" x2="190" y2="22" class="festive-antenna"/>`;
    s += `<circle cx="190" cy="19" r="3.5" class="festive-antenna-tip"/>`;
    if(opts.grelot){
      s += `<g class="festive-grelot" transform="translate(190,30)"><path d="M-6,4 Q-6,-6 0,-6 Q6,-6 6,4 Z"/><circle cx="0" cy="6" r="1.8"/></g>`;
    }

    // Guirlande sur le dos du vaisseau : ses ampoules s'allument au rythme des photos accrochées
    const BULBS = 18;
    const litBulbs = lit ? BULBS : Math.round(n / FESTIVE_SLOTS * BULBS);
    let wire = 'M74,50';
    for(let i = 0; i < BULBS; i++){
      const x0 = 74 + i * 26.4, x1 = x0 + 26.4;
      wire += ` Q${(x0 + 13.2).toFixed(1)},60 ${x1.toFixed(1)},50`;
    }
    s += `<path d="${wire}" class="festive-wire"/>`;
    for(let i = 0; i < BULBS; i++){
      const x = 74 + i * 26.4 + 13.2;
      s += `<circle cx="${x.toFixed(1)}" cy="55" r="2.6" class="festive-bulb${i < litBulbs ? ' on' : ''}${lit ? ' twinkle' : ''}" style="animation-delay:${(i % 6) * 0.25}s"/>`;
    }

    // Photos-boules suspendues sous la coque, une par année (le chiffre = l'année).
    // Seules les boules accrochées (photos déjà découvertes et validées) s'ouvrent en grand au toucher.
    const R = 15;
    const photoFor = opts.photoFor || (i => 'images/photo-jour' + (17 + i));
    for(let i = 0; i < FESTIVE_SLOTS; i++){
      const x = 102 + i * 52, on = i < n;
      const y = 142 + (i % 2) * 10;
      s += `<line x1="${x}" y1="110" x2="${x}" y2="${y - R}" class="festive-string${on ? ' on' : ''}"/>`;
      const ball = `<circle cx="${x}" cy="${y}" r="${R}" class="festive-bauble${on ? ' on' : ''}${lit ? ' glow' : ''}"/>` +
                   `<text x="${x}" y="${y + 4}" class="festive-year${on ? ' on' : ''}">${i + 1}</text>`;
      s += on ? `<g class="festive-bauble-hit" data-year="${i + 1}" data-photo="${photoFor(i)}">${ball}</g>` : ball;
    }

    // 10e boule « Année 10 — en route » : uniquement à la toute fin du Jour 25 (opts.tenth)
    if(opts.tenth){
      const x = 102 + FESTIVE_SLOTS * 52, y = 142;
      s += `<line x1="${x}" y1="104" x2="${x}" y2="${y - R}" class="festive-string tenth"/>`;
      s += `<circle cx="${x}" cy="${y}" r="${R}" class="festive-bauble tenth"/>`;
      s += `<text x="${x}" y="${y + 4}" class="festive-year tenth">10</text>`;
      s += `<text x="${x + 22}" y="${y + 4}" class="festive-tenth-label">EN ROUTE</text>`;
    }

    // La 2LOY
    // La 2LOY fait partie du voyage : toujours dessinée amarrée au flanc du vaisseau
    const shuttleAt = 598;
    {
      s += `<rect x="568" y="74" width="10" height="12" class="festive-dock"/>`;
      s += `<g transform="translate(${shuttleAt},80)"><path d="M-22,-9 Q-22,-13 -16,-13 L14,-13 Q22,-13 22,0 Q22,13 14,13 L-16,13 Q-22,13 -22,9 Z" class="festive-shuttle"/>` +
           `<circle cx="10" cy="-3" r="3" class="festive-shuttle-light"/></g>`;
      s += `<text x="${shuttleAt}" y="108" class="festive-shuttle-label">2LOY</text>`;
    }

    s += `<text x="665" y="22" text-anchor="end" class="festive-hud">PHOTOS ACCROCHÉES : <tspan class="festive-hud-value">${n} / ${FESTIVE_SLOTS}</tspan></text>`;

    container.innerHTML =
      `<div class="festive-title">Vaisseau — décorations de bord</div>` +
      `<svg viewBox="0 0 680 172" xmlns="http://www.w3.org/2000/svg">${s}</svg>` +
      (n > 0 ? `<div class="festive-hint">Touche une boule accrochée pour revoir sa photo.</div>` : '') +
      (caption ? `<div class="festive-caption">${caption}</div>` : '');
    container.classList.toggle('dark', !!opts.dark);
    container.querySelectorAll('.festive-bauble-hit').forEach(g => {
      g.addEventListener('click', () => openFestivePhoto(g.dataset.photo, parseInt(g.dataset.year, 10)));
    });
  }

  // Légendes des photos par année (fournies par l'autrice au fur et à mesure)
  const YEAR_CAPTIONS = {};

  // Visionneuse plein écran : essaie .PNG, .png, .jpg… ; fermeture en touchant n'importe où
  function openFestivePhoto(base, year){
    let box = document.getElementById('festiveLightbox');
    if(!box){
      box = document.createElement('div');
      box.id = 'festiveLightbox';
      box.className = 'festive-lightbox';
      box.addEventListener('click', () => box.classList.remove('open'));
      document.body.appendChild(box);
    }
    box.innerHTML = `<div class="festive-lightbox-inner"><div class="festive-lightbox-year">Année ${year}</div>` +
      `<img alt="Année ${year}">` +
      `<div class="festive-lightbox-caption">${YEAR_CAPTIONS[year] || ''}</div>` +
      `<div class="festive-lightbox-close">Toucher pour fermer</div></div>`;
    const img = box.querySelector('img');
    let k = 0;
    img.addEventListener('error', () => {
      k++;
      if(k < PHOTO_EXTS.length) img.src = base + '.' + PHOTO_EXTS[k];
      else img.replaceWith(Object.assign(document.createElement('div'), { className:'festive-lightbox-missing', textContent:'Photo indisponible.' }));
    });
    img.src = base + '.' + PHOTO_EXTS[0];
    box.classList.add('open');
  }

  return {
    // [COMMUN]
    initSnow, revealStep, scrollToEl, typeMission, startMission,
    DATE_LOCK, isTestMode, dateLockActive, isDayOpenByDate, openDateLabel, toggleTestModeIfSecret,
    // [ACTE I]
    renderShip,
    // [ACTE II]
    renderMap,
    // [ACTE III]
    crewName, renderShipFestive
  };
})();

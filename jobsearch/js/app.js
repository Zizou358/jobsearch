// ============================================
//   CONFIG
// ============================================
const API = {
  auth:    'php/auth.php',
  offres:  'php/offres.php',
  cand:    'php/candidatures.php',
  msg:     'php/messages.php',
  profil:  'php/profil.php',
  admin:   'php/admin.php',
};

let USER = null;

// ============================================
//   UTILITAIRES
// ============================================
async function api(url, params={}, method='GET') {
  try {
    const opts = { method, credentials:'same-origin' };
    if (method === 'POST') {
      opts.headers = {'Content-Type':'application/json'};
      opts.body = JSON.stringify(params);
    } else if (Object.keys(params).length) {
      url += '?' + new URLSearchParams(params);
    }
    const res = await fetch(url, opts);
    return await res.json();
  } catch(e) { toast('Erreur réseau','error'); return {error:e.message}; }
}

function toast(msg, type='info', ms=3500) {
  let c = document.getElementById('toast-cnt');
  if (!c) { c=document.createElement('div'); c.id='toast-cnt'; c.className='toast-container'; document.body.appendChild(c); }
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(()=>t.remove(), ms);
}

function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function fdate(s){ if(!s)return''; const d=new Date(s),now=new Date(),diff=Math.floor((now-d)/86400000); if(diff===0)return'Aujourd\'hui'; if(diff===1)return'Hier'; if(diff<7)return`Il y a ${diff}j`; return d.toLocaleDateString('fr-FR',{day:'2-digit',month:'short'}); }
function fsal(min,max){ if(!min&&!max)return'Non précisé'; if(!max)return`${Math.round(min/1000)}k+ FCFA`; return`${Math.round(min/1000)}k–${Math.round(max/1000)}k FCFA`; }
function initials(n,p){ return((p?.[0]||'')+(n?.[0]||'')).toUpperCase(); }

function contractBadge(t){
  const m={CDI:'b-green',CDD:'b-blue',Stage:'b-orange',Freelance:'b-purple',Alternance:'b-gray'};
  return `<span class="badge ${m[t]||'b-gray'}">${t}</span>`;
}
function statutBadge(s){
  const m={envoyee:['b-gray','Envoyée'],vue:['b-blue','Vue'],retenue:['b-green','Retenue'],refusee:['b-red','Refusée'],active:['b-green','Active'],fermee:['b-gray','Fermée'],archivee:['b-red','Archivée']};
  const[c,l]=m[s]||['b-gray',s]; return`<span class="badge ${c}">${l}</span>`;
}

function openModal(id){ const e=document.getElementById(id); if(e)e.style.display='flex'; }
function closeModal(id){ const e=document.getElementById(id); if(e)e.style.display='none'; }

function showPage(id) {
  document.querySelectorAll('.page').forEach(p=>p.style.display='none');
  const p = document.getElementById('page-'+id);
  if(p) p.style.display='block';
  const fns = {
    home:                  loadHomeOffres,
    offres:                loadOffres,
    'dash-candidat':       loadDashCandidат,
    'dash-recruteur':      loadDashRecruteur,
    'mes-offres':          loadMesOffres,
    'cands-recues':        loadCandsRecues,
    messages:              loadMessages,
    profil:                loadProfil,
    admin:                 loadAdmin,
    notifications:         loadNotifications,
  };
  if(fns[id]) fns[id]();
}

// ============================================
//   AUTH
// ============================================
async function checkAuth() {
  const r = await api(API.auth, {action:'me'});
  if(r.success){ USER=r.user; updateNav(); pollUnread(); }
  return r.success;
}

function updateNav() {
  const nl = document.getElementById('nav-links');
  if(!nl||!USER) return;
  const byRole = {
    candidat:`
      <a href="#" onclick="showPage('offres')">🔍 <span>Offres</span></a>
      <a href="#" onclick="showPage('dash-candidat')">👤 <span>Mon espace</span></a>
      <a href="#" onclick="showPage('messages')" style="position:relative">✉ <span>Messages</span><span class="badge-dot" id="msg-dot" style="display:none;position:absolute"></span></a>
      <a href="#" onclick="showPage('profil')">⚙ <span>Profil</span></a>`,
    recruteur:`
      <a href="#" onclick="showPage('dash-recruteur')">📊 <span>Dashboard</span></a>
      <a href="#" onclick="showPage('mes-offres')">📝 <span>Mes offres</span></a>
      <a href="#" onclick="showPage('cands-recues')">👥 <span>Candidatures</span></a>
      <a href="#" onclick="showPage('messages')">✉ <span>Messages</span></a>
      <a href="#" onclick="showPage('profil')">⚙ <span>Profil</span></a>`,
    administrateur:`
      <a href="#" onclick="showPage('admin')">⚙ <span>Administration</span></a>`,
  };
  nl.innerHTML = (byRole[USER.role]||'') +
    `<a href="#" onclick="logout()" class="btn btn-outline btn-sm" style="margin-left:8px">Déconnexion</a>`;
  const av = document.getElementById('sidebar-avatar');
  const sn = document.getElementById('sidebar-name');
  if(av) av.textContent = initials(USER.nom, USER.prenom);
  if(sn) sn.textContent = USER.prenom+' '+USER.nom;
}

async function login(email, password) {
  const r = await api(API.auth, {action:'login',email,password}, 'POST');
  if(r.success){
    USER = r.user; updateNav(); closeModal('modal-login');
    toast(`Bienvenue ${USER.prenom} !`, 'success');
    if(USER.role==='candidat')       showPage('dash-candidat');
    else if(USER.role==='recruteur') showPage('dash-recruteur');
    else                             showPage('admin');
    pollUnread();
  } else toast(r.error||'Identifiants incorrects','error');
}

async function register(data) {
  const r = await api(API.auth, {action:'register',...data}, 'POST');
  if(r.success){ toast('Compte créé ! Connectez-vous.','success'); closeModal('modal-register'); openModal('modal-login'); }
  else toast(r.error||'Erreur inscription','error');
}

async function logout() {
  await api(API.auth, {action:'logout'}, 'POST');
  USER=null; showPage('home');
  const nl=document.getElementById('nav-links');
  if(nl) nl.innerHTML=`
    <a href="#" onclick="openModal('modal-login')" class="btn btn-outline btn-sm">Connexion</a>
    <a href="#" onclick="openModal('modal-register')" class="btn btn-primary btn-sm">S'inscrire</a>`;
  toast('Déconnecté','info');
}

// ============================================
//   PAGE HOME
// ============================================
async function loadHomeOffres() {
  const r = await api(API.offres, {action:'list'});
  const el = document.getElementById('home-offres');
  if(!el) return;
  if(!Array.isArray(r)||!r.length){
    el.innerHTML=`<div class="empty"><div class="empty-icon">🔍</div><h3>Aucune offre pour le moment</h3></div>`;
    return;
  }
  el.innerHTML = r.slice(0,6).map(renderCard).join('');
}

// ============================================
//   PAGE OFFRES
// ============================================
async function loadOffres() {
  const q   = document.getElementById('fq')?.value   || '';
  const loc = document.getElementById('floc')?.value || '';
  const ct  = document.getElementById('fct')?.value  || '';
  const el  = document.getElementById('offres-list');
  if(el) el.innerHTML = '<div class="spinner"></div>';
  const r = await api(API.offres, {action:'list', q, loc, contrat:ct});
  if(!el) return;
  if(!Array.isArray(r)||!r.length){
    el.innerHTML=`<div class="empty"><div class="empty-icon">😕</div><h3>Aucune offre trouvée</h3><p>Essayez d'autres critères</p></div>`;
    return;
  }
  el.innerHTML = r.map(renderCard).join('');
}

function renderCard(o) {
  return `<div class="offre-card" onclick="detailOffre(${o.id})">
    <div class="card-header">
      <div class="co-logo">${(o.entreprise||'?')[0]}</div>
      <div><h3>${esc(o.titre)}</h3><div style="font-size:.85rem;color:var(--text2)">🏢 ${esc(o.entreprise)}</div></div>
    </div>
    <div class="card-meta">
      <span class="meta-it">📍 ${esc(o.localisation||'N/A')}</span>
      <span class="meta-it">💰 ${fsal(o.salaire_min,o.salaire_max)}</span>
    </div>
    <div class="card-footer">
      ${contractBadge(o.type_contrat)}
      <span style="font-size:.8rem;color:var(--text3)">${fdate(o.date_publication)}</span>
    </div>
  </div>`;
}

async function detailOffre(id) {
  const r = await api(API.offres, {action:'detail', id});
  if(r.error) return toast(r.error,'error');
  const b = document.getElementById('modal-offre-body');
  if(!b) return;
  b.innerHTML=`
    <div style="display:flex;gap:16px;margin-bottom:20px">
      <div class="co-logo" style="width:60px;height:60px;font-size:1.4rem">${(r.entreprise||'?')[0]}</div>
      <div>
        <h2 style="margin-bottom:4px">${esc(r.titre)}</h2>
        <p>${esc(r.entreprise)} · ${esc(r.localisation||'')}</p>
        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
          ${contractBadge(r.type_contrat)}
          <span class="badge b-gray">💰 ${fsal(r.salaire_min,r.salaire_max)}</span>
          <span class="badge b-gray">👁 ${r.vues} vue(s)</span>
        </div>
      </div>
    </div>
    <div class="section-card" style="margin-bottom:12px">
      <h3>Description</h3>
      <p style="white-space:pre-line">${esc(r.description)}</p>
    </div>
    ${r.competences?`<div style="margin-bottom:16px"><h3 style="margin-bottom:8px">Compétences</h3>
      <div style="display:flex;flex-wrap:wrap;gap:6px">${r.competences.split(',').map(c=>`<span class="badge b-blue">${esc(c.trim())}</span>`).join('')}</div></div>`:''}
    <div style="display:flex;gap:8px;justify-content:flex-end;padding-top:16px;border-top:1px solid var(--border)">
      ${USER?.role==='candidat'?`<button class="btn btn-primary" onclick="openPostuler(${r.id})">📩 Postuler</button>`
        :!USER?`<button class="btn btn-primary" onclick="openModal('modal-login')">Se connecter pour postuler</button>`:''}
      <button class="btn btn-outline" onclick="closeModal('modal-offre')">Fermer</button>
    </div>`;
  openModal('modal-offre');
}

function openPostuler(id) {
  closeModal('modal-offre');
  const b = document.getElementById('modal-postuler-body');
  if(!b) return;
  b.innerHTML=`
    <input type="hidden" id="postuler-oid" value="${id}">
    <div class="form-group">
      <label>Lettre de motivation</label>
      <textarea class="form-control" id="postuler-lettre" style="min-height:180px" placeholder="Présentez-vous..."></textarea>
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
      <button class="btn btn-outline" onclick="closeModal('modal-postuler')">Annuler</button>
      <button class="btn btn-primary" onclick="submitPostuler()">📩 Envoyer</button>
    </div>`;
  openModal('modal-postuler');
}

async function submitPostuler() {
  const oid    = document.getElementById('postuler-oid')?.value;
  const lettre = document.getElementById('postuler-lettre')?.value;
  const r = await api(API.cand, {action:'postuler', offre_id:oid, lettre_motiv:lettre}, 'POST');
  if(r.success){ closeModal('modal-postuler'); toast('Candidature envoyée !','success'); }
  else toast(r.error||'Erreur','error');
}

// ============================================
//   DASHBOARD CANDIDAT
// ============================================
async function loadDashCandidат() {
  if(!USER) return;
  const r = await api(API.cand, {action:'mes_candidatures'});
  const total    = Array.isArray(r)?r.length:0;
  const retenues = Array.isArray(r)?r.filter(c=>c.statut==='retenue').length:0;
  const attente  = Array.isArray(r)?r.filter(c=>c.statut==='envoyee').length:0;
  const refusees = Array.isArray(r)?r.filter(c=>c.statut==='refusee').length:0;

  ['stat-total','stat-ret','stat-att','stat-ref'].forEach((id,i)=>{
    const el=document.getElementById(id);
    if(el) el.textContent=[total,retenues,attente,refusees][i];
  });

  const tb = document.getElementById('cand-table');
  if(!tb) return;
  if(!Array.isArray(r)||!r.length){
    tb.innerHTML=`<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text3)">
      Aucune candidature. <a href="#" onclick="showPage('offres')">Parcourir les offres</a></td></tr>`;
    return;
  }
  tb.innerHTML = r.map(c=>`<tr>
    <td><strong>${esc(c.offre_titre)}</strong></td>
    <td>${esc(c.entreprise)}</td>
    <td>${contractBadge(c.type_contrat)}</td>
    <td>${fdate(c.date_depot)}</td>
    <td>${statutBadge(c.statut)}</td>
  </tr>`).join('');
}

// ============================================
//   DASHBOARD RECRUTEUR
// ============================================
async function loadDashRecruteur() {
  const ro = await api(API.offres, {action:'mes_offres'});
  const rc = await api(API.cand,   {action:'recues'});
  const nb_offres = Array.isArray(ro)?ro.length:0;
  const nb_cands  = Array.isArray(rc)?rc.length:0;
  const nb_ret    = Array.isArray(rc)?rc.filter(c=>c.statut==='retenue').length:0;
  ['drec-offres','drec-cands','drec-ret'].forEach((id,i)=>{
    const el=document.getElementById(id);
    if(el) el.textContent=[nb_offres,nb_cands,nb_ret][i];
  });
  await loadMesOffres();
}

async function loadMesOffres() {
  const r = await api(API.offres, {action:'mes_offres'});
  const tb = document.getElementById('mo-table');
  if(!tb) return;
  if(!Array.isArray(r)||!r.length){
    tb.innerHTML=`<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text3)">
      Aucune offre. <a href="#" onclick="openModal('modal-new-offre')">Créer une offre</a></td></tr>`;
    return;
  }
  tb.innerHTML = r.map(o=>`<tr>
    <td><strong>${esc(o.titre)}</strong></td>
    <td>${esc(o.localisation||'—')}</td>
    <td>${statutBadge(o.statut)}</td>
    <td><strong>${o.nb_cand}</strong></td>
    <td>
      <button class="btn btn-outline btn-sm" onclick="showPage('cands-recues');filterCandsByOffre(${o.id})">Voir</button>
      <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deleteOffre(${o.id})">Suppr.</button>
    </td>
  </tr>`).join('');
}

async function loadCandsRecues() {
  const r = await api(API.cand, {action:'recues'});
  const tb = document.getElementById('cr-table');
  if(!tb) return;
  if(!Array.isArray(r)||!r.length){
    tb.innerHTML=`<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--text3)">Aucune candidature reçue</td></tr>`;
    return;
  }
  tb.innerHTML = r.map(c=>`<tr>
    <td>
      <div style="display:flex;align-items:center;gap:10px">
        <div style="width:36px;height:36px;border-radius:50%;background:var(--primary-l);display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--primary);font-size:.85rem">${initials(c.nom,c.prenom)}</div>
        <div><strong>${esc(c.prenom)} ${esc(c.nom)}</strong><br><small style="color:var(--text2)">${esc(c.email)}</small></div>
      </div>
    </td>
    <td>${esc(c.offre_titre)}</td>
    <td>${esc(c.titre_profil||'—')}</td>
    <td>${fdate(c.date_depot)}</td>
    <td>${statutBadge(c.statut)}</td>
    <td>
      <select class="form-control" style="padding:4px 8px;font-size:.82rem;width:auto" onchange="changerStatut(${c.id},this.value)">
        <option value="envoyee"  ${c.statut==='envoyee' ?'selected':''}>Envoyée</option>
        <option value="vue"      ${c.statut==='vue'     ?'selected':''}>Vue</option>
        <option value="retenue"  ${c.statut==='retenue' ?'selected':''}>Retenue</option>
        <option value="refusee"  ${c.statut==='refusee' ?'selected':''}>Refusée</option>
      </select>
    </td>
  </tr>`).join('');
}

async function changerStatut(id, statut) {
  const r = await api(API.cand, {action:'statut', id, statut}, 'POST');
  if(r.success) toast('Statut mis à jour','success');
  else toast(r.error||'Erreur','error');
}

async function createOffre(data) {
  const r = await api(API.offres, {action:'create',...data}, 'POST');
  if(r.success){ closeModal('modal-new-offre'); toast('Offre publiée !','success'); loadMesOffres(); }
  else toast(r.error||'Erreur','error');
}

async function deleteOffre(id) {
  if(!confirm('Archiver cette offre ?')) return;
  const r = await api(API.offres, {action:'delete', id});
  if(r.success){ toast('Offre archivée','info'); loadMesOffres(); }
  else toast(r.error||'Erreur','error');
}

function filterCandsByOffre(id){ /* filtrage optionnel */ }

// ============================================
//   MESSAGERIE
// ============================================
async function loadMessages() {
  const r = await api(API.msg, {action:'inbox'});
  const el = document.getElementById('msg-list');
  if(!el) return;
  if(!Array.isArray(r)||!r.length){
    el.innerHTML=`<div style="padding:24px;text-align:center;color:var(--text3)">Boîte vide</div>`;
    return;
  }
  el.innerHTML = r.map(m=>`
    <div class="msg-item ${m.lu?'':'unread'}" onclick="showMsg(${m.id},this)" id="mi-${m.id}">
      <div style="display:flex;justify-content:space-between">
        <strong class="msg-sub" style="font-size:.9rem">${esc(m.exp_prenom)} ${esc(m.exp_nom)}</strong>
        <span style="font-size:.78rem;color:var(--text3)">${fdate(m.date_envoi)}</span>
      </div>
      <div style="font-size:.82rem;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.sujet||m.contenu)}</div>
    </div>`).join('');
}

let _inbox = [];
async function showMsg(id, el) {
  document.querySelectorAll('.msg-item').forEach(i=>i.classList.remove('active'));
  el.classList.add('active'); el.classList.remove('unread');
  await api(API.msg, {action:'marquer_lu', id});

  if(!_inbox.length){ const r=await api(API.msg,{action:'inbox'}); _inbox=Array.isArray(r)?r:[]; }
  const m = _inbox.find(x=>x.id==id);
  if(!m) return;
  const p = document.getElementById('msg-pane');
  if(!p) return;
  p.innerHTML=`
    <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--border)">
      <h3>${esc(m.sujet||'Sans objet')}</h3>
      <p style="font-size:.85rem">De : <strong>${esc(m.exp_prenom)} ${esc(m.exp_nom)}</strong> · ${fdate(m.date_envoi)}</p>
    </div>
    <div class="msg-bubble">${esc(m.contenu)}</div>
    <div style="margin-top:16px">
      <button class="btn btn-outline btn-sm" onclick="openReply(${m.expediteur_id},'${esc(m.exp_prenom)} ${esc(m.exp_nom)}')">↩ Répondre</button>
    </div>`;
}

function openReply(destId, nom) {
  const b = document.getElementById('modal-msg-body');
  if(!b) return;
  b.innerHTML=`
    <p style="margin-bottom:12px">À : <strong>${esc(nom)}</strong></p>
    <input type="hidden" id="msg-dest" value="${destId}">
    <div class="form-stack">
      <div class="form-group"><label>Sujet</label><input type="text" class="form-control" id="msg-suj" placeholder="Re : ..."></div>
      <div class="form-group"><label>Message</label><textarea class="form-control" id="msg-cont" style="min-height:140px"></textarea></div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-outline" onclick="closeModal('modal-msg')">Annuler</button>
        <button class="btn btn-primary" onclick="sendMsg()">✉ Envoyer</button>
      </div>
    </div>`;
  openModal('modal-msg');
}

async function sendMsg() {
  const dest = document.getElementById('msg-dest')?.value;
  const suj  = document.getElementById('msg-suj')?.value;
  const cont = document.getElementById('msg-cont')?.value;
  if(!cont) return toast('Message vide','error');
  const r = await api(API.msg, {action:'envoyer', destinataire_id:dest, sujet:suj, contenu:cont}, 'POST');
  if(r.success){ closeModal('modal-msg'); toast('Message envoyé !','success'); _inbox=[]; loadMessages(); }
  else toast(r.error||'Erreur','error');
}

// ============================================
//   PROFIL
// ============================================
async function loadProfil() {
  const r = await api(API.profil, {action:'get'});
  if(r.error) return toast(r.error,'error');
  const el = document.getElementById('profil-content');
  if(!el) return;

  const p = r.profil || {};
  if(r.role === 'candidat') {
    el.innerHTML = `
      <div class="profil-header">
        <div class="profil-avatar">${initials(r.nom,r.prenom)}</div>
        <div>
          <h2>${esc(r.prenom)} ${esc(r.nom)}</h2>
          <p>${esc(p.titre_profil||'Aucun titre')}</p>
          <p style="font-size:.85rem">📧 ${esc(r.email)} · 📞 ${esc(r.telephone||'N/A')}</p>
        </div>
      </div>
      <div class="section-card">
        <h3>Modifier mon profil</h3>
        <form onsubmit="saveProfil(event)" class="form-stack">
          <div class="form-row">
            <div class="form-group"><label>Prénom</label><input class="form-control" id="pf-prenom" value="${esc(r.prenom)}"></div>
            <div class="form-group"><label>Nom</label><input class="form-control" id="pf-nom" value="${esc(r.nom)}"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Téléphone</label><input class="form-control" id="pf-tel" value="${esc(r.telephone||'')}"></div>
            <div class="form-group"><label>Titre professionnel</label><input class="form-control" id="pf-titre" value="${esc(p.titre_profil||'')}"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Localisation</label><input class="form-control" id="pf-loc" value="${esc(p.localisation||'')}"></div>
            <div class="form-group"><label>Disponibilité</label><input type="date" class="form-control" id="pf-dispo" value="${esc(p.disponibilite||'')}"></div>
          </div>
          <div class="form-group"><label>Compétences (séparées par des virgules)</label><input class="form-control" id="pf-comp" value="${esc(p.competences||'')}"></div>
          <div class="form-group"><label>Expérience</label><textarea class="form-control" id="pf-exp">${esc(p.experience||'')}</textarea></div>
          <div class="form-group"><label>Formation</label><textarea class="form-control" id="pf-form">${esc(p.formation||'')}</textarea></div>
          <div class="form-group"><label>Salaire souhaité (FCFA/mois)</label><input type="number" class="form-control" id="pf-sal" value="${p.salaire_souhaite||''}"></div>
          <button type="submit" class="btn btn-primary">💾 Enregistrer</button>
        </form>
      </div>
      <div class="section-card">
        <h3>Changer le mot de passe</h3>
        <form onsubmit="changePwd(event)" class="form-stack">
          <div class="form-group"><label>Ancien mot de passe</label><input type="password" class="form-control" id="pw-old"></div>
          <div class="form-group"><label>Nouveau mot de passe</label><input type="password" class="form-control" id="pw-new"></div>
          <button type="submit" class="btn btn-outline">🔒 Changer</button>
        </form>
      </div>`;
  } else if(r.role === 'recruteur') {
    el.innerHTML = `
      <div class="profil-header">
        <div class="profil-avatar">${initials(r.nom,r.prenom)}</div>
        <div>
          <h2>${esc(r.prenom)} ${esc(r.nom)}</h2>
          <p>🏢 ${esc(p.entreprise||'')}</p>
          <p style="font-size:.85rem">📧 ${esc(r.email)}</p>
        </div>
      </div>
      <div class="section-card">
        <h3>Modifier l'entreprise</h3>
        <form onsubmit="saveProfilRec(event)" class="form-stack">
          <div class="form-row">
            <div class="form-group"><label>Prénom</label><input class="form-control" id="pf-prenom" value="${esc(r.prenom)}"></div>
            <div class="form-group"><label>Nom</label><input class="form-control" id="pf-nom" value="${esc(r.nom)}"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Téléphone</label><input class="form-control" id="pf-tel" value="${esc(r.telephone||'')}"></div>
            <div class="form-group"><label>Entreprise</label><input class="form-control" id="pf-ent" value="${esc(p.entreprise||'')}"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Secteur</label><input class="form-control" id="pf-sec" value="${esc(p.secteur||'')}"></div>
            <div class="form-group"><label>Site web</label><input class="form-control" id="pf-web" value="${esc(p.site_web||'')}"></div>
          </div>
          <div class="form-group"><label>Adresse</label><input class="form-control" id="pf-adr" value="${esc(p.adresse||'')}"></div>
          <div class="form-group"><label>Description</label><textarea class="form-control" id="pf-desc">${esc(p.description||'')}</textarea></div>
          <button type="submit" class="btn btn-primary">💾 Enregistrer</button>
        </form>
      </div>
      <div class="section-card">
        <h3>Changer le mot de passe</h3>
        <form onsubmit="changePwd(event)" class="form-stack">
          <div class="form-group"><label>Ancien</label><input type="password" class="form-control" id="pw-old"></div>
          <div class="form-group"><label>Nouveau</label><input type="password" class="form-control" id="pw-new"></div>
          <button type="submit" class="btn btn-outline">🔒 Changer</button>
        </form>
      </div>`;
  }
}

async function saveProfil(e) {
  e.preventDefault();
  const r = await api(API.profil, {
    action:'update_candidat',
    nom: document.getElementById('pf-nom')?.value,
    prenom: document.getElementById('pf-prenom')?.value,
    telephone: document.getElementById('pf-tel')?.value,
    titre_profil: document.getElementById('pf-titre')?.value,
    localisation: document.getElementById('pf-loc')?.value,
    disponibilite: document.getElementById('pf-dispo')?.value,
    competences: document.getElementById('pf-comp')?.value,
    experience: document.getElementById('pf-exp')?.value,
    formation: document.getElementById('pf-form')?.value,
    salaire_souhaite: document.getElementById('pf-sal')?.value,
  }, 'POST');
  if(r.success) toast('Profil mis à jour !','success');
  else toast(r.error||'Erreur','error');
}

async function saveProfilRec(e) {
  e.preventDefault();
  const r = await api(API.profil, {
    action:'update_recruteur',
    nom: document.getElementById('pf-nom')?.value,
    prenom: document.getElementById('pf-prenom')?.value,
    telephone: document.getElementById('pf-tel')?.value,
    entreprise: document.getElementById('pf-ent')?.value,
    secteur: document.getElementById('pf-sec')?.value,
    site_web: document.getElementById('pf-web')?.value,
    adresse: document.getElementById('pf-adr')?.value,
    description: document.getElementById('pf-desc')?.value,
  }, 'POST');
  if(r.success) toast('Profil mis à jour !','success');
  else toast(r.error||'Erreur','error');
}

async function changePwd(e) {
  e.preventDefault();
  const r = await api(API.profil, {
    action:'change_password',
    ancien: document.getElementById('pw-old')?.value,
    nouveau: document.getElementById('pw-new')?.value,
  }, 'POST');
  if(r.success) toast('Mot de passe changé !','success');
  else toast(r.error||'Erreur','error');
}

// ============================================
//   NOTIFICATIONS
// ============================================
async function loadNotifications() {
  const r = await api(API.msg, {action:'notifications'});
  await api(API.msg, {action:'notif_lu'});
  const el = document.getElementById('notif-list');
  if(!el) return;
  if(!Array.isArray(r)||!r.length){
    el.innerHTML=`<div class="empty"><div class="empty-icon">🔔</div><h3>Aucune notification</h3></div>`;
    return;
  }
  el.innerHTML = r.map(n=>`
    <div class="notif-item ${n.lu?'':'unread'}">
      <div class="notif-text">${esc(n.message)}</div>
      <div class="notif-time">${fdate(n.date_creation)}</div>
    </div>`).join('');
}

async function pollUnread() {
  if(!USER) return;
  const r = await api(API.msg, {action:'unread_count'});
  const dot = document.getElementById('msg-dot');
  if(dot) dot.style.display = r.messages>0?'block':'none';
  setTimeout(pollUnread, 30000);
}

// ============================================
//   ADMINISTRATION
// ============================================
async function loadAdmin() {
  const stats = await api(API.admin, {action:'stats'});
  ['adm-users','adm-cands','adm-recs','adm-offres','adm-canditure','adm-msgs'].forEach((id,i)=>{
    const el=document.getElementById(id);
    const vals=[stats.users,stats.candidats,stats.recruteurs,stats.offres,stats.candidatures,stats.messages];
    if(el) el.textContent=vals[i]||0;
  });
  loadAdminUsers();
}

async function loadAdminUsers(role='') {
  const r = await api(API.admin, {action:'users', role});
  const tb = document.getElementById('adm-users-table');
  if(!tb) return;
  if(!Array.isArray(r)||!r.length){
    tb.innerHTML='<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text3)">Aucun utilisateur</td></tr>';
    return;
  }
  tb.innerHTML = r.map(u=>`<tr>
    <td>${esc(u.prenom)} ${esc(u.nom)}</td>
    <td>${esc(u.email)}</td>
    <td>${contractBadge(u.role)}</td>
    <td>${fdate(u.created_at)}</td>
    <td><span class="badge ${u.actif?'b-green':'b-red'}">${u.actif?'Actif':'Inactif'}</span></td>
    <td>
      <button class="btn btn-outline btn-sm" onclick="toggleUser(${u.id})">${u.actif?'Désactiver':'Activer'}</button>
      <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="deleteUser(${u.id})">Suppr.</button>
    </td>
  </tr>`).join('');
}

async function loadAdminOffres() {
  const r = await api(API.admin, {action:'offres'});
  const tb = document.getElementById('adm-offres-table');
  if(!tb) return;
  tb.innerHTML = Array.isArray(r)&&r.length ? r.map(o=>`<tr>
    <td><strong>${esc(o.titre)}</strong></td>
    <td>${esc(o.entreprise)}</td>
    <td>${esc(o.localisation||'—')}</td>
    <td>${statutBadge(o.statut)}</td>
    <td>
      <select class="form-control" style="padding:4px 8px;font-size:.82rem;width:auto" onchange="toggleOffreAdmin(${o.id},this.value)">
        <option value="active"   ${o.statut==='active'  ?'selected':''}>Active</option>
        <option value="fermee"   ${o.statut==='fermee'  ?'selected':''}>Fermée</option>
        <option value="archivee" ${o.statut==='archivee'?'selected':''}>Archivée</option>
      </select>
    </td>
  </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--text3)">Aucune offre</td></tr>';
}

async function toggleUser(id) {
  const r = await api(API.admin, {action:'toggle_user', id}, 'POST');
  if(r.success){ toast('Statut modifié','success'); loadAdminUsers(); }
  else toast(r.error||'Erreur','error');
}

async function deleteUser(id) {
  if(!confirm('Supprimer cet utilisateur ?')) return;
  const r = await api(API.admin, {action:'delete_user', id});
  if(r.success){ toast('Utilisateur supprimé','info'); loadAdminUsers(); }
  else toast(r.error||'Erreur','error');
}

async function toggleOffreAdmin(id, statut) {
  const r = await api(API.admin, {action:'toggle_offre', id, statut}, 'POST');
  if(r.success) toast('Offre mise à jour','success');
  else toast(r.error||'Erreur','error');
}

// ============================================
//   FORM HANDLERS
// ============================================
function handleLogin(e) {
  e.preventDefault();
  login(document.getElementById('li-email')?.value, document.getElementById('li-pwd')?.value);
}
function handleRegister(e) {
  e.preventDefault();
  register({
    nom:        document.getElementById('rg-nom')?.value,
    prenom:     document.getElementById('rg-prenom')?.value,
    email:      document.getElementById('rg-email')?.value,
    password:   document.getElementById('rg-pwd')?.value,
    role:       document.getElementById('rg-role')?.value,
    entreprise: document.getElementById('rg-ent')?.value,
  });
}
function handleNewOffre(e) {
  e.preventDefault();
  createOffre({
    titre:           document.getElementById('no-titre')?.value,
    description:     document.getElementById('no-desc')?.value,
    localisation:    document.getElementById('no-loc')?.value,
    type_contrat:    document.getElementById('no-ct')?.value,
    salaire_min:     document.getElementById('no-smin')?.value,
    salaire_max:     document.getElementById('no-smax')?.value,
    competences:     document.getElementById('no-comp')?.value,
    date_expiration: document.getElementById('no-exp')?.value,
  });
}
function toggleEntField() {
  const f=document.getElementById('rg-ent-wrap');
  if(f) f.style.display=document.getElementById('rg-role')?.value==='recruteur'?'flex':'none';
}

// ============================================
//   INIT
// ============================================
document.addEventListener('DOMContentLoaded', async () => {
  await checkAuth();
  showPage('home');
  document.querySelectorAll('.modal-overlay').forEach(o=>{
    o.addEventListener('click', e=>{ if(e.target===o) closeModal(o.id); });
  });
});
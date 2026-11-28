let waitlist = getStore('waitlist', []);
let localNotifications = getStore('notifications', []);
let publicReturnToApp = false;

function saveWaitlist() { save('waitlist', waitlist); }
function queueUpcomingReminders() {
  let changed=false;const now=Date.now();
  for(const registration of myRegistrations()){
    if(registration.reminderSentAt)continue;
    const event=eventById(registration.eventId);if(!event||event.status!=='published')continue;
    const startsAt=new Date(`${event.date}T${event.time||'09:00'}:00`).getTime();
    if(startsAt>now&&startsAt-now<=86400000){notifyLocal(registration.email,'Lembrete de evento',`O evento ${event.title} acontece em breve. Consulte seu comprovante em Minhas inscrições.`);registration.reminderSentAt=new Date().toISOString();changed=true;}
  }
  if(changed)save('registrations',registrations);
}
function notifyLocal(email, title, message) {
  localNotifications.unshift({id:crypto.randomUUID(),email,title,message,createdAt:new Date().toISOString(),read:false});
  localNotifications=localNotifications.slice(0,100);
  save('notifications',localNotifications);
}
function makeTicketToken() {
  const token = [...crypto.getRandomValues(new Uint8Array(5))].map(value => (value % 36).toString(36)).join('').toUpperCase();
  return `EF-${token.slice(0,4)}-${token.slice(4)}`;
}
function promoteNextWaitlisted(eventId) {
  const event=eventById(eventId);
  if(!event||attendees(eventId)>=Number(event.capacity))return null;
  const next=waitlist.filter(item=>item.eventId===eventId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt))[0];
  if(!next)return null;
  waitlist=waitlist.filter(item=>item.id!==next.id);
  const registration={id:`ins-${crypto.randomUUID()}`,eventId,userName:next.userName,email:next.email,token:makeTicketToken(),createdAt:new Date().toISOString(),status:'active'};
  registrations.push(registration);
  save('registrations',registrations);saveWaitlist();
  notifyLocal(registration.email,'Vaga liberada',`Você foi inscrito em ${event.title} após a liberação de uma vaga. Seu ingresso está disponível em Minhas inscrições.`);
  if(registration.email===user.email)toast(`Uma vaga foi liberada em ${event.title}.`);
  return registration;
}
function cancelRegistration(id) {
  const registration=registrations.find(item=>item.id===id&&item.email===user.email&&item.status!=='cancelled');
  if(!registration)return;
  if(checked(registration.id)){toast('Inscrições com presença confirmada não podem ser canceladas.','error');return;}
  const event=eventById(registration.eventId);
  if(!event||event.date<dateAfter(0)){toast('O prazo para cancelar esta inscrição terminou.','error');return;}
  registration.status='cancelled';registration.cancelledAt=new Date().toISOString();
  save('registrations',registrations);
  notifyLocal(user.email,'Inscrição cancelada',`Sua inscrição em ${event.title} foi cancelada.`);
  promoteNextWaitlisted(event.id);
  toast('Inscrição cancelada. A próxima pessoa da lista de espera foi chamada.');
  renderRegistrations();
}
function leaveWaitlist(id) {
  const item=waitlist.find(entry=>entry.id===id&&entry.email===user.email);
  if(!item)return;
  waitlist=waitlist.filter(entry=>entry.id!==id);saveWaitlist();
  notifyLocal(user.email,'Lista de espera atualizada',`Você saiu da lista de espera de ${eventById(item.eventId)?.title||'um evento'}.`);
  toast('Você saiu da lista de espera.');renderRegistrations();
}

window.enrollEvent=function enrollEvent(id) {
  const event=eventById(id);if(!event||event.status!=='published')return;
  if(myRegistrations().some(item=>item.eventId===id)||waitlist.some(item=>item.eventId===id&&item.email===user.email)){toast('Você já tem uma inscrição ou está na lista de espera deste evento.','error');return;}
  if(attendees(id)>=Number(event.capacity)){
    const entry={id:`wait-${crypto.randomUUID()}`,eventId:id,userName:user.name,email:user.email,createdAt:new Date().toISOString()};
    waitlist.push(entry);saveWaitlist();closeModal();
    notifyLocal(user.email,'Entrada na lista de espera',`Você entrou na lista de espera de ${event.title}.`);
    toast('Evento lotado. Você entrou na lista de espera.');setPage('inscricoes');return;
  }
  const registration={id:`ins-${crypto.randomUUID()}`,eventId:id,userName:user.name,email:user.email,token:makeTicketToken(),createdAt:new Date().toISOString(),status:'active'};
  registrations.push(registration);save('registrations',registrations);closeModal();
  notifyLocal(user.email,'Inscrição confirmada',`Sua vaga em ${event.title} está confirmada. O ingresso está disponível em Minhas inscrições.`);
  toast('Inscrição confirmada! Seu ingresso está pronto.');setPage('inscricoes');showTicket(registration.id);
};

window.renderRegistrations=function renderRegistrations() {
  const rows=myRegistrations().map(registration=>({r:registration,e:eventById(registration.eventId)})).filter(item=>item.e).sort((a,b)=>a.e.date.localeCompare(b.e.date));
  const queued=waitlist.filter(item=>item.email===user.email).map(item=>({item,e:eventById(item.eventId)})).filter(item=>item.e).sort((a,b)=>a.item.createdAt.localeCompare(b.item.createdAt));
  const registrationsHtml=rows.map(({r,e})=>`<article class="registration-card"><div class="registration-art ${esc(e.color)}"><span>${esc(e.icon)}</span></div><div class="registration-main"><span class="event-category-text">${esc(e.category)}</span><h3>${esc(e.title)}</h3><div class="event-meta"><span>▣ ${fmtLong(e.date)}</span><span>◷ ${esc(e.time)}</span><span>⌖ ${esc(e.location)}</span></div><div class="registration-tags"><span class="status-tag ${checked(r.id)?'status-complete':''}"><i></i>${checked(r.id)?'Presença confirmada':'Inscrição confirmada'}</span>${certificates.some(cert=>cert.registrationId===r.id)?'<span class="status-tag status-certificate">Certificado disponível</span>':''}</div></div><div class="registration-actions"><button class="button button-outline" data-action="ticket" data-id="${esc(r.id)}">Comprovante <span>↗</span></button>${!checked(r.id)&&e.date>=dateAfter(0)?`<button class="button button-plain cancel-registration" data-action="cancel-registration" data-id="${esc(r.id)}">Cancelar inscrição</button>`:''}</div></article>`).join('');
  const waitlistHtml=queued.map(({item,e})=>{const position=waitlist.filter(entry=>entry.eventId===e.id).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).findIndex(entry=>entry.id===item.id)+1;return `<article class="waitlist-card"><div class="waitlist-position">${position}</div><div class="registration-main"><span class="event-category-text">LISTA DE ESPERA</span><h3>${esc(e.title)}</h3><div class="event-meta"><span>${fmtLong(e.date)}</span><span>${attendees(e.id)} de ${e.capacity} vagas ocupadas</span></div><div class="registration-tags"><span class="status-tag"><i></i>Posição ${position} na fila</span></div></div><button class="button button-plain cancel-registration" data-action="leave-waitlist" data-id="${esc(item.id)}">Sair da fila</button></article>`;}).join('');
  const empty=!rows.length&&!queued.length;
  $('#page-inscricoes').innerHTML=`<div class="page-title-row"><div><div class="eyebrow">SEUS EVENTOS, SEM PERDER O FIO</div><h1>Minhas inscrições</h1><p class="welcome-subtitle">Acompanhe seus eventos, comprovantes e posição na lista de espera.</p></div><button class="button button-primary" data-page="eventos">＋ Encontrar eventos</button></div>${rows.length?`<div class="registration-list">${registrationsHtml}</div>`:''}${queued.length?`<div class="section-heading waitlist-heading"><div><div class="eyebrow">VAGAS E DESISTÊNCIAS</div><h2>Lista de espera</h2></div><span class="result-count">${queued.length} aguardando</span></div><div class="waitlist-list">${waitlistHtml}</div>`:''}${empty?`<div class="large-empty"><span class="empty-illustration">▤</span><h2>Nenhuma inscrição ainda</h2><p>Explore o catálogo e encontre um evento para chamar de seu.</p><button class="button button-primary" data-page="eventos">Explorar eventos <span>↗</span></button></div>`:''}`;
};

function openPublicValidation(code='') {
  publicReturnToApp=!$('.app-shell').hidden;
  $('.app-shell').hidden=true;$('#login-screen').hidden=true;$('#public-validation').hidden=false;
  $('#public-validation-result').innerHTML='';$('#public-code').value=code;
  if(code)$('#public-validation-form').requestSubmit();
  else $('#public-code').focus();
}
function closePublicValidation() {
  $('#public-validation').hidden=true;
  if(publicReturnToApp&&getStore('session',null))showApp();else{$('.app-shell').hidden=true;$('#login-screen').hidden=false;}
}
async function lookupPublicCertificate(rawCode) {
  const submitted=rawCode.trim().replace(/\s+/g,'').toUpperCase();
  const result=$('#public-validation-result');
  result.innerHTML='<div class="validation-result pending">Consultando certificado…</div>';
  let match=null;
  for(const cert of certificates){
    if(authCode(cert).toUpperCase()===submitted){match=cert;break;}
    if(!cert.hash)await makeHash(cert);
    if(cert.hash.toUpperCase()===submitted){match=cert;break;}
  }
  if(!match){result.innerHTML='<div class="validation-result invalid"><strong>Código não encontrado</strong><p>Confira o código digitado ou valide o documento com quem o emitiu.</p></div>';return;}
  const registration=registrations.find(item=>item.id===match.registrationId);
  const event=eventById(match.eventId);
  if(!registration||!event){result.innerHTML='<div class="validation-result invalid"><strong>Registro incompleto</strong><p>Não foi possível confirmar os dados deste certificado.</p></div>';return;}
  const revoked=match.status==='revoked';
  result.innerHTML=`<div class="validation-result ${revoked?'invalid':'valid'}"><span class="validation-mark">${revoked?'!':'✓'}</span><strong>${revoked?'Certificado revogado':'Certificado válido'}</strong><p>${revoked?'O registro consta como revogado pelo emissor.':'Este certificado corresponde a um registro de participação.'}</p><dl><div><dt>Participante</dt><dd>${esc(registration.userName)}</dd></div><div><dt>Evento</dt><dd>${esc(event.title)}</dd></div><div><dt>Data do evento</dt><dd>${fmtLong(event.date)}</dd></div><div><dt>Emitido em</dt><dd>${fmtLong(match.issuedAt)}</dd></div></dl><code>${esc(authCode(match))}</code><p><a class="text-button" href="${esc(`${location.pathname}?validar=${encodeURIComponent(authCode(match))}`)}">Abrir link público deste certificado ↗</a></p></div>`;
}
$('#public-validation-form').addEventListener('submit',event=>{event.preventDefault();lookupPublicCertificate($('#public-code').value);});
const originalShowApp=window.showApp;
window.showApp=function(){originalShowApp();queueUpcomingReminders();};
if(!$('.app-shell').hidden)queueUpcomingReminders();
const publicCodeFromUrl=new URLSearchParams(location.search).get('validar');
if(publicCodeFromUrl)openPublicValidation(publicCodeFromUrl);

function startPasswordRecovery() {
  openModal(`<div class="modal-top"><div><span class="eyebrow">RECUPERAÇÃO DE ACESSO</span><h2 class="modal-title">Redefinir senha</h2></div><button class="quiet-icon" data-action="close-modal" aria-label="Fechar">×</button></div><p class="modal-description">Informe o e-mail da conta de demonstração. Um código temporário será gerado localmente.</p><form id="reset-request-form" class="form-grid"><label class="field full-field">E-mail<input name="email" type="email" required autocomplete="email" /></label><button class="button button-primary full-field" type="submit">Gerar código temporário</button></form><p class="auth-note">O envio por e-mail depende do serviço SMTP do servidor e não está disponível no protótipo local.</p>`, 'auth-modal');
  $('#reset-request-form').addEventListener('submit',event=>{event.preventDefault();const email=new FormData(event.currentTarget).get('email').trim().toLowerCase();if(!demoAccounts[email]){toast('Se a conta existir, as instruções serão enviadas.','error');return;}const bytes=crypto.getRandomValues(new Uint32Array(1))[0];const code=String(bytes%1000000).padStart(6,'0');save('reset-challenge',{email,code,expiresAt:Date.now()+15*60*1000});openModal(`<div class="eyebrow">CÓDIGO DE DEMONSTRAÇÃO</div><h2 class="modal-title">Verifique sua conta</h2><p class="modal-description">Em produção, este código seria enviado por e-mail. Para testar o protótipo, use o código local abaixo.</p><div class="reset-demo-code">${code}</div><form id="reset-password-form" class="form-grid"><label class="field full-field">Código<input name="code" inputmode="numeric" minlength="6" maxlength="6" required /></label><label class="field full-field">Nova senha<input name="password" type="password" minlength="6" required autocomplete="new-password" /></label><button class="button button-primary full-field" type="submit">Salvar nova senha</button></form>`, 'auth-modal');$('#reset-password-form').addEventListener('submit',event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const challenge=getStore('reset-challenge',null);if(!challenge||challenge.email!==email||challenge.expiresAt<Date.now()||challenge.code!==data.code){toast('Código inválido ou expirado.','error');return;}const passwords=getStore('demo-passwords',{});passwords[email]=data.password;save('demo-passwords',passwords);save('reset-challenge',null);closeModal();toast('Senha de demonstração atualizada.');});});
}

function startDemoSignup() {
  openModal(`<div class="modal-top"><div><span class="eyebrow">NOVO PERFIL</span><h2 class="modal-title">Criar conta de demonstração</h2></div><button class="quiet-icon" data-action="close-modal" aria-label="Fechar">×</button></div><p class="modal-description">Crie um perfil local de participante. Os dados ficam apenas neste navegador.</p><form id="signup-form" class="form-grid"><label class="field full-field">Nome<input name="name" required maxlength="80" autocomplete="name" /></label><label class="field full-field">E-mail<input name="email" type="email" required autocomplete="email" /></label><label class="field full-field">Senha<input name="password" type="password" required minlength="6" autocomplete="new-password" /></label><button class="button button-primary full-field" type="submit">Criar perfil</button></form><p class="auth-note">Conta local de demonstração; não use senha pessoal.</p>`, 'auth-modal');
  $('#signup-form').addEventListener('submit',event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const email=data.email.trim().toLowerCase();if(demoAccounts[email]){toast('Já existe um perfil com esse e-mail.','error');return;}const accounts={...getStore('demo-accounts',{}),[email]:{name:data.name.trim(),email,password:data.password,role:'participant'}};save('demo-accounts',accounts);Object.assign(demoAccounts,accounts);user={name:data.name.trim(),email,role:'participant'};state.role='participant';save('user',user);save('session',{email,role:state.role});closeModal();showApp();toast('Perfil de demonstração criado.');});
}

function renderNotifications() {
  const mine=localNotifications.filter(item=>item.email===user.email);
  openModal(`<div class="modal-top"><div><span class="eyebrow">CENTRAL DE AVISOS</span><h2 class="modal-title">Notificações</h2></div><button class="quiet-icon" data-action="close-modal" aria-label="Fechar">×</button></div>${mine.length?`<div class="notification-list">${mine.map(item=>`<article class="notification-item"><strong>${esc(item.title)}</strong><p>${esc(item.message)}</p><small>${fmtDate(item.createdAt.slice(0,10),{day:'numeric',month:'short',year:'numeric'})}</small></article>`).join('')}</div>`:'<div class="empty-state"><h3>Nenhuma notificação</h3><p>Confirmações, promoções de vaga e certificados aparecerão aqui.</p></div>'}<p class="auth-note">Avisos locais de demonstração; envio de e-mail requer SMTP no servidor.</p>`, 'notifications-modal');
}

function exportReportPDF() {
  const rows=events.filter(event=>event.status==='published').map(event=>{const attendeesForEvent=registrations.filter(item=>item.eventId===event.id&&item.status!=='cancelled');const present=attendeesForEvent.filter(item=>checked(item.id)).length;return `<tr><td>${esc(event.title)}</td><td>${fmtLong(event.date)}</td><td>${attendeesForEvent.length}/${event.capacity}</td><td>${present}</td><td>${attendeesForEvent.length?Math.round(present/attendeesForEvent.length*100):0}%</td></tr>`;}).join('');
  const printWindow=window.open('','_blank');if(!printWindow){toast('Permita a abertura da janela para salvar o relatório PDF.','error');return;}
  printWindow.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Relatório EventFlow</title><style>body{font:14px Arial,sans-serif;color:#26314d;padding:32px}h1{color:#4957a7}p{color:#667085}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border:1px solid #dfe3eb;text-align:left}th{background:#f1f3fb;color:#4b559a}footer{margin-top:24px;color:#81879a;font-size:10px}@page{size:A4 landscape;margin:14mm}@media print{body{padding:0}}</style><h1>EventFlow · Relatório de presença</h1><p>Gerado em ${fmtLong(dateAfter(0))}. Valores calculados a partir das inscrições deste navegador.</p><table><thead><tr><th>Evento</th><th>Data</th><th>Inscrições / vagas</th><th>Presentes</th><th>Comparecimento</th></tr></thead><tbody>${rows||'<tr><td colspan="5">Nenhum evento publicado.</td></tr>'}</tbody></table><footer>Relatório local de demonstração · não substitui um relatório emitido pelo servidor.</footer><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></html>`);printWindow.document.close();
}

document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(action==='enroll')return;
  if(action==='cancel-registration'){cancelRegistration(event.target.closest('[data-action]').dataset.id);return;}
  if(action==='leave-waitlist'){leaveWaitlist(event.target.closest('[data-action]').dataset.id);return;}
  if(action==='open-public-validation'){openPublicValidation();return;}
  if(action==='close-public-validation'){closePublicValidation();return;}
  if(action==='forgot-password'){startPasswordRecovery();return;}
  if(action==='signup'){startDemoSignup();return;}
  if(action==='export-pdf'){exportReportPDF();return;}
  if(event.target.closest('#notification-button')){renderNotifications();}
});

window.renderAdmin = function renderAdmin() {
  const today = dateAfter(0);
  const available = events.filter(event => event.status === 'published');
  const upcoming = available.filter(event => event.date >= today);
  const activeRegistrations = registrations.filter(registration => registration.status !== 'cancelled');
  const totalRegistrations = activeRegistrations.length;
  const totalPresent = activeRegistrations.filter(registration => checked(registration.id)).length;
  const attendanceRate = totalRegistrations ? Math.round(totalPresent / totalRegistrations * 100) : 0;
  const eventStats = events.map(event => {
    const enrolled = registrations.filter(registration => registration.eventId === event.id && registration.status !== 'cancelled');
    const present = enrolled.filter(registration => checked(registration.id)).length;
    return { event, enrolled: enrolled.length, present, rate: enrolled.length ? Math.round(present / enrolled.length * 100) : 0 };
  });
  
  const maxRegistrations = Math.max(1, ...eventStats.map(item => item.enrolled));
  const orderedEvents = [...eventStats].sort((a, b) => b.event.date.localeCompare(a.event.date));
  const eventQuery = (state.adminEventSearch || '').trim().toLowerCase();
  const codeQuery = (state.adminCodeSearch || '').trim().toLowerCase();
  const filteredEvents = orderedEvents.filter(({event}) => `${event.title} ${event.category} ${event.city} ${event.status}`.toLowerCase().includes(eventQuery));
  const codeRows = certificates.map(cert => {
    cert.authCode = authCode(cert);
    cert.status = cert.status || 'active';
    const registration = registrations.find(item => item.id === cert.registrationId);
    const event = eventById(cert.eventId);
    return {cert, registration, event};
  }).filter(item => item.registration && item.event)
    .filter(({cert, registration, event}) => !codeQuery || `${cert.authCode} ${cert.hash} ${registration.userName} ${event.title}`.toLowerCase().includes(codeQuery));

  const eventStatus = event => event.status === 'cancelled' ? 'Cancelado' : event.date < today ? 'Encerrado' : 'Próximo';
  $('#page-admin').innerHTML = `
    <div class="page-title-row admin-title-row">
      <div><div class="eyebrow">CENTRAL DE OPERAÇÕES</div><h1>Painel administrativo</h1><p class="welcome-subtitle">Acompanhe eventos oferecidos, inscrições e presença em um só lugar.</p></div>
      <button class="button button-primary" data-page="gestao">＋ Gerenciar eventos</button>
    </div>
    <section class="admin-overview" aria-label="Indicadores gerais">
      <article class="admin-kpi"><span>Eventos oferecidos</span><strong>${events.length}</strong><small>${available.length} publicados · ${events.filter(event => event.status === 'cancelled').length} cancelados</small><i class="admin-kpi-icon">▦</i></article>
      <article class="admin-kpi"><span>Eventos próximos</span><strong>${upcoming.length}</strong><small>Com inscrições disponíveis</small><i class="admin-kpi-icon">◷</i></article>
      <article class="admin-kpi"><span>Inscrições</span><strong>${totalRegistrations}</strong><small>Em todos os eventos</small><i class="admin-kpi-icon">▤</i></article>
      <article class="admin-kpi"><span>Presenças confirmadas</span><strong>${totalPresent}<em>${attendanceRate}%</em></strong><small>Comparecimento geral</small><i class="admin-kpi-icon">✓</i></article>
    </section>
    <section class="admin-dashboard-grid">
      <article class="admin-panel admin-attendance-panel">
        <div class="admin-panel-heading"><div><span class="eyebrow">PARTICIPAÇÃO</span><h2>Presença nos eventos</h2><p>Inscritos e check-ins registrados por evento.</p></div><button class="button button-outline" data-page="relatorios">Relatórios</button></div>
        <div class="admin-chart">${[...eventStats].sort((a,b)=>b.event.date.localeCompare(a.event.date)).slice(0,5).map(({event,enrolled,present,rate})=>`<div class="admin-chart-row"><div class="admin-chart-label"><strong>${esc(event.title)}</strong><span>${present}/${enrolled} presentes · ${rate}%</span></div><div class="admin-chart-track" role="img" aria-label="${present} presenças de ${enrolled} inscritos"><i style="width:${enrolled?Math.max(7,Math.round(enrolled/maxRegistrations*100)):0}%"></i><b style="width:${rate}%"></b></div></div>`).join('')||'<p class="admin-empty">Os indicadores serão exibidos após as primeiras inscrições.</p>'}</div>
        <div class="admin-chart-legend"><span><i></i>Inscrições</span><span><i></i>Presenças</span></div>
      </article>
      <article class="admin-panel admin-shortcuts">
        <div class="admin-panel-heading"><div><span class="eyebrow">ACESSO RÁPIDO</span><h2>Operação</h2><p>Atalhos para a equipe administrativa.</p></div></div>
        <button class="admin-shortcut" data-page="checkin"><span>⌗</span><b>Credenciamento</b><small>Localizar inscrições e confirmar presença</small><i>→</i></button>
        <button class="admin-shortcut" data-page="gestao"><span>▦</span><b>Eventos</b><small>Criar, editar e acompanhar eventos</small><i>→</i></button>
        <button class="admin-shortcut" data-page="relatorios"><span>▥</span><b>Relatórios</b><small>Consultar inscrições e comparecimento</small><i>→</i></button>
      </article>
    </section>
    <section class="admin-panel admin-history-panel">
      <div class="admin-panel-heading admin-history-heading"><div><span class="eyebrow">ACERVO EVENTFLOW</span><h2>Histórico de eventos oferecidos</h2><p>Eventos futuros, encerrados e cancelados, com seus resultados de participação.</p></div><label class="search-field admin-search"><span>⌕</span><input id="admin-event-search" value="${esc(eventQuery)}" placeholder="Buscar evento, tema ou cidade" aria-label="Buscar no histórico de eventos" /></label></div>
      <div class="table-scroll"><table><thead><tr><th>EVENTO</th><th>DATA</th><th>INSCRIÇÕES</th><th>PRESENÇAS</th><th>COMPARECIMENTO</th><th>SITUAÇÃO</th><th>AÇÕES</th></tr></thead><tbody>${filteredEvents.map(({event,enrolled,present,rate})=>`<tr><td><div class="table-event"><span class="table-event-icon ${esc(event.color)}">${esc(event.icon)}</span><span><strong>${esc(event.title)}</strong><small>${esc(event.category)} · ${esc(event.city)}</small></span></div></td><td>${fmtDate(event.date,{day:'numeric',month:'short',year:'numeric'})}</td><td>${enrolled} / ${event.capacity}</td><td>${present}</td><td><div class="admin-rate"><span><i style="width:${rate}%"></i></span><b>${rate}%</b></div></td><td><span class="status-tag ${event.status==='cancelled'?'status-revoked':eventStatus(event)==='Encerrado'?'status-certificate':'status-complete'}"><i></i>${eventStatus(event)}</span></td><td><button class="button button-plain" data-action="details" data-id="${esc(event.id)}">Detalhes</button>${event.status!=='cancelled'?`<button class="button button-plain" data-admin-checkin="${esc(event.id)}">Presenças</button>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="table-empty">Não há eventos que correspondam à busca.</td></tr>'}</tbody></table></div>
      <div class="admin-history-footer">Exibindo ${filteredEvents.length} de ${events.length} eventos registrados.</div>
    </section>
    <section class="admin-panel admin-codes-panel">
      <div class="admin-panel-heading admin-history-heading"><div><span class="eyebrow">VALIDAÇÃO</span><h2>Códigos de autenticidade</h2><p>Consulte e controle certificados emitidos após a confirmação de presença.</p></div><label class="search-field admin-search"><span>⌕</span><input id="admin-code-search" value="${esc(codeQuery)}" placeholder="Buscar código, participante ou evento" aria-label="Buscar código de certificado" /></label></div>
      <div class="admin-code-summary"><span>${certificates.filter(cert=>cert.status!=='revoked').length} válidos</span><span>${certificates.filter(cert=>cert.status==='revoked').length} revogados</span></div>
      <div class="table-scroll"><table><thead><tr><th>CÓDIGO</th><th>PARTICIPANTE</th><th>EVENTO</th><th>EMITIDO</th><th>STATUS</th><th>AÇÕES</th></tr></thead><tbody>${codeRows.map(({cert,registration,event})=>`<tr><td><code class="auth-code">${esc(cert.authCode)}</code></td><td>${esc(registration.userName)}</td><td>${esc(event.title)}</td><td>${fmtDate(cert.issuedAt,{day:'numeric',month:'short',year:'numeric'})}</td><td><span class="status-tag ${cert.status==='revoked'?'status-revoked':'status-complete'}"><i></i>${cert.status==='revoked'?'Revogado':'Válido'}</span></td><td><button class="button button-plain" data-action="toggle-auth-code" data-id="${esc(cert.id)}">${cert.status==='revoked'?'Reativar':'Revogar'}</button><button class="button button-plain" data-action="copy-auth-code" data-code="${esc(cert.authCode)}">Copiar</button></td></tr>`).join('')||'<tr><td colspan="6" class="table-empty">Nenhum código de certificado corresponde à busca.</td></tr>'}</tbody></table></div>
    </section>
    <p class="demo-warning">Este painel usa dados locais de demonstração. A autorização, a presença e a validade dos certificados precisam ser confirmadas por um servidor em produção.</p>`;
  $('#admin-event-search').addEventListener('input',event=>{state.adminEventSearch=event.target.value;renderAdmin();$('#admin-event-search')?.focus();});
  $('#admin-code-search').addEventListener('input',event=>{state.adminCodeSearch=event.target.value;renderAdmin();$('#admin-code-search')?.focus();});
};

document.addEventListener('click',event=>{
  const button=event.target.closest('[data-admin-checkin]');
  if(!button)return;
  state.selectedEvent=button.dataset.adminCheckin;
  setPage('checkin');
});

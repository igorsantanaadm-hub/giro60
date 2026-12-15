// 🕗 Agenda de publicação (Instagram e Facebook) — regras puras, sem internet (dá para testar).
// Baseado no Robô Jararaca. Fuso de Brasília: UTC−3 o ano todo (o Brasil não tem mais horário de verão).
const c = require('./comum');

const MAX_DIAS = 60;
const DIAS_CURTOS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };

// data em Brasília (ano, mês, dia) + hora:minuto → ISO em UTC
const emBR = (ano, mes, dia, hora, min) => new Date(Date.UTC(ano, mes - 1, dia, hora + 3, min, 0));

// "07:30" e "18:30": hoje, ou amanhã se já passou
function quandoHora(hora, agora = new Date(), minuto = 0) {
  const p = c.partesBR(agora);
  let d = emBR(p.ano, p.mes, p.dia, hora, minuto);
  if (d.getTime() <= agora.getTime() + 60000) d = new Date(d.getTime() + 86400000);
  return d.toISOString();
}

// As edições do config.yml: [{ nome: 'manhã', hora: 7, minuto: 30, texto: '07:30' }, ...], em ordem de horário
function edicoes(cfg) {
  const lista = (cfg.edicoes || [{ nome: 'manhã', publica: '07:30' }, { nome: 'noite', publica: '18:30' }]).map(e => {
    const [h, m] = String(e.publica || '07:30').split(':').map(Number);
    return { nome: String(e.nome || ''), hora: h, minuto: m || 0, texto: String(e.publica) };
  });
  return lista.sort((a, b) => a.hora * 60 + a.minuto - (b.hora * 60 + b.minuto));
}

// A próxima edição cujo horário ainda está a mais de 20 min (vale para o botão "Run workflow", o /pauta e os avisos).
// Devolve { nome, texto, publicar_em (ISO) }. Ex.: às 5h37 → manhã (7h30); às 15h37 → noite (18h30); às 21h → manhã de amanhã.
function proximaEdicao(cfg, agora = new Date()) {
  const p = c.partesBR(agora);
  for (let dia = 0; dia <= 1; dia++) {
    for (const e of edicoes(cfg)) {
      const d = new Date(emBR(p.ano, p.mes, p.dia, e.hora, e.minuto).getTime() + dia * 86400000);
      if (d.getTime() > agora.getTime() + 20 * 60000) return { nome: e.nome, texto: e.texto, publicar_em: d.toISOString() };
    }
  }
  return null;
}

// 🔎 CHECAGEM DO QUE VIRALIZOU (15/12/2026, config.yml → viral): um vídeo a mais, só em alguns dias da semana.
// Fica FORA de edicoes() de propósito: os botões de agenda, o /pauta e o "próximo horário livre" continuam só com
// os 2 giros. Devolve a edição do viral no DIA de "agora" (ou null se hoje não é dia dele);
// com proxima = true, o próximo dia de viral cujo horário ainda está a mais de 20 min (botão "Run workflow").
function edicaoViral(cfg, agora = new Date(), proxima = false) {
  const v = cfg.viral;
  if (!v || v.ligado === false) return null;
  // dias em 3 letras (seg, ter, qua, qui, sex, sab, dom), com ou sem acento
  const dias = (v.dias || []).map(d => DIAS_CURTOS[String(d).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3)])
    .filter(d => d !== undefined);
  const [h, m] = String(v.publica || '12:30').split(':').map(Number);
  const p = c.partesBR(agora);
  for (let i = 0; i <= (proxima ? 7 : 0); i++) {
    const d = new Date(emBR(p.ano, p.mes, p.dia, h, m || 0).getTime() + i * 86400000);
    if (!dias.includes(c.partesBR(d).semana)) continue;
    if (proxima && d.getTime() <= agora.getTime() + 20 * 60000) continue;
    return { nome: 'checagem do viral', texto: String(v.publica || '12:30'), publicar_em: d.toISOString(), formato: 'viral' };
  }
  return null;
}

// A qual edição pertence uma RODADA AUTOMÁTICA de pautas (largada, repescagens, novo giro pedido pelo editor)?
// Correção de 07/12/2026: antes era "a próxima edição a mais de 20 min da hora em que o robô roda". Um cron de
// reserva atrasado (o GitHub chega a atrasar 1 h) que caía depois das 7h10 montava o giro da NOITE às 7h37
// (G261205-2/-3, G261206-2); a largada das 15h37 achava o giro pronto e parava, e notícia das 7h ia ao ar às 18h30.
// Agora a edição é a da ÚLTIMA LARGADA que já começou (config.yml → largadas; folga de 10 min para o relógio):
// 5h37 até 15h36 = manhã; 15h37 até 5h36 = noite. Se o horário dessa edição já está a menos de 20 min (ou passou),
// a rodada chegou tarde: devolve atrasada = true e o robô NÃO monta giro (nunca pula para a edição seguinte).
// Sem largadas no config, vale a regra antiga (próxima edição).
function edicaoDaRodada(cfg, agora = new Date()) {
  const largadas = (cfg.largadas || []).map(h => String(h).split(':').map(Number)).filter(([h, m]) => h >= 0 && h < 24 && m >= 0 && m < 60);
  if (!largadas.length) { const e = proximaEdicao(cfg, agora); return e && Object.assign(e, { atrasada: false }); }
  const p = c.partesBR(agora);
  let ultima = null;
  for (const dia of [-1, 0]) for (const [h, m] of largadas) {
    const t = emBR(p.ano, p.mes, p.dia, h, m).getTime() + dia * 86400000;
    if (t <= agora.getTime() + 10 * 60000 && (ultima === null || t > ultima)) ultima = t;
  }
  // a largada do viral (config.yml → viral.largada) é dele: no dia de viral monta a checagem; nos outros dias, nada
  const pu = c.partesBR(new Date(ultima)), v = cfg.viral;
  const ehViral = v && v.ligado !== false && String(v.largada || '') === String(pu.hora).padStart(2, '0') + ':' + String(pu.minuto).padStart(2, '0');
  const e = ehViral ? edicaoViral(cfg, new Date(ultima)) : proximaEdicao(cfg, new Date(ultima));
  if (!e) return null;
  return Object.assign(e, { largada: new Date(ultima).toISOString(), atrasada: Date.parse(e.publicar_em) - agora.getTime() < 20 * 60000 });
}

// Próximo horário de edição que ainda não tem outro vídeo agendado
function proximoLivre(cfg, ocupados = [], agora = new Date()) {
  const usados = new Set(ocupados.map(iso => new Date(iso).toISOString()));
  const p = c.partesBR(agora);
  for (let i = 0; i <= MAX_DIAS; i++) {
    for (const e of edicoes(cfg)) {
      const d = new Date(emBR(p.ano, p.mes, p.dia, e.hora, e.minuto).getTime() + i * 86400000);
      if (d.getTime() > agora.getTime() + 10 * 60000 && !usados.has(d.toISOString())) return d.toISOString();
    }
  }
  return null;
}

// Horário escrito: "19h", "19:30", "hoje 21h", "amanhã 8h", "sex 18h30", "22/11 9h", "22/11/2026 09:00".
// Sem dia: hoje, ou amanhã se a hora já passou. Dia da semana: a próxima vez que ele cair.
// Devolve { iso } ou { erro } (o erro vai direto para o Telegram, então é escrito para gente).
function interpretarHorario(texto, agora = new Date()) {
  let t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const p = c.partesBR(agora);
  let ano = p.ano, mes = p.mes, dia = p.dia, regra = 'livre';
  const dm = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/);
  if (dm) {
    dia = Number(dm[1]); mes = Number(dm[2]);
    if (dm[3]) ano = Number(dm[3].length === 2 ? '20' + dm[3] : dm[3]);
    regra = 'data'; t = t.replace(dm[0], ' ');
  } else if (/\bhoje\b/.test(t)) regra = 'hoje';
  else if (/\bamanha\b/.test(t)) regra = 'amanha';
  else {
    const ds = t.match(/\b(dom|seg|ter|qua|qui|sex|sab)[a-z-]*/);
    if (ds) { regra = 'semana:' + DIAS_CURTOS[ds[1]]; t = t.replace(ds[0], ' '); }
  }
  const hm = t.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/);
  if (!hm) return { erro: 'não achei a hora. Escreva com "h" ou ":", por exemplo "19h", "18h30" ou "sex 9:15".' };
  const hora = Number(hm[1]), min = Number(hm[2] || 0);
  if (hora > 23 || min > 59) return { erro: 'hora inválida: ' + hm[0].trim() };
  let d = emBR(ano, mes, dia, hora, min);
  if (regra === 'data') {
    const chk = new Date(Date.UTC(ano, mes - 1, dia));
    if (chk.getUTCMonth() !== mes - 1 || chk.getUTCDate() !== dia) return { erro: 'data inválida: ' + dm[0] };
  }
  if (regra === 'amanha') d = new Date(d.getTime() + 86400000);
  if (regra === 'livre' && d <= agora) d = new Date(d.getTime() + 86400000);
  if (regra.startsWith('semana:')) {
    const alvo = Number(regra.split(':')[1]);
    let mais = (alvo - p.semana + 7) % 7;
    if (mais === 0 && d <= agora) mais = 7;
    d = new Date(d.getTime() + mais * 86400000);
  }
  if (d.getTime() <= agora.getTime() + 60000) return { erro: 'esse horário já passou (' + diaHoraBR(d.toISOString()) + ').' };
  if (d.getTime() > agora.getTime() + MAX_DIAS * 86400000) return { erro: 'só dá para agendar até ' + MAX_DIAS + ' dias à frente.' };
  return { iso: d.toISOString() };
}

// "qui., 26/11, 19:00"
const diaHoraBR = iso => new Intl.DateTimeFormat('pt-BR', { timeZone: c.FUSO, weekday: 'short', day: '2-digit', month: '2-digit',
  hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

module.exports = { quandoHora, edicoes, proximaEdicao, edicaoViral, edicaoDaRodada, proximoLivre, interpretarHorario, diaHoraBR, MAX_DIAS };

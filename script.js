//  Configuração do WhatsApp
// Número do treinador (ex.: 55 31 999999999)
const WHATS_NUM = "5533999645331";

// ===== MAPEAMENTO / LABELS =====
function labelObjetivo(v){
  return v === 'cutting' ? 'Queimar gordura e definir'
       : v === 'massa'   ? 'Ganhar massa muscular'
       : 'Manter peso e disposição';
}
function labelAlim(v){
  return v === 'ruim' ? 'precisa melhorar'
       : v === 'mediana' ? 'mediana'
       : 'boa';
}
function labelNivel(v){
  return v === 'iniciante' ? 'iniciante'
       : v === 'intermediario' ? 'intermediário'
       : 'avançado';
}
function labelHist(v){
  if (v === 'nao-mantive') return 'já tentou e não manteve';
  if (v === 'nunca') return 'nunca tentou';
  return 'teve resultados e quer melhorar';
}

// ===== LÓGICA DE RECOMENDAÇÃO =====
function computeSuggestion({ objetivo, dias, alimentacao, nivel, historico }) {
  let score = { treino: 0, dieta: 0, combo: 0 };

  // Objetivo
  if (objetivo === 'cutting') { score.dieta += 3; score.combo += 2; }
  if (objetivo === 'massa')   { score.combo += 3; score.treino += 1; }
  if (objetivo === 'manter')  { score.dieta += 2; score.treino += 1; }

  // Dias/semana
  if (dias === '2-3') { score.dieta += 1; score.combo += 1; }
  if (dias === '4-5') { score.combo += 2; }
  if (dias === '6-7') { score.combo += 2; score.treino += 1; }

  // Alimentação
  if (alimentacao === 'ruim')    { score.dieta += 3; score.combo += 1; }
  if (alimentacao === 'mediana') { score.dieta += 2; score.combo += 1; }
  if (alimentacao === 'boa')     { score.treino += 1; score.combo += 1; }

  // Nível
  if (nivel === 'iniciante')     { score.dieta += 1; score.combo += 2; }
  if (nivel === 'intermediario') { score.combo += 2; }
  if (nivel === 'avancado')      { score.combo += 2; score.treino += 1; }

  // Histórico
  if (historico === 'nao-mantive')     { score.combo += 2; }
  if (historico === 'nunca')           { score.combo += 1; }
  if (historico === 'tive-resultado')  { score.combo += 2; }

  // Escolha com desempate pró-combo > dieta > treino
  let plano = 'combo';
  const entries = Object.entries(score).sort((a,b)=> b[1]-a[1]);
  if (entries[0][1] > entries[1][1]) {
    plano = entries[0][0];
  } else {
    const pref = ['combo','dieta','treino'];
    plano = pref.find(p => score[p] === entries[0][1]) || 'combo';
  }

  // Duração sugerida
  let duracao = '1 mês';
  if (historico === 'nao-mantive') duracao = '3 meses (para criar consistência)';
  if (historico === 'tive-resultado') duracao = '3–6 meses (para acelerar ganhos)';
  if (dias === '6-7' || nivel === 'avancado') duracao = '3–6 meses';

  // Resumo
  const motivos = [];
  if (objetivo === 'cutting') motivos.push('seu foco é reduzir gordura');
  if (objetivo === 'massa') motivos.push('seu foco é hipertrofia');
  if (alimentacao === 'ruim') motivos.push('precisa ajustar a alimentação');
  if (nivel === 'iniciante') motivos.push('você está começando e precisa de direcionamento');
  if (nivel === 'avancado') motivos.push('você já treina forte e pode evoluir com ajuste fino');

  const PLANOS = {
    treino: { nome: "Plano Treino", preco: "R$ 79,99" },
    dieta:  { nome: "Plano Dieta",  preco: "R$ 99,99" },
    combo:  { nome: "Plano Dieta + Treino", preco: "R$ 169,99" }
  };

  const resumo = `Recomendamos ${PLANOS[plano].nome} pelo seu perfil (${motivos.join(', ')}).` +
    (plano === 'combo' ? ' O combo otimiza treino + nutrição para resultados mais rápidos.' :
     plano === 'dieta' ? ' Organizar a dieta resolve grande parte do que você busca.' :
     ' Um plano de treino estruturado já acelera sua evolução.');

  return { plano, resumo, duracao, planoInfo: PLANOS[plano] };
}

// ===== MENSAGEM DO WHATS =====
function buildWhatsMessage(payload, resumo, planoInfo, duracao) {
  const { objetivo, dias, alimentacao, nivel, historico } = payload;
  return (
    `Oi Emerson! Acabei de fazer o quiz e recebi a sugestão: *${planoInfo.nome}* (${planoInfo.preco})\n` +
    `Duração sugerida: *${duracao}*\n\n` +
    `Minhas respostas:\n` +
    `• Objetivo: ${labelObjetivo(objetivo)}\n` +
    `• Dias/semana: ${dias}\n` +
    `• Alimentação: ${labelAlim(alimentacao)}\n` +
    `• Nível: ${labelNivel(nivel)}\n` +
    `• Histórico: ${labelHist(historico)}\n\n` +
    `Resumo do diagnóstico: ${resumo}\n\n` +
    `Quero começar agora!`
  );
}

// ===== CONTROLE DO QUIZ =====
const form = document.getElementById('quiz');
const qs = Array.from(form.querySelectorAll('.q'));
const nextBtn = document.getElementById('next');
const prevBtn = document.getElementById('prev');
const finishBtn = document.getElementById('finish');
const errBox = document.getElementById('valerr');
const bar = document.getElementById('bar');
const fallbackBox = document.getElementById('fallback');
const waLink = document.getElementById('wa-link');

let step = 0;

function showStep(i) {
  qs.forEach((q, idx) => q.classList.toggle('hidden', idx !== i));
  prevBtn.disabled = i === 0;
  nextBtn.classList.toggle('hidden', i === qs.length - 1);
  finishBtn.classList.toggle('hidden', i !== qs.length - 1);
  bar.style.width = `${Math.round((i / qs.length) * 100)}%`;
  errBox.textContent = '';
}

function validateCurrent() {
  const current = qs[step];
  const required = current.querySelector('input[required]')?.name;
  if (!required) return true;
  const checked = form.querySelector(`input[name="${required}"]:checked`);
  return !!checked;
}

nextBtn.addEventListener('click', () => {
  if (!validateCurrent()) { errBox.textContent = 'Selecione uma opção para continuar.'; return; }
  if (step < qs.length - 1) { step++; showStep(step); }
});

prevBtn.addEventListener('click', () => {
  if (step > 0) { step--; showStep(step); }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validateCurrent()) { errBox.textContent = 'Selecione uma opção para continuar.'; return; }

  const data = new FormData(form);
  const payload = {
    objetivo: data.get('objetivo'),
    dias: data.get('dias'),
    alimentacao: data.get('alimentacao'),
    nivel: data.get('nivel'),
    historico: data.get('historico')
  };

  const { plano, resumo, duracao, planoInfo } = computeSuggestion(payload);
  const msg = buildWhatsMessage(payload, resumo, planoInfo, duracao);
  const url = `https://wa.me/${WHATS_NUM}?text=${encodeURIComponent(msg)}`;

  // Tenta abrir o Whats; se bloqueado, mostra link de fallback
  const win = window.open(url, '_blank');
  if (!win) {
    waLink.href = url;
    fallbackBox.classList.remove('hidden');
    fallbackBox.scrollIntoView({ behavior: 'smooth' });
  } else {
    // opcional: fechar a aba atual em PWA, etc.
  }

  // Progresso 100%
  bar.style.width = '100%';
});

// Init
showStep(step);

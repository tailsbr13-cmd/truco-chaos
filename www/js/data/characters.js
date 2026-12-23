// Elenco: 10 espaços. Para adicionar um personagem novo, preencha um espaço bloqueado com os mesmos campos
// e coloque o modelo em assets/models/<id>.glb (e as poses em assets/poses.json).
export const ROSTER = [
  {
    id: 'trixie', slot: 1, num: 'P1', name: 'TRIXIE', full: 'Trixie Lulamoon', title: 'A Grande e Poderosa',
    color: '#7fa8ff', skin: '#86b7ec', sleeve: '#3f78c8', cuff: '#d9f0e6',
    personality: 'Teatral, vaidosa e totalmente imprevisível. Transforma cada jogada num espetáculo, mesmo quando está blefando.',
    special: { name: 'Destruição Caótica', desc: 'Habilidade Suprema: abala a mesa e embaralha as condições da vaza. (Chega na Fase 2 com o Chaos Gauge.)' },
    lines: {
      intro: ['Contemplem a Grande e Poderosa Trixie!', 'Preparem-se para o maior espetáculo do truco!'],
      truco: ['TRUCO! Que comece o show!', 'A Grande Trixie pede TRUCO!'],
      accept: ['Aceito! O palco é meu.', 'Hmph, eu sabia que você viria.'],
      run: ['Isto é... apenas uma retirada estratégica!', 'A plateia não viu nada!'],
      win: ['Aplausos, por favor!', 'Mais uma para a lenda de Trixie!'],
      lose: ['Foi só um truque de aquecimento.', 'Isso não estava no roteiro!'],
      effect: ['Abracadabra!', 'Observem e maravilhem-se!'],
    },
  },
  {
    id: 'natsuki', slot: 2, num: 'P2', name: 'NATSUKI', full: 'Natsuki', title: 'A Confeiteira Explosiva',
    color: '#ff7ab8', skin: '#f7d4c2', sleeve: '#a5807a', cuff: '#ffffff',
    personality: 'Explosiva, competitiva e orgulhosa. Nunca admite que está nervosa, e joga cada carta como se fosse a última.',
    special: { name: 'Jogada Decisiva', desc: 'Habilidade Suprema: concentra toda a energia numa única carta. (Chega na Fase 2 com o Chaos Gauge.)' },
    lines: {
      intro: ['Nem pense que eu vou pegar leve!', 'Vou te mostrar quem manda nessa mesa!'],
      truco: ['TRUCO! E não reclama!', 'Ah é? TRUCO, então!'],
      accept: ['Aceito! Achou que eu ia correr?', 'Pode vir!'],
      run: ['Hmph! Eu só tô sendo gentil...', 'Tá bom, leva essa. Só essa!'],
      win: ['Viu só? Eu disse!', 'Hehe, quem é a melhor agora?'],
      lose: ['Isso foi sorte! Pura sorte!', 'N-não é como se eu ligasse...'],
      effect: ['Toma essa!', 'Receita especial!'],
    },
  },
  {
    id: 'miku', slot: 3, num: 'P3', name: 'MIKU', full: 'Hatsune Miku', title: 'A Diva Digital',
    color: '#3ff0e0', skin: '#f4e0d6', sleeve: '#1b1d22', cuff: '#2fd6d0',
    personality: 'Calma, calculista e sempre no ritmo. Lê a mesa como uma partitura e espera o compasso certo para virar o jogo.',
    special: { name: 'Reversão Inesperada', desc: 'Habilidade Suprema: inverte o andamento da vaza no último instante. (Chega na Fase 2 com o Chaos Gauge.)' },
    lines: {
      intro: ['Vamos afinar esse duelo.', 'Seu ritmo já está fora do compasso.'],
      truco: ['Vamos aumentar o volume? TRUCO!', 'TRUCO. Agora no tempo forte.'],
      accept: ['Aceito. Continue no ritmo.', 'Uma nota mais alta? Tudo bem.'],
      run: ['Uma pausa também faz parte da música.', 'Recuar um compasso...'],
      win: ['Harmonia perfeita.', 'Fim da música. Obrigada!'],
      lose: ['Desafinei...', 'Preciso ensaiar mais.'],
      effect: ['Modulação!', 'Mudança de tom!'],
    },
  },
];
for (let s = 4; s <= 10; s++) ROSTER.push({ id: null, slot: s, num: 'P' + s, name: '???', locked: true });

export const byId = id => ROSTER.find(c => c.id === id);
export const pick = a => a[Math.floor(Math.random() * a.length)];

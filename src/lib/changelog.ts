// Novidades do BRIO: cada atualização entra aqui (a mais nova primeiro) e aparece no sino de notificações.
export type Update = { id: string; date: string; title: string; items: string[] };
export const UPDATES: Update[] = [
  { id: "2026-12-07-agenda", date: "2026-12-07", title: "Agenda refeita: a semana em blocos", items: [
    "A agenda abre na semana: 7 blocos, um por dia, com o que estava planejado e o que foi feito (com XP).",
    "Marque compromissos como feitos direto no bloco do dia e adicione blocos em qualquer dia.",
    "Hábitos da semana em grade: marque e desmarque cada dia ali mesmo, com o total da semana e o % de cada dia.",
    "🗓️ Grade de horários no estilo Google Agenda: blocos coloridos com título e horário, eixo de horas, linha do agora e toque no vazio para criar.",
    "Placar e revisão da semana: XP, % de hábitos, compromissos feitos, dias perfeitos, dia mais forte, onde foi sua energia e o que você mais fez.",
  ] },
  { id: "2026-12-03-investir", date: "2026-12-03", title: "Lançamento do tipo Investir", items: [
    "Além de Despesa e Receita, agora tem Investir: escolha a caixinha ou o investimento de destino.",
    "Quando o lançamento fica Pago, o valor entra sozinho na caixinha (com histórico) ou vira aporte no investimento.",
    "Funciona com “Repete todo mês”: cada mês pago também entra.",
  ] },
  { id: "2026-12-03-caixinhas2", date: "2026-12-03", title: "Caixinhas mais completas", items: [
    "Resumo no topo: quanto você guardou em todas as caixinhas.",
    "Prazo: diz quanto precisa guardar por mês e se você está no ritmo.",
    "Rendimento % a.a. entra na previsão de quando você chega lá.",
    "Guardar, Retirar e histórico dos movimentos; marcos de 25/50/75/100% comemorados.",
    "🎯 Ligar a uma meta direto no card da caixinha.",
  ] },
  { id: "2026-12-03-caixinhas", date: "2026-12-03", title: "Caixinhas redesenhadas e ligadas às metas", items: [
    "Edição da caixinha refeita: campos com R$, valores inteiros, prévia do pote e quanto falta / em quantos meses.",
    "🎯 Ligue a caixinha a uma meta financeira (ou crie a meta direto dela): a meta acompanha sozinha o valor guardado.",
    "8 cores diferentes (antes duas eram iguais).",
  ] },
  { id: "2026-12-03-parcelar", date: "2026-12-03", title: "Parcelar na edição", items: [
    "💳 Agora dá para parcelar um lançamento que já existe: abra, marque “Parcelado” e escolha as vezes.",
  ] },
  { id: "2026-12-03-meta-medalha", date: "2026-12-03", title: "Sua próxima medalha", items: [
    "🎯 No Início e no Status: a medalha mais perto de sair, com barra de progresso e quanto falta.",
    "📌 Fixe a medalha que você quer perseguir como sua meta, ou escolha outra na lista.",
    "Quando você conquista a meta fixada, o BRIO comemora e sugere a próxima.",
  ] },
  { id: "2026-12-02-atlas", date: "2026-12-02", title: "Atlas de Mapas (o farm)", items: [
    "🗺️ Mapas são itens com tier (1 a 16) e raridade (normal, mágico, raro). Você ganha 3 de presente para começar.",
    "Modificadores deixam o mapa mais perigoso e aumentam o saque (quantidade %).",
    "Orbes: Transmutação (vira mágico), Alquimia (vira raro), Caos (sorteia os modificadores de novo).",
    "O guardião do mapa derruba mais mapas (às vezes de tier acima) e orbes: rode, sustente e suba de tier.",
    "Correção: o ouro voltou a subir (uma dívida antiga das compras zerava o saldo).",
  ] },
  { id: "2026-12-02-mapas", date: "2026-12-02", title: "Mapas com propósito", items: [
    "4 tipos de mapa: Caverna orgânica, Ruínas com salões, Fortaleza em linha até a arena do chefe e Labirinto.",
    "Objetivo em cada mapa: acenda os altares 🗿 para abrir a arena do chefe.",
    "Inimigos ficam cada vez mais longe a pé e o chefe espera na maior sala distante.",
  ] },
  { id: "2026-12-02-run-fix", date: "2026-12-02", title: "Correções da run e da cura", items: [
    "Corações e moedas no chão agora são puxados pelo mascote quando você chega perto (antes era quase impossível pegar).",
    "Primeiro nível da run mais rápido: já na primeira vitória você escolhe um bônus.",
    "Inimigos dão mais ouro na run e os baús ficaram mais baratos.",
    "Abismo reajustado para acompanhar os bônus.",
  ] },
  { id: "2026-12-02-run", date: "2026-12-02", title: "Runs estilo roguelike e Legado", items: [
    "Dentro da run: cada inimigo dá XP e ouro. Ao subir de nível, escolha 1 de 3 bônus (dano, vida, crítico, roubo, esquiva, espinhos…). Bônus iguais se multiplicam e somem no fim da run.",
    "Entre as salas: abra baús com o ouro da run (cada um mais caro) para ganhar bônus, ou use o Santuário da Ganância (+ouro, inimigos +5%).",
    "Legado: ganhe Prata nas runs, complete missões e compre desbloqueios permanentes (XP+, Dado Viciado, Chave Mestra, Pacto Dourado, Começo Forte, Slot Extra e um secreto).",
    "Abismo exponencial: o chefe da profundidade 20 tem ~120 mil de vida.",
  ] },
  { id: "2026-12-02-abismo-mapas", date: "2026-12-02", title: "Abismo com mapa novo a cada profundidade", items: [
    "Cada profundidade gera um mapa novo com 3 inimigos; você explora e encontra o chefe de novo.",
    "Inimigos endurecem muito mais a cada nível: +9% de vida e +7% de ataque por profundidade, além do nível.",
    "Correção: depois de escolher o caminho, a próxima luta não abre mais sozinha; você precisa encontrar o inimigo no mapa.",
  ] },
  { id: "2026-12-02-21-regras", date: "2026-12-02", title: "Vinte-e-um com regras novas", items: [
    "🎰 Inimigos comuns: vinte-e-um clássico.",
    "🔥 Dados de Fogo (Forja, Deserto, Vulcão e Abismo a partir da Brasa): d8, sobe mais rápido, estourar queima 14%, 21 exato vale 3,2×.",
    "🎯 Alvo Móvel nos chefes: o alvo é de 17 a 24, diferente a cada chefe.",
    "🃏 Mesa do Chefe na fúria: o chefe puxa dados contra você ao cobrar. Ganhe a mão para bater mais forte.",
    "O painel pega fogo em pixel art conforme o perigo.",
  ] },
  { id: "2026-12-02-pixel", date: "2026-12-02", title: "Pixel art no jogo e checkpoints no Abismo", items: [
    "Mascote, inimigos e chefes agora são pixel art no mapa e na luta; as artes pintadas ficam no painel.",
    "Habilidades, intenções do inimigo, dado e bônus da run também em pixel art dentro da luta.",
    "Abismo: cada descida recomeça, mas o recorde fica. Comece na profundidade 1 ou num checkpoint já alcançado (5, 10, 15…).",
  ] },
  { id: "2026-12-02-mochila", date: "2026-12-02", title: "Mochila", items: [
    "🎒 Nova aba Mochila: compre Poção Grande, Bomba de Fogo, Elixir de Fúria, Ficha da Sorte e Antídoto.",
    "Eles vão com você para a masmorra e aparecem na luta; usar não gasta o turno. O que sobrar volta.",
    "Inventário na Mochila: Meus itens, Coleção (o que falta, em %) e Conjuntos (peças que você tem e bônus). Toque num item para ver detalhes e equipar.",
    "O Abismo está pronto para receber um fundo diferente em cada fase de fogo.",
  ] },
  { id: "2026-12-02-abismo-descida", date: "2026-12-02", title: "Abismo sem fim de verdade", items: [
    "O Abismo agora é uma descida só: vença o chefe e continue descendo, até o mascote cair.",
    "Cada profundidade vencida paga inteira, mesmo se você cair depois. O recorde e o ranking contam até onde você chegou.",
    "A cada 3 profundidades o Abismo pega mais fogo: Sombra, Brasa, Chama, Fornalha e Inferno, com a tela ardendo cada vez mais.",
  ] },
  { id: "2026-12-02-andares-9-12", date: "2026-12-02", title: "4 andares novos e correção do ouro", items: [
    "Andar 9 · Geleira Uivante (Urso Glacial), 10 · Pântano das Brumas (Sapo-Rei), 11 · Deserto de Âmbar (Escorpião de Âmbar), 12 · Coração do Vulcão (Draco).",
    "Cada um com chefe, falas, música, inscrições, salas descritas, 3 itens lendários/épicos e conjunto próprio.",
    "Correção: compras agora descontam do ouro total (antes o ouro das masmorras não diminuía).",
    "Correção: a página do mascote não quebra mais ao abrir.",
  ] },
  { id: "2026-12-02-painel", date: "2026-12-02", title: "Novo painel do mascote", items: [
    "Ficha de personagem com nível, anel de evolução, vida, atributos e poder.",
    "Ouro, essência e bilhetes sempre à vista; resumo do dia com entradas, missões, clima, Abismo e ranking.",
    "Áreas em abas: Masmorras, Arsenal, Reino, Cuidar e Feras.",
    "No PC a página usa a tela toda, com a ficha fixa ao lado.",
    "Pronto para receber artes: fundo da ficha por fase, ícones, faixas das abas, classes e clima.",
  ] },
  { id: "2026-12-02-ranking", date: "2026-12-02", title: "Ranking semanal", items: [
    "🏆 Ranking da semana nas masmorras: profundidade do Abismo, chefes e vitórias. Zera toda segunda.",
    "Aparece só o nome do mascote: nada de e-mail ou dados pessoais.",
  ] },
  { id: "2026-12-02-abismo", date: "2026-12-02", title: "Abismo, missões, classes, conjuntos e cassino", items: [
    "🕳️ Abismo infinito: profundidades sem fim, cada vez mais fortes, com recorde (abre depois do andar 3).",
    "📋 3 missões por dia: ouro e um bilhete de sorteio por missão cumprida.",
    "🎟️ Sorteio de classes: Caçador, Guardião, Alquimista, Sombra, Berserker, Apostador e Domador. Cada uma muda o jeito de lutar.",
    "🔗 Conjuntos: 2 ou 3 itens do mesmo andar dão bônus extras.",
    "🐾 Sua fera domada ativa entra na luta e ataca a cada 3 turnos.",
    "🎰 Vinte-e-um na luta: puxe dados até 21 e cobre um golpe com a força acumulada. Estourou, leva dano.",
  ] },
  { id: "2026-12-02-modos", date: "2026-12-02", title: "Modo Heroico, clima do dia e mais entradas", items: [
    "6 entradas por dia (eram 3).",
    "💀 Modo Heroico nos andares já vencidos: inimigos +45%, ouro ×2, essência ×1,5 e item garantido no chefe (de um andar mais alto).",
    "Clima do dia: Lua de Sangue, Névoa, Fartura, Águas Vivas, Fúria das Feras, Calmaria ou Eclipse. Cada um muda as regras.",
  ] },
  { id: "2026-12-02-atributos", date: "2026-12-02", title: "4 atributos novos e itens únicos", items: [
    "Roubo de vida: cura uma parte do dano que você causa.",
    "Espinhos: o inimigo leva de volta uma parte do dano que causa em você.",
    "Esquiva: chance de o golpe inimigo errar.",
    "Regeneração: vida a cada turno.",
    "Nenhum item tem a mesma combinação de atributos que outro do mesmo espaço.",
  ] },
  { id: "2026-12-02-musica", date: "2026-12-02", title: "Música nas masmorras", items: [
    "Cada chefe tem o seu tema: o Golem é lento e pesado, o Grifo voa, a Serpe rasteja em notas cromáticas.",
    "Fundo calmo enquanto você explora.",
    "Vinheta de vitória ao vencer o chefe.",
  ] },
  { id: "2026-12-02-chefes", date: "2026-12-02", title: "Chefes com segunda fase e falas", items: [
    "Trilha sonora própria dos chefes, que acelera e ganha tambores na fúria (cada andar num tom).",
    "Abaixo de metade da vida, o chefe entra em fúria: +30% de ataque, só golpes fortes, aura vermelha e selo FASE 2.",
    "Cada chefe fala na entrada, ao entrar em fúria e ao cair.",
    "Arena viva: partículas no ar com a cor de cada andar, sombras no chão e personagens respirando.",
  ] },
  { id: "2026-12-02-impacto", date: "2026-12-02", title: "Luta com mais impacto", items: [
    "Entrada cinematográfica dos chefes.",
    "Mascote e inimigo avançam a cada golpe; no crítico a tela congela, dá zoom e clareia.",
    "Com pouca vida, a borda da tela pulsa em vermelho.",
    "Vitória e derrota com animação de peso.",
  ] },
  { id: "2026-12-02-dados", date: "2026-12-02", title: "Luta com dado e itens com personalidade", items: [
    "Dado d20 do turno: ele rola antes de você escolher a ação. 1 erra, 15+ é forte, 20 é crítico.",
    "3 fichas por masmorra para rolar o dado de novo (toque no dado).",
    "Itens da mesma raridade agora têm variações: Equilibrado, Focado, Invertido, Versátil e Brutal.",
  ] },
  { id: "2026-12-02-masmorra", date: "2026-12-02", title: "Masmorras mais vivas", items: [
    "5 habilidades novas na loja: Regenerar, Presas Tóxicas, Contra-ataque, Rajada de Garras e Grito de Guerra.",
    "Cada habilidade tem a sua animação na luta.",
    "Barra de vida na exploração: encostar nos bichos tira vida; a investida derruba e eles deixam moedas e corações.",
    "Algumas masmorras escondem um 🎁 item no chão.",
    "Bichos em pixel art e inimigos maiores no mapa.",
  ] },
  { id: "2026-12-01-loja", date: "2026-12-01", title: "Loja, treino e habilidades", items: [
    "Loja em vitrine com busca, filtros e destaque do dia.",
    "Treino de atributos com ouro e loja de habilidades.",
    "Masmorras pagam 60% mais ouro.",
  ] },
  { id: "2026-12-01-descobertas", date: "2026-12-01", title: "Descobertas e diário", items: [
    "Eventos no mapa: fonte, baú, altar, explorador ferido e inscrições.",
    "Diário de descobertas e o explorador que volta mais fundo.",
    "Texturas próprias para cada andar.",
  ] },
];

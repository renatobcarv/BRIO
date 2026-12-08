// Conversa da consulta: o que o treinador e a nutricionista respondem a cada resposta. Puro e testável.
export type Who = "treino" | "dieta";
export const GREET: Record<Who, string> = {
  treino: "Fala! Eu sou o Augusto, seu treinador. Vou te fazer umas perguntas rápidas pra montar uma periodização que caiba na sua vida, não na de outra pessoa.",
  dieta: "Oi, eu sou a Helena, sua nutricionista. Com o treino definido, vou ajustar a comida pra ele render. Prometo que é rápido.",
};

/** Abertura quando a conversa é só de dieta (página Dieta). */
export const GREET_DIET = "Oi, eu sou a Helena, sua nutricionista. Vamos montar (ou ajustar) a sua dieta: objetivo, peso alvo, rotina e o que você gosta de comer. É rápido.";

/** Reação curta e humana à resposta (ou null para seguir direto). `a` = respostas até agora, para reagir com contexto. */
export function reactTo(key: string, val: unknown, a: Record<string, unknown> = {}): string | null {
  const v = typeof val === "string" ? val.trim() : val;
  const n = Number(v);
  switch (key) {
    case "goal": return ({
      powerbuilding: "Força e estética juntas. Os básicos pesados ficam na frente e o volume vem atrás pra dar forma.",
      forca: "Força, então. Vamos medir o progresso pela barra, não pelo espelho. Isso exige paciência: o número sobe em degraus.",
      hipertrofia: "Hipertrofia. O segredo não é treino mirabolante: é volume bem distribuído e carga subindo devagar, por meses.",
      recomposicao: "Recomposição é o caminho mais lento e o mais honesto: a balança quase não mexe, mas a fita métrica e as fotos mudam.",
      emagrecimento: "Emagrecer com treino de força é diferente de só perder peso. O músculo que você mantém é o que segura o resultado depois.",
      condicionamento: "Condicionamento: fôlego e força juntos. Vou deixar o treino denso, com descansos mais curtos.",
      hibrido: "Híbrido. Dá pra ser forte e correr bem, desde que a corrida forte não caia na véspera de perna.",
    } as Record<string, string>)[String(v)] ?? "Anotado.";
    case "runs": return n >= 5 ? `${v} corridas é bastante junto com musculação. Vou deixar quase todas leves, conversando, senão as pernas não recuperam.` : `${v} corridas. A maioria leve e uma forte, longe dos dias de perna.`;
    case "runGoal": return v === "21k" ? "Meia maratona. O longão cresce aos poucos, uns 10% por semana, que é o limite seguro pros tendões." : v === "saude" ? "Fôlego e saúde: corrida leve, no ritmo em que dá pra conversar, faz quase todo o trabalho." : `${v}: entram tiros no ritmo de prova uma vez por semana. O resto é base leve.`;
    case "style": return v === "oldschool" ? "Old school. Poucos exercícios, barra pesada e séries retas. Simples não é fácil." : "Moderno. Máquinas e polias deixam você chegar perto da falha com mais segurança.";
    case "focus": return v === "geral" ? "Equilibrado. Nenhum grupo fica pra trás." : v === "big3" ? "Os três básicos. Cada um aparece com um dia pesado, um de volume e um de técnica." : `Especialização no ${v}. Ele vai aparecer mais vezes na semana, e o resto entra em manutenção.`;
    case "level": return v === "iniciante" ? "Você está na melhor fase: quase tudo funciona e a carga sobe toda semana. Vou começar com menos volume pra você aprender o movimento." : v === "avancado" ? "Experiente. Agora cada ganho custa mais, então volume, rodízio e deload precisam ser bem planejados." : "Base boa. Daqui pra frente o progresso vem de organização: blocos, deload e carga anotada.";
    case "days": return n <= 3 ? `${v} dias que você cumpre valem mais que 6 pela metade. Vou usar corpo inteiro, pra cada músculo treinar ${v}× por semana.` : n >= 6 ? "6 dias é muito compromisso. Vou dividir bem para cada músculo descansar 48 h, mas se a vida apertar, me avise e a gente reduz." : `${v} dias. Dá pra dividir em superior e inferior, com cada músculo 2× por semana.`;
    case "minutes": return n <= 30 ? "30 minutos: só os básicos, sem enfeite. Bem feito, rende mais do que parece." : n <= 45 ? "Treino curto e direto. Os compostos vêm primeiro e o que sobrar de tempo vai pros acessórios." : n >= 90 ? "90 minutos é bastante. Vou usar o tempo com descanso decente entre séries pesadas, não com exercício a mais." : "Tempo bom. Cabe o principal e os acessórios sem correria.";
    case "bench": case "squat": case "deadlift": return v ? "Anotado. Vou comparar com seu peso pra te dizer o nível com sinceridade, e tirar daqui as primeiras cargas." : null;
    case "equipment": return v === "casa" ? "Em casa dá certo, sim. A progressão vem de variação mais difícil e mais repetições, não de anilha." : v === "halteres" ? "Halteres e banco resolvem quase tudo. Só as costas pedem criatividade." : "Academia completa: posso escolher o melhor exercício pra cada padrão.";
    case "priority": { const l = Array.isArray(v) ? v.length : 0; return !l ? "Sem prioridade: tudo cresce junto." : l > 2 ? `${l} prioridades. Vou dar o extra a todas, mas ele fica dividido. Se uma importar mais, vale escolher só ela no próximo ciclo.` : `Prioridade anotada: ${l === 1 ? "esse grupo ganha" : "esses grupos ganham"} séries extras e entram mais cedo no treino, quando você está inteiro.`; }
    case "sleep": return n < 6 ? "Menos de 6 horas é o maior freio do seu progresso, maior que qualquer treino. Vou começar com menos volume, e dormir mais vira parte do plano." : n < 7 ? "Sono um pouco curto. Vou segurar o volume no começo. Meia hora a mais de sono vale mais que um suplemento." : "Sono em dia. É aí que o músculo cresce de fato.";
    case "stress": return v === "alto" ? "Obrigado pela sinceridade. Estresse gasta a mesma recuperação que o treino, então começo mais leve e a gente sobe quando a vida acalmar." : v === "medio" ? "Normal. Nas semanas de pico, prefira manter a carga e tirar uma série do que faltar." : null;
    case "injuries": return v ? "Obrigado por avisar. Vou marcar os exercícios com atenção. Dor aguda é sinal pra parar e trocar, não pra insistir." : null;
    case "weeks": return n >= 16 ? `${v} semanas: dá pra três ciclos, com rodízio de exercícios entre eles. Tempo de ver mudança de verdade.` : n <= 8 ? `${v} semanas: um ciclo e deload. No fim a gente reavalia e segue.` : `${v} semanas. Dois ciclos, tempo suficiente pra mudança aparecer nas fotos.`;
    case "dietGoal": return v === "perder" ? "Emagrecer com déficit moderado e proteína alta. Fome extrema não é sinal de que está funcionando, é sinal de que vai parar logo." : v === "ganhar" ? "Ganhar músculo com superávit pequeno. Se a barriga crescer mais rápido que a carga na barra, a gente ajusta." : v === "recomp" ? "Secar e definir. Proteína alta, déficit pequeno e paciência: a balança engana, as fotos não." : "Manter: comer bem pra treinar bem e recuperar.";
    case "sex": return null;
    case "age": return n >= 50 ? "Depois dos 50 a proteína vira ainda mais importante: vou subir a meta e dividir bem entre as refeições." : n >= 40 ? "Com a idade a recuperação muda um pouco e a proteína fica mais importante. Vou considerar isso." : n > 0 && n < 18 ? "Ainda em crescimento: nada de déficit agressivo. Vou ser conservadora." : null;
    case "cm": return null;
    case "kg": return a.cm ? `Com ${a.cm} cm e ${v} kg já consigo calcular seu gasto do dia.` : "Com peso e altura eu calculo seu gasto calórico.";
    case "targetKg": {
      const now = Number(a.kg), d = n - now;
      if (!v) return "Sem meta de peso. Vou guiar pelo objetivo e pelas fotos.";
      if (!now) return "Anotado. Vou calcular o ritmo seguro pra chegar lá.";
      if (Math.abs(d) < 0.5) return "Você já está no peso. Então o foco é composição: menos gordura, mais músculo.";
      const pace = d < 0 ? now * 0.0075 : now * 0.0035, w = Math.ceil(Math.abs(d) / pace);
      return `${Math.abs(d).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg ${d < 0 ? "a perder" : "a ganhar"}. No ritmo seguro, umas ${w} semanas. Vou calcular certinho.`;
    }
    case "dietWeeks": return v ? "Se der pra chegar nesse prazo com segurança, ótimo. Se não, eu te mostro o prazo real em vez de prometer o impossível." : null;
    case "trainDays": return Number(v) === 0 ? "Sem treino, a dieta faz o trabalho sozinha. Fica mais difícil manter músculo, mas dá." : null;
    case "meals": return `${v} refeições. Vou dividir a proteína entre elas, uns 25 a 40 g em cada.`;
    case "likes": return v ? "Vou montar o cardápio em volta disso. Dieta boa é a que você aguenta seguir." : null;
    case "dislikes": return v ? "Fica fora, prometo." : null;
    case "restrictions": return v ? "Restrição anotada. Troco o que for preciso sem perder proteína." : null;
    case "budget": return v === "economico" ? "Dá pra comer muito bem gastando pouco: ovo, frango, feijão e aveia são proteína barata e de qualidade." : v === "livre" ? "Ótimo, dá pra variar bastante. Mas a base continua simples." : null;
    case "cook": return v === "pouco" ? "Marmita, então. Duas horas no domingo e a semana está resolvida. Vou montar tudo e te mostrar o plano." : "Fechado. Vou montar tudo e te mostrar o plano completo.";
    default: return null;
  }
}
/** Passagem de vez entre especialistas. */
export const HANDOFF = "Treino desenhado. Vou te passar pra Helena, nossa nutricionista, que cuida da parte que faz o treino render.";

# Arte da masmorra explorável (pedido para o gerador de imagens)

Branch: `main` · Pasta: `public/masmorra/` · Formato: **WebP**.
O jogo funciona sem estas artes (chão e parede desenhados em código). Ao subir os arquivos com estes nomes, o jogo usa a arte sozinho.

## Estilo
- **Pixel art top-down** (vista de cima, levemente inclinada, como RPGs 16-bit), paleta escura de masmorra: pedra fria, musgo, luz âmbar de tocha.
- Sem texto, sem personagens nas texturas.

## Arquivos

| Arquivo | Tamanho | O que é |
|---|---|---|
| `chao.webp` | 64×64 | Chão de pedra **contínuo (seamless/tileable)**, lajotas escuras com pequenas rachaduras. Precisa encaixar com ele mesmo em todos os lados. |
| `parede.webp` | 64×64 | **Face da parede** vista de frente: tijolos de pedra escura, borda de cima mais clara, base em sombra. Tileable na horizontal. |
| `topo.webp` | 64×64 | **Topo da parede** visto de cima: quase preto, textura sutil de pedra. Tileable. |

## Dica
Peça "seamless tileable texture, 64x64 pixel art, top-down dungeon" e teste repetindo a imagem lado a lado antes de subir.

## Texturas por andar

Cada andar pode ter o próprio chão e parede. Salve em `public/masmorra/<andar>/chao.webp`, `parede.webp` e `topo.webp`, todos com **64×64**, pixel art top-down 16-bit, **seamless (tileable)**, sem texto e sem personagens. Se algum arquivo faltar, o jogo usa a textura geral de `public/masmorra/`.

Prompt base (cole antes de cada pedido): *"Pixel art 16-bit top-down game tile, 64x64, seamless tileable texture, dark dungeon palette, no text, no characters, no symbols, flat even lighting."*

| Andar | Pasta | chao.webp | parede.webp | topo.webp |
|---|---|---|---|---|
| 1 · Toca do Golem | `1/` | cascalho cinza e lajotas quebradas, pó de pedra | blocos de granito grosso empilhados | rocha cinza quase preta |
| 2 · Bosque dos Lobos | `2/` | terra escura com folhas secas e raízes finas | troncos e raízes trançados formando parede | copa de folhas verde-escuro quase preta |
| 3 · Lamaçal do Javali | `3/` | lama marrom molhada com poças e pegadas | barro seco rachado com pedras incrustadas | barro escuro com musgo |
| 4 · Fenda da Serpe | `4/` | rocha vulcânica com fendas finas e brilho laranja fraco | basalto em colunas | rocha negra com veios roxo-escuros |
| 5 · Rio do Crocodilo | `5/` | pedras lisas de rio sob água rasa azul-esverdeada | pedras de margem com limo | água funda azul-petróleo quase preta |
| 6 · Ninho do Grifo | `6/` | palha e galhos trançados com penas douradas | penhasco de arenito claro com ninhos | céu noturno azul-escuro com nuvens sutis |
| 7 · Forja do Titã | `7/` | placas de ferro com rebites e brasas nas frestas | tijolos refratários vermelho-escuros, calor | metal escuro com brilho laranja nas bordas |
| 8 · Portão do Guardião | `8/` | mármore escuro polido com veios prateados | colunas de mármore com frisos geométricos simples | pedra azul-noite com reflexo frio |

Evite cruzes, runas, pentagramas ou símbolos religiosos/ocultos nos desenhos (frisos só geométricos).

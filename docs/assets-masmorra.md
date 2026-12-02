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

## Andares 9 a 12 (novos)

Use o mesmo prompt base de estilo do painel (`docs/assets-painel.md`).

### Capas dos andares — `public/cards/masmorras/<andar>.webp` (1600×900, cena épica, sem texto)
| Andar | Pedido |
|---|---|
| `9.webp` Geleira Uivante | A frozen glacier canyon at night, blue ice caves, howling blizzard, a giant white bear silhouette on a ridge |
| `10.webp` Pântano das Brumas | A misty swamp with twisted trees, green glowing lights over still water, a giant toad on a mossy throne of roots |
| `11.webp` Deserto de Âmbar | Golden desert ruins half buried in sand, amber crystals, heat haze, a giant amber scorpion on a dune |
| `12.webp` Coração do Vulcão | Inside a volcano crater, rivers of lava, falling ash, a young fire drake (dragon-like beast) roaring |

### Feras novas — `public/bestiario/<id>.webp` (1024×1024, fera inteira de frente, fundo escuro liso) e `public/bestiario/<id>-encontro.webp` (mesma fera em pose de ataque, opcional)
| Arquivo | Pedido |
|---|---|
| `urso.webp` | A massive glacial bear with ice crystal armor on its back and frosty breath, fierce, full body |
| `sapo.webp` | A huge swamp toad king with mossy skin, glowing green eyes and a crown of reeds, full body |
| `escorpiao.webp` | A giant scorpion with a translucent amber shell and glowing golden stinger, full body |
| `draco.webp` | A fire drake made of black rock and glowing magma cracks, small wings, full body (no religious or occult symbols) |

### Texturas do chão — `public/masmorra/<andar>/` (64×64, pixel art 16-bit, seamless)
| Andar | chao.webp | parede.webp | topo.webp |
|---|---|---|---|
| 9 | packed snow and cracked blue ice | frozen stone blocks with icicles | dark blue glacier ice |
| 10 | muddy swamp ground with puddles and moss | twisted wet roots and mud wall | murky green water |
| 11 | warm sand with small amber pebbles | sandstone bricks with amber veins | dark sand dunes in shadow |
| 12 | black basalt with glowing lava cracks | volcanic rock wall with magma seams | dark ash with orange glow |

### Ícones dos 12 itens novos — `public/cards/itens/<id>.webp` (512×512, ícone de item, fundo escuro)
| Arquivo | Pedido |
|---|---|
| `garra-gelo.webp` | A claw weapon made of eternal blue ice |
| `pele-urso.webp` | A thick white bear pelt cloak with frost |
| `cristal-nevasca.webp` | A glowing blizzard crystal with snowflakes inside |
| `lingua-sapo.webp` | A coiled sticky toad tongue whip, green, magical |
| `lodo-brumas.webp` | A swamp amulet with a green mist inside a glass orb |
| `coroa-pantano.webp` | A crown woven from reeds and lily pads with a green gem |
| `ferrao-ambar.webp` | A dagger made from an amber scorpion stinger |
| `carapaca-ambar.webp` | A chest armor plate of polished amber shell |
| `bussola-dunas.webp` | An ornate brass desert compass with an amber needle |
| `escama-draco.webp` | A single black dragon-like scale with glowing magma edges |
| `olho-magma.webp` | A glowing molten orb like a fiery eye in a stone setting |
| `brasa-coracao.webp` | A heart-shaped ember stone glowing orange in a cage of iron |

## Abismo por fase de fogo — `public/masmorra/abismo/` (1920×1080, fundo da luta)
Prompt base + "no demons, no horns, no skulls, no occult symbols". Mesma composição em todas (um abismo de pedra visto de frente, chão de rocha embaixo), só o fogo aumentando.
| Arquivo | Pedido |
|---|---|
| `sombra.webp` | A vast dark stone abyss, cold violet shadows, faint mist, broken stone bridges over a bottomless pit, no fire yet |
| `brasa.webp` | The same stone abyss, now with glowing red embers floating up and thin cracks of orange light in the rocks |
| `chama.webp` | The same abyss with flames licking up from the cracks, smoke, orange light on the stone walls |
| `fornalha.webp` | The same abyss like a giant furnace: rivers of lava below, roaring fire walls, ash falling, red sky |
| `inferno.webp` | The same abyss fully ablaze: a sea of lava, towering pillars of fire, burning ruins, blinding heat haze, apocalyptic but no demons or symbols |

Também o cartão do Abismo no menu: `public/masmorra/abismo.webp` (1024×768) — ver seção do painel.

## Mochila — `public/mochila/<id>.webp` (256×256, ícone com fundo transparente)
| Arquivo | Pedido |
|---|---|
| `pocao_g.webp` | A large round red healing potion flask with a cork, glowing, game icon |
| `bomba.webp` | A round black fire bomb with a lit fuse and sparks, game icon |
| `elixir.webp` | A tall thin flask of bubbling orange fury elixir with steam, game icon |
| `ficha.webp` | A golden lucky token coin with a die engraved, game icon |
| `antidoto.webp` | A small green herbal antidote vial with leaves tied around it, game icon |

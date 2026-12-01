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

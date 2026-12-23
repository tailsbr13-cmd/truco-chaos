# TRUCO CHAOS – O Duelo Paulista

Truco paulista de verdade, com a dramaticidade de um duelo de cartas de anime por cima.
Fan game sem fins lucrativos · **Fase 1 (protótipo jogável)**.

## Como jogar no celular (APK)

1. Abra a aba **Actions** (ou **Releases**) deste repositório.
2. Baixe o arquivo `truco-chaos.apk` da compilação mais recente.
3. No Android, permita "instalar apps de fontes desconhecidas" e instale.

Cada `push` na branch `main` gera um APK novo automaticamente (`.github/workflows/android.yml`).

## Rodar no computador

Qualquer servidor estático serve: `npx http-server www -p 8080` e abra `http://localhost:8080`.

## O que já existe (Fase 1)

- Tela inicial no estilo abertura de jogo de luta (JOGAR · OPÇÕES · EXTRAS).
- Seleção estilo KOF com 10 espaços: 3 duelistas liberados e 7 bloqueados (prontos para receber novos personagens).
- Truco paulista completo, 1 contra 1:
  - vira e manilhas (Paus/Zap > Copas > Espadas > Ouros);
  - 3 vazas, com as regras de empate;
  - truco, seis, nove e doze (aceitar, correr ou aumentar);
  - mão de onze e mão de ferro;
  - partida até 12.
- Camada **Chaos**: cada carta tem um efeito e cada naipe uma habilidade (Caos, Proteção, Precisão, Aposta). Os efeitos custam cargas (2 por mão), nunca mexem em manilhas e nunca garantem vitória. Podem ser desligados nas opções.
- IA com 3 níveis (Fácil, Normal, Difícil).
- Visão em primeira pessoa: o adversário sentado à frente, suas cartas na mão, animações por naipe, close nos olhos no truco e câmera lenta nas jogadas decisivas.
- Cena secreta "O Duelo Interrompido" (Natsuki × Miku).
- Extras: galeria de personagens, animações desbloqueáveis, enciclopédia de cartas, livro de regras, histórico de partidas e conquistas.
- Opções: volume, animações (completas, rápidas ou desligadas), dificuldade, controles, efeitos Chaos e vibração.

## Estrutura

```
www/
  index.html, css/style.css
  js/truco/rules.js     regras do truco paulista (sem interface, testável em Node)
  js/truco/effects.js   efeitos Chaos das cartas e naipes
  js/truco/ai.js        IA adversária
  js/data/characters.js elenco (10 espaços: preencha um bloqueado para adicionar personagem)
  js/stage.js           cena 3D (three.js): arena, mesa, poses, cartas e efeitos
  js/match.js           controlador da partida e cinemáticas
  js/main.js            telas e navegação
  assets/models/*.glb   modelos 3D · assets/poses.json  biblioteca de poses
test/                   simulação de milhares de partidas IA × IA (npm test)
```

## Próximas fases (do documento de conceito)

- **Fase 2:** Chaos Gauge e habilidades supremas de cada personagem, mais animações por naipe, dublagens e provocações.
- **Fase 3:** mais 7 personagens, novas habilidades e animações especiais, conquistas e conteúdos secretos.

## Créditos e licenças

- Modelos da **Natsuki** e da **Hatsune Miku** (low poly): Yume Kurohime, Sketchfab, licença **CC-BY 4.0**.
- Modelo da **Trixie Lulamoon**: fornecido pelo dono do projeto.
- Personagens pertencem aos respectivos donos (Team Salvato, Crypton Future Media e Hasbro). Este é um fan game gratuito, sem fins lucrativos.
- [three.js](https://threejs.org) (MIT). Fontes Anton e DM Sans (SIL Open Font License, em `www/fonts`).
- Trilha e efeitos sonoros: sintetizados no próprio jogo.

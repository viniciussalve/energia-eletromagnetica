# Vetor Sonoro — Bússola Sonora Centrada na Cabeça em *Idle*

Aplicação web interativa que transforma o som do microfone, da aba/tela do dispositivo ou de arquivos de áudio/vídeo em vetores de força acumulados ao redor de um ponto central orientado na **postura neutra (*idle*) da cabeça humana**.

## Referencial da Cabeça em *Idle*

Considerando a cabeça em **idle** (vista superior, olhando diretamente para frente sem pender para os lados — *roll* = $0^\circ$ —, sem inclinação vertical — *pitch* = $0^\circ$ — e sem rotação — *yaw* = $0^\circ$):

| Direção anatômica | Azimute relativo à cabeça | Ângulo no canvas | Letra na bússola |
| --- | :---: | :---: | :---: |
| **Frente** (nariz) | $0^\circ$ | $-90^\circ$ (cima) | **F** |
| **Direita** (orelha direita) | $+90^\circ$ | $0^\circ$ (direita) | **D** |
| **Trás** (nuca) | $180^\circ$ | $+90^\circ$ (baixo) | **T** |
| **Esquerda** (orelha esquerda) | $-90^\circ$ | $180^\circ$ (esquerda) | **E** |

## Mapeamento Psicoacústico (Blauert + Teoria Duplex)

O mapeamento implementado em [`dist/directions.js`](dist/directions.js) e [`dist/input.js`](dist/input.js) combina dois regimes físicos:

### 1. Faixas de frequência em captura mono (Bandas de Blauert e HRTF/Pinna)

Para sinais mono (ou quando $L = R$), as 5 bandas são distribuídas com **simetria bilateral estrita** em torno da cabeça em *idle* (um espectro uniforme resulta em componente lateral $dx = 0$ e resultante apontando para frente):

| Banda | Faixa (Hz) | Azimute em *idle* | Região na bússola | Fundamento psicoacústico |
| --- | :---: | :---: | --- | --- |
| **Graves** | 35 – 250 | $-145^\circ$ | Trás-esquerda | Difração omnidirecional / campo envolvente (LFN) |
| **Graves médios** | 250 – 600 | $-42^\circ$ | Frente-esquerda | 1ª banda frontal de Blauert (300–500 Hz) |
| **Médios** | 600 – 1600 | $+145^\circ$ | Trás-direita | Banda traseira de Blauert (~1 kHz) |
| **Médios agudos** | 1600 – 4800 | $0^\circ$ | **Frente** | 2ª banda frontal / ressonância da concha auricular (2–5 kHz) |
| **Agudos** | 4800 – 12000 | $+42^\circ$ | Frente-direita | Pistas espectrais da *pinna* / elevação (~8 kHz) |

*(As fontes `mic` e `device` recebem um pequeno deslocamento simétrico de $\pm 8^\circ$ para permanecerem visualmente distinguíveis na mesma frequência sem deslocar a média.)*

### 2. Lateralização estéreo/binaural (Teoria Duplex: ITD + ILD)

Quando a captura possui dois canais distintos ($L \neq R$):
- **Abaixo de 1,6 kHz** (`Graves`, `Graves médios`, `Médios`): prioriza a **Diferença Interaural de Tempo (ITD)** por correlação cruzada normalizada ($\pm 660\,\mu\text{s}$ pelo modelo esférico de Woodworth), combinada com ILD.
- **A partir de 1,6 kHz** (`Médios agudos`, `Agudos`): prioriza a **Diferença Interaural de Nível (ILD)** entre as bandas dos canais esquerdo e direito.
- As setas se deslocam dinamicamente para **Esquerda ($-90^\circ$)** ou **Direita ($+90^\circ$)** conforme o lado dominante, exibindo o rótulo direcional correspondente no gráfico de influência acumulada.

## Pesquisa Científica e Qualidade de Vida

Veja o levantamento completo de artigos científicos sobre localização espacial por frequência, efeitos do ruído de baixa frequência, paisagens sonoras restauradoras (ISO 12913) e aplicações práticas do Vetor Sonoro para melhoria da qualidade de vida em:

- [docs/PESQUISA-FREQUENCIA-E-QUALIDADE-DE-VIDA.md](docs/PESQUISA-FREQUENCIA-E-QUALIDADE-DE-VIDA.md)

## Como Executar Localmente e Rodar os Testes

### Servidor estático local

```bash
python3 -m http.server 8000 -d dist
```

Depois abra `http://localhost:8000` em um navegador moderno com suporte a Web Audio API.

### Testes automatizados

Requer Node.js ($\ge 20$):

```bash
npm test
```

Os testes cobrem:
- `test/head-directions.test.mjs`: coordenadas da cabeça em *idle*, simetria bilateral, bandas de Blauert, ILD e ITD estéreo, e divisão explícita de canais.
- `test/motion.test.mjs`, `test/stimuli.test.mjs`, `test/replay-audio.test.mjs`, `test/trail.test.mjs`: motor vetorial, câmera, captura, trilha e replay de áudio.

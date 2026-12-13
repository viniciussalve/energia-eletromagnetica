# Pesquisa Científica: Frequência Sonora, Localização pela Cabeça em *Idle* e Qualidade de Vida

Este documento sintetiza a fundamentação científica aplicada ao **Vetor Sonoro** — tanto para o mapeamento espacial das setas em relação à postura neutra da cabeça (*idle*) quanto para o uso prático desta bússola sonora na promoção da saúde, ergonomia cognitiva, acessibilidade e qualidade de vida.

---

## 1. Por que as frequências apontam como na cabeça em *idle*?

Na postura **idle** (vista superior da cabeça olhando diretamente para frente a $0^\circ$, sem rotação *yaw*, sem inclinação lateral *roll* e sem inclinação vertical *pitch*), a localização auditiva humana depende de dois mecanismos físicos e psicoacústicos distintos:

1. **Diferenças interaurais (Teoria Duplex — plano horizontal esquerda/direita):** diferenças no tempo de chegada (**ITD**) e no nível sonoro (**ILD**) entre os dois ouvidos.
2. **Pistas espectrais monoculares/HRTF (plano mediano frente/trás/acima):** filtragem causada pela geometria assimétrica do pavilhão auricular (*pinna*), cabeça e torso quando a cabeça permanece parada.

### Artigos e referências fundamentais

- **Blauert, J. (1969/70; 1997).** *Sound localization in the median plane* / *Spatial Hearing: The Psychophysics of Human Sound Localization* (Revised Edition, MIT Press).  
  - **Achado central:** Em experimentos com cabeça fixa no plano mediano, Blauert demonstrou que a percepção de **frente**, **trás** ou **acima** está associada a **bandas direcionais de frequência**, independentemente da posição física real da fonte quando não há movimento da cabeça:
    - Faixas em torno de **300–500 Hz** e **3–5 kHz** induzem fortemente percepção **frontal**.
    - A faixa em torno de **1 kHz** (especialmente ~800–1600 Hz) apresenta >80% de julgamentos para a direção **traseira**.
    - Faixas agudas em torno de **~8 kHz** associam-se à percepção de **elevação / acima** e filtragem da *pinna*.
- **Macpherson, E. A., & Middlebrooks, J. C. (2002).** *Listener weighting of cues for lateral angle: the duplex theory of sound localization revisited.* *Journal of the Acoustical Society of America (JASA)*, 111(5 Pt 1):2219–2236.  
  - DOI: `10.1121/1.1471898` | PMID: [12051442](https://pubmed.ncbi.nlm.nih.gov/12051442/)  
  - **Achado central:** Revisitou a Teoria Duplex em espaço auditivo virtual com HRTFs individuais. Demonstrou que ouvintes atribuem **alto peso ao ITD** e baixo peso ao ILD em estímulos de **baixa frequência** e banda larga, enquanto o **ILD domina** a lateralização esquerda/direita em estímulos de **alta frequência** (acima de ~1,5–1,6 kHz).
- **Goupell, M. J., Majdak, P., & Laback, B. (2010).** *Median-plane sound localization as a function of the number of spectral channels using a channel vocoder.* *JASA*.  
  - PMCID: [PMC3061453](https://pmc.ncbi.nlm.nih.gov/articles/PMC3061453/)  
  - **Achado central:** A discriminação frente-trás e de elevação no plano mediano depende da modulação espectral em bandas largas provocada pela *pinna*, cabeça e torso, destacando canais espaciais de alta frequência na faixa de **2,8–16 kHz**.
- **Hartmann, W. M. et al. (2026).** *Front-back sound level differences for human heads and the 1000-Hz lateralization threshold anomaly.* *JASA*, 159(3):1906.  
  - URL: [AIP Publishing / JASA](https://pubs.aip.org/asa/jasa/article/159/3/1906/3382016/Front-back-sound-level-differences-for-human-heads)  
  - **Achado central:** Medições acústicas mostram que, em torno de **800–1500 Hz (pico em 1000 Hz)**, uma fonte atrás da cabeça gera nível sonoro maior na entrada do canal auditivo do que uma fonte à frente em ampla faixa de azimutes, explicando fisicamente a banda traseira de Blauert, enquanto fontes frontais predominam entre **2 e 10 kHz**. O estudo também revisa Perrett & Noble (1997) e Wightman & Kistler (1999): com a **cabeça fixa (*idle*)**, confusões frente-trás são frequentes em baixas frequências, pois o movimento deliberado da cabeça seria necessário para gerar pistas dinâmicas interaurais.

### Síntese implementada no Vetor Sonoro

No arquivo [`dist/directions.js`](../dist/directions.js):
- **Postura de referência (*idle*):** `0°` relativo à cabeça (Frente / nariz) corresponde a `-90°` no canvas (topo da tela); `+90°` é Direita; `180°` é Trás; `-90°` é Esquerda.
- **Modo mono (ou microfone mono):** usa as 5 bandas psicoacústicas bilateralmente simétricas (soma vetorial lateral nula para espectro uniforme, sem pender para nenhum lado):
  - **Graves (35–250 Hz):** $-145^\circ$ (campo envolvente / traseiro-esquerdo, difração omnidirecional em torno da cabeça).
  - **Graves médios (250–600 Hz):** $-42^\circ$ (1ª banda frontal de Blauert, frente-esquerda).
  - **Médios (600–1600 Hz):** $+145^\circ$ (banda traseira de Blauert em ~1 kHz, trás-direita).
  - **Médios agudos (1600–4800 Hz):** $0^\circ$ (2ª banda frontal / ressonância da concha auricular, exatamente à frente).
  - **Agudos (4800–12000 Hz):** $+42^\circ$ (pistas da *pinna* no hemisfério frontal-direito).
- **Modo estéreo / binaural:** quando a captura possui dois canais distintos ($L \neq R$), `dist/input.js` e `dist/directions.js` calculam **ITD** por correlação cruzada normalizada (peso predominante abaixo de 1,6 kHz) e **ILD** por banda espectral (peso predominante $\ge 1{,}6\text{ kHz}$), deslocando as setas continuamente para **Esquerda ($-90^\circ$)** ou **Direita ($+90^\circ$)** em torno da cabeça em *idle*.

---

## 2. Estudos sobre Frequência Sonora, Saúde e Qualidade de Vida

### 2.1 Impactos do ruído de baixa frequência (LFN: 20–500 Hz)

- **Revisão sistemática e meta-análise em *BMC Public Health* (2024).** *Effect of low-frequency noise exposure on cognitive function: a systematic review and meta-analysis.* *BMC Public Health*, 24(1):125.  
  - DOI: `10.1186/s12889-023-17593-5` | PMID: [38195479](https://pubmed.ncbi.nlm.nih.gov/38195479/) | PMCID: [PMC10775542](https://pmc.ncbi.nlm.nih.gov/articles/PMC10775542/)  
  - **Principais achados:** Meta-análise de estudos controlados agrupados em quatro domínios cognitivos demonstrou que a exposição ao ruído de baixa frequência prejudica de forma estatisticamente significativa as **funções cognitivas de ordem superior** (raciocínio lógico, cálculo matemático e processamento de dados), com $SMD = -0{,}37$ (IC 95%: $-0{,}67$ a $-0{,}07$, $Z = 2{,}42$, $p = 0{,}02$, baixa heterogeneidade $I^2 = 29\%$).
- **Estudo ocupacional sobre LFN crônico (2025).** *Effect of Chronic Exposure to Low-Frequency Noise on Musculoskeletal Pain, Psychological Distress, and Quality of Life.*  
  - PMID: [40932088](https://pubmed.ncbi.nlm.nih.gov/40932088/) | PMCID: [PMC12459704](https://pmc.ncbi.nlm.nih.gov/articles/PMC12459704/)  
  - **Principais achados:** Avaliou 256 trabalhadores (119 expostos a LFN de $0\text{–}200\text{ Hz} > 80\text{ dB}$ por $>8\text{ h/dia}$ vs. 137 não expostos). O grupo exposto ao LFN apresentou **maior percepção de dor** ($5{,}04 \pm 1{,}06$ vs. $4{,}64 \pm 1{,}35$, $p = 0{,}008$), maiores escores de **ansiedade** (SAS: $28{,}16 \pm 6{,}23$ vs. $26{,}31 \pm 5{,}77$, $p = 0{,}014$) e **depressão** (SDS: $29{,}57 \pm 5{,}34$ vs. $28{,}16 \pm 4{,}89$, $p = 0{,}028$), além de redução significativa na **função fisiológica da qualidade de vida** (SF-36: $42{,}48 \pm 6{,}08$ vs. $44{,}26 \pm 6{,}12$, $p = 0{,}020$).
- **LFN, sono e estresse urbano:**  
  - *Is Enough Attention Paid to the Health Effects of Low-Frequency Noise?* ([PMC9999102](https://pmc.ncbi.nlm.nih.gov/articles/PMC9999102/)) e Persson Waye, K. (2004, *Noise and Health*, 6(23):87–91) destacam que a OMS reconhece o ruído de baixa frequência (20–500 Hz, típico de motores, tráfego, compressores e HVAC) como problema ambiental que prolonga o tempo para adormecer, fragmenta o sono e altera a resposta de cortisol ao despertar mesmo sem despertar consciente.  
  - *Urban Noise and Psychological Distress: A Systematic Review* ([PMC7560223](https://pmc.ncbi.nlm.nih.gov/articles/PMC7560223/)) estima que ~25% da população da UE sofre perda de qualidade de vida por incômodo sonoro e 5–15% sofrem distúrbios do sono associados ao ruído urbano.

### 2.2 Paisagens sonoras positivas, frequências naturais e bem-estar (ISO 12913)

- **Buxton, R. T. et al. (2021).** *A synthesis of health benefits of natural sounds and their distribution in national parks.* *PNAS*, 118(14):e2013097118.  
  - DOI: `10.1073/pnas.2013097118` | PMID: [33753555](https://pubmed.ncbi.nlm.nih.gov/33753555/) | PMCID: [PMC8040792](https://pmc.ncbi.nlm.nih.gov/articles/PMC8040792/)  
  - **Principais achados:** Síntese de 38 estudos e meta-análise de 18 estudos demonstraram que a exposição a sons naturais melhora desfechos de saúde, afeto positivo e desempenho cognitivo, e reduz estresse, incômodo e dor percebida. **Sons de água** apresentaram o maior efeito médio sobre saúde e afeto positivo, enquanto **cantos de pássaros** tiveram o maior efeito na redução de estresse e incômodo.
- **Stobbe, E., Sundermann, J., Ascone, L., & Kühn, S. (2022).** *Birdsongs alleviate anxiety and paranoia in healthy participants.* *Scientific Reports*, 12(1):16414.  
  - DOI: `10.1038/s41598-022-20841-0` | PMID: [36229489](https://pubmed.ncbi.nlm.nih.gov/36229489/) | PMCID: [PMC9561536](https://pmc.ncbi.nlm.nih.gov/articles/PMC9561536/)  
  - **Principais achados:** Experimento randomizado com 295 adultos comparando 6 minutos de canto de pássaros contra ruído de tráfego. Cantos de pássaros reduziram significativamente **ansiedade** e **ideação paranoide** (tamanhos de efeito médios), e paisagens ricas em espécies também reduziram depressividade, enquanto o ruído de tráfego aumentou depressividade.
- **Aletta, F., Oberman, T., & Kang, J. (2018).** *Associations between Positive Health-Related Effects and Soundscapes Perceptual Constructs: A Systematic Review.* *IJERPH*, 15(11):2392.  
  - PMCID: [PMC6266166](https://pmc.ncbi.nlm.nih.gov/articles/PMC6266166/)  
  - **Principais achados:** Revisão sistemática PRISMA alinhada à norma **ISO 12913-1** mostrando que paisagens sonoras percebidas como agradáveis e calmas associam-se estatisticamente a melhor saúde autorrelatada (em estudos populacionais) e recuperação fisiológica mais rápida de estressores ambientais (em estudos experimentais).
- **Paisagens sonoras naturais e variabilidade da frequência cardíaca (HRV):**  
  - *Enhancing Psychophysiological Well-Being Through Nature-Based Soundscapes* ([PMC11726612](https://pmc.ncbi.nlm.nih.gov/articles/PMC11726612/)) demonstrou em ensaio cruzado randomizado ($n=53$) que apenas **10 minutos** de paisagem sonora baseada na natureza elevaram significativamente a **HRV** (indicando maior ativação parassimpática) e reduziram frequência cardíaca, frequência respiratória e sintomas de ansiedade.
  - *Human Auditory Ecology: Extending Hearing Research to the Perception of Natural Soundscapes* (2023, [PMC10658775](https://pmc.ncbi.nlm.nih.gov/articles/PMC10658775/)) destaca o papel das pistas binaurais (ITD, ILD e HRTF) na percepção ecológica e restauradora de paisagens sonoras reais.

### 2.3 Visualização direcional do som para acessibilidade (DHH)

- **Jain, D. et al. (2020) — *SoundWatch*** & **Guo, A. et al. (2020) — *HoloSound*** (ACM *ASSETS* 2020): demonstram que representar visualmente a ocorrência, intensidade e direção de eventos sonoros em torno do ouvinte aumenta a autonomia, segurança situacional e bem-estar de pessoas surdas ou com deficiência auditiva (DHH) em ambientes domésticos e urbanos.

---

## 3. Como usar esta bússola sonora para melhorar a qualidade de vida

Com as setas alinhadas à referência da cabeça em *idle* e à separação espectral/binaural, o **Vetor Sonoro** pode ser usado como ferramenta prática em cinco frentes:

1. **Auditoria de higiene acústica e mitigação de ruído de baixa frequência (LFN):**
   - Ligue o microfone no quarto, escritório ou sala de aula.
   - Se a seta de **Graves (35–250 Hz)** dominar continuamente o gráfico de *Influência acumulada* e puxar o rastro de forma persistente (por ex., zumbido de ar-condicionado, geladeira, transformador ou tráfego externo), você identifica objetivamente a carga de LFN que a literatura associa à fadiga cognitiva (`PMC10775542`), fragmentação do sono e maior estresse (`PMC12459704`).
   - Use esse retorno visual para reposicionar a estação de trabalho, vedar janelas ou ativar barreiras/mascaramento acústico, verificando em tempo real se o vetor de graves encolhe.

2. **Substituição sensorial e consciência situacional para pessoas surdas ou com perda auditiva (DHH):**
   - Em um notebook ou celular sobre a mesa (ou conectado a um microfone estéreo/binaural orientado na mesma direção da cabeça), a bússola exibe imediatamente **de que lado** (Esquerda, Frente, Direita ou Trás) e em **qual faixa espectral** (voz em 250–4800 Hz, alarmes/campainhas em 1600–12000 Hz, impactos graves em 35–250 Hz) um som está ocorrendo.
   - O modo **Solo** (clicando em uma seta ou no botão de direção do gráfico) permite isolar visualmente uma banda de interesse, inspirando-se em princípios de *SoundWatch* e *HoloSound*.

3. **Curadoria e biofeedback de paisagens sonoras restauradoras (ISO 12913):**
   - Ao reproduzir gravações binaurais de chuva, riachos ou cantos de pássaros (ou captar o ambiente em um parque/janela aberta), observe o equilíbrio na bússola:
     - Paisagens restauradoras apresentam distribuição suave nas faixas **Médios agudos / Agudos** (canto de pássaros, folhas ao vento) e movimento orgânico sem picos abruptos de **Graves (LFN)** de tráfego.
     - O equilíbrio entre vetores evita o "puxão" agressivo em uma única direção, ajudando a construir trilhas e ambientes que favorecem recuperação de estresse e aumento do tônus parassimpático (Buxton et al., 2021; Stobbe et al., 2022; `PMC11726612`).

4. **Ergonomia cognitiva e manejo de sobrecarga sensorial (TDAH / TEA / trabalho focado):**
   - Pessoas sensíveis a ruído frequentemente sentem esgotamento sem saber qual componente do ambiente está drenando atenção.
   - Gravando um trecho curto do ambiente de trabalho no **Vetor Sonoro**, o painel de **Influência acumulada** revela em porcentagem quais bandas (ex.: vozes humanas de fundo em *Médios* vs. ventilação em *Graves*) dominam o espaço sonoro, orientando ajustes como uso de abafadores seletivos ou ruído rosa/água para mascaramento.

5. **Treino perceptivo de localização espacial e calibração estéreo:**
   - Usando fones ou arquivos estéreo/binaurais (como o botão de áudio do dispositivo / arquivo local), é possível observar como mudanças de **ITD** (atraso temporal em baixas frequências) e **ILD** (diferença de nível em médias-altas) deslocam as setas entre Esquerda (`-90°`), Frente (`0°`) e Direita (`+90°`), servindo como ferramenta didática para psicoacústica, mixagem espacial e testes de simetria de sistemas de áudio.

(function () {
  "use strict";

  const STORAGE_KEYS = {
    settings: "pausamente-sos.settings.v2",
    stats: "pausamente-sos.stats.v2",
  };

  const defaultSettings = {
    soundEnabled: true,
    vibrationEnabled: true,
    reducedMotion: false,
    largeText: false,
    darkMode: false,
    lowStimulus: false,
    theme: "ocean",
    volume: 0.45,
  };

  const defaultStats = {
    sos: 0,
    breath: 0,
    challenge: 0,
    impulse: 0,
    sensory: 0,
  };

  const settings = readStorage(STORAGE_KEYS.settings, defaultSettings);
  const stats = readStorage(STORAGE_KEYS.stats, defaultStats);

  const phases426 = [
    { label: "Inspire", seconds: 4, className: "inhale", tone: 392 },
    { label: "Segure", seconds: 2, className: "hold", tone: 330 },
    { label: "Expire", seconds: 6, className: "exhale", tone: 262 },
  ];

  const breathOptions = [
    ["ansiedade", "Respiracao para ansiedade", "Ritmo lento para reduzir o alarme."],
    ["raiva", "Respiracao para raiva", "Expiracao longa antes de responder."],
    ["panico", "Respiracao para panico leve", "Uma etapa por vez, sem pressa."],
    ["foco", "Respiracao para foco", "Menos ruido, mais presenca."],
    ["silenciosa", "Respiracao silenciosa", "Sem sons, apenas visual."],
    ["com-som", "Respiracao com som", "Tom suave acompanhando o ciclo."],
  ];

  const impulseChoices = [
    "Vou responder com raiva",
    "Quero desistir",
    "Quero trocar de tarefa",
    "Estou impaciente",
    "Quero discutir",
    "Quero comprar por impulso",
    "Quero abrir rede social",
    "Estou acelerado",
  ];

  const impulseActions = [
    "Esperar 30 segundos",
    "Escrever antes de enviar",
    "Beber agua",
    "Guardar o celular",
    "Responder depois",
    "Respirar 1 minuto",
  ];

  const phraseCategories = {
    paciencia: [
      "Antes de responder, respire.",
      "Voce pode esperar mais um pouco.",
      "Uma pausa protege o seu futuro.",
    ],
    raiva: [
      "Voce pode agir com firmeza sem perder o controle.",
      "Forca tambem e conseguir esperar.",
      "Nao responder agora ja e uma decisao.",
    ],
    ansiedade: [
      "Agora e so este momento.",
      "Nem todo pensamento e uma ordem.",
      "Voce pode atravessar esse pico.",
    ],
    impulso: [
      "O primeiro impulso nem sempre e a melhor decisao.",
      "O impulso nao precisa virar acao.",
      "So agora: respire e espere.",
    ],
    foco: [
      "Volte para o corpo. Volte para o agora.",
      "Escolha apenas a proxima acao.",
      "Menos pressa, mais direcao.",
    ],
    coragem: [
      "A calma tambem e uma forma de forca.",
      "Voce nao precisa provar nada agora.",
      "Voce voltou para o controle.",
    ],
    recomeco: [
      "Uma pausa pequena muda a proxima decisao.",
      "Recomecar pequeno ainda e recomecar.",
      "Este minuto pode ser mais leve.",
    ],
  };

  const soundOptions = [
    { id: "breath", label: "Respiracao guiada", file: "assets/calm-loop.mp3", synth: "breath" },
    { id: "rain", label: "Chuva leve", file: "assets/rain.mp3", synth: "rain" },
    { id: "waves", label: "Onda calma", file: "assets/waves.mp3", synth: "wave" },
    { id: "bell", label: "Sino suave", file: "assets/soft-bell.mp3", synth: "bell" },
    { id: "low", label: "Frequencia baixa", file: "assets/calm-loop.mp3", synth: "low" },
    { id: "silence", label: "Silencio", file: "", synth: "silence" },
  ];

  const timers = {};
  let audioContext = null;
  let activeAudio = null;
  let activeSynthStop = null;
  let sosStep = 0;
  let completionCallbacks = [];

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    applySettings();
    renderBreathOptions();
    renderSoundPanel();
    renderSettingsForm();
    renderStats();
    bindNavigation();
    bindActions();
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { ...fallback };
      return { ...fallback, ...JSON.parse(raw) };
    } catch (error) {
      return { ...fallback };
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // WebView can disable storage in rare configurations. The app remains usable without persistence.
    }
  }

  function bindNavigation() {
    document.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.view));
    });

    document.querySelector("[data-open-settings]").addEventListener("click", () => showView("settings"));
    document.getElementById("closeSheet").addEventListener("click", closeSheet);
    document.getElementById("sheetBackdrop").addEventListener("click", closeSheet);
    document.getElementById("closeSos").addEventListener("click", closeSos);
  }

  function bindActions() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      handleAction(button.dataset.action);
    });
  }

  function handleAction(action) {
    unlockAudio();
    if (action === "sos") return startSos();
    if (action === "breath") return openBreathMenu();
    if (action === "impulse") return openImpulse();
    if (action === "challenge") return startChallenge();
    if (action === "anger") return openAnger();
    if (action === "anxiety") return openAnxiety();
    if (action === "body") return openBody();
    if (action === "mind") return openMind();
    if (action === "phrase") return openPhrase();
    if (action === "sounds") {
      showView("sounds");
      return;
    }
  }

  function showView(id) {
    document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === id));
    document.querySelectorAll(".nav-button[data-view]").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === id);
    });
    document.getElementById("main").focus({ preventScroll: true });
  }

  function renderBreathOptions() {
    const container = document.getElementById("breathOptions");
    container.innerHTML = "";
    breathOptions.forEach(([id, title, text]) => {
      const button = document.createElement("button");
      button.className = "choice-button";
      button.type = "button";
      button.innerHTML = `<strong>${escapeHtml(title)}</strong><br><small>${escapeHtml(text)}</small>`;
      button.addEventListener("click", () => startBreathSession({ id, title, cycles: id === "foco" ? 4 : 5 }));
      container.appendChild(button);
    });
  }

  function openBreathMenu() {
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Respiracao</span>
        <h2>Escolha o ritmo de agora.</h2>
        <p>O som so comeca apos este toque.</p>
      </div>
      <div class="option-list">
        ${breathOptions
          .map(
            ([id, title, text]) =>
              `<button class="choice-button" type="button" data-breath-option="${id}"><strong>${title}</strong><br><small>${text}</small></button>`,
          )
          .join("")}
      </div>
    `);
    document.querySelectorAll("[data-breath-option]").forEach((button) => {
      button.addEventListener("click", () => {
        const option = breathOptions.find(([id]) => id === button.dataset.breathOption);
        startBreathSession({ id: option[0], title: option[1], cycles: option[0] === "foco" ? 4 : 5 });
      });
    });
  }

  function startBreathSession(config) {
    closeSheet(false);
    let cycle = 1;
    let phaseIndex = 0;
    let remaining = phases426[0].seconds;
    const soundAllowed = settings.soundEnabled && config.id !== "silenciosa";
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Respirar agora</span>
        <h2>${escapeHtml(config.title)}</h2>
      </div>
      <div class="practice-stage">
        <div class="breath-circle inhale" id="breathCircle">
          <div class="circle-copy">
            <span id="breathLabel">Inspire</span>
            <strong id="breathTime">4</strong>
            <small id="breathCycle">Ciclo 1 de ${config.cycles}</small>
          </div>
        </div>
      </div>
      <div class="button-row">
        <button class="secondary-button" type="button" id="pauseBreath">Pausar</button>
        <button class="secondary-button" type="button" id="muteBreath">Silenciar</button>
        <button class="primary-button" type="button" id="repeatBreath">Repetir</button>
      </div>
    `);

    const tick = () => {
      const phase = phases426[phaseIndex];
      updateBreathUi(phase, remaining, cycle, config.cycles);
      if (soundAllowed) playTone(phase.tone, 0.16, 0.035);
      remaining -= 1;
      if (remaining < 0) {
        phaseIndex = (phaseIndex + 1) % phases426.length;
        if (phaseIndex === 0) cycle += 1;
        if (cycle > config.cycles) {
          clearNamedTimer("breath");
          increment("breath");
          playBell();
          vibrate([30, 40, 30]);
          document.getElementById("sheetContent").innerHTML = completionContent(
            "Voce concluiu um ciclo de regulacao.",
            [
              ["Respirar novamente", () => startBreathSession(config)],
              ["Fazer 30 segundos", startChallenge],
              ["Voltar ao inicio", () => closeSheet()],
            ],
          );
          return;
        }
        remaining = phases426[phaseIndex].seconds;
      }
    };

    tick();
    timers.breath = setInterval(tick, 1000);
    document.getElementById("pauseBreath").addEventListener("click", () => clearNamedTimer("breath"));
    document.getElementById("muteBreath").addEventListener("click", () => {
      settings.soundEnabled = false;
      save(STORAGE_KEYS.settings, settings);
      applySettings();
    });
    document.getElementById("repeatBreath").addEventListener("click", () => startBreathSession(config));
  }

  function updateBreathUi(phase, remaining, cycle, totalCycles) {
    const circle = document.getElementById("breathCircle");
    if (!circle) return;
    circle.className = `breath-circle ${phase.className}`;
    circle.style.setProperty("--phase-duration", `${phase.seconds}s`);
    document.getElementById("breathLabel").textContent = phase.label;
    document.getElementById("breathTime").textContent = String(Math.max(0, remaining));
    document.getElementById("breathCycle").textContent = `Ciclo ${cycle} de ${totalCycles}`;
  }

  function startSos() {
    closeSheet(false);
    unlockAudio();
    vibrate(45);
    playTone(220, 0.22, 0.025);
    sosStep = 0;
    document.getElementById("sosOverlay").hidden = false;
    renderSosStep();
  }

  function renderSosStep() {
    const progress = document.getElementById("sosProgress");
    progress.innerHTML = Array.from({ length: 5 }, (_, index) => `<span class="${index <= sosStep ? "active" : ""}"></span>`).join("");
    const content = document.getElementById("sosContent");

    if (sosStep === 0) {
      content.innerHTML = `
        <div class="practice-stage">
          <div class="pulse-circle">
            <div class="circle-copy"><span>Pausa</span></div>
          </div>
        </div>
        <h2>Voce nao precisa resolver tudo agora.</h2>
        <p>Agora, apenas respire.</p>
        <button class="primary-button full" type="button" id="sosNext">Comecar respiracao</button>
      `;
      document.getElementById("sosNext").addEventListener("click", () => {
        sosStep = 1;
        renderSosStep();
      });
      return;
    }

    if (sosStep === 1) {
      renderSosBreath();
      return;
    }

    if (sosStep === 2) {
      content.innerHTML = `
        <h2>Aterramento sensorial</h2>
        <p>Toque, acompanhe e confirme presenca.</p>
        <div class="practice-stage">
          <button class="tap-circle" type="button" id="sosTapCircle"><span>Toque quando expandir</span></button>
        </div>
        <div class="wave-track" aria-label="Acompanhe a onda com os olhos"></div>
        <div class="step-cards">
          ${["Card visual", "Ponto luminoso", "Estou aqui"].map((text) => `<button class="choice-button" type="button">${text}</button>`).join("")}
        </div>
        <button class="primary-button full" type="button" id="sosNext">Continuar</button>
      `;
      content.querySelectorAll(".choice-button, #sosTapCircle").forEach((button) => {
        button.addEventListener("click", () => {
          button.classList.add("done");
          vibrate(18);
        });
      });
      document.getElementById("sosNext").addEventListener("click", () => {
        sosStep = 3;
        renderSosStep();
      });
      return;
    }

    if (sosStep === 3) {
      const sosPhrases = [
        "Esse pico vai passar.",
        "Voce esta seguro neste instante.",
        "O impulso nao precisa virar acao.",
        "So agora: respire e espere.",
        "Voce voltou para o controle.",
        "Uma pausa pequena muda a proxima decisao.",
      ];
      let index = 0;
      content.innerHTML = `
        <h2 id="sosPhrase">${sosPhrases[0]}</h2>
        <p>Uma frase por vez. Sem resolver tudo agora.</p>
        <button class="secondary-button full" type="button" id="nextSosPhrase">Proxima frase</button>
        <button class="primary-button full" type="button" id="sosNext">Finalizar SOS</button>
      `;
      document.getElementById("nextSosPhrase").addEventListener("click", () => {
        index = (index + 1) % sosPhrases.length;
        document.getElementById("sosPhrase").textContent = sosPhrases[index];
        speak(sosPhrases[index]);
      });
      document.getElementById("sosNext").addEventListener("click", () => {
        sosStep = 4;
        increment("sos");
        playBell();
        renderSosStep();
      });
      return;
    }

    content.innerHTML = `
      <h2>Voce voltou para o agora.</h2>
      <p>Escolha a saida mais simples.</p>
      <div class="choice-grid">
        <button class="primary-button" type="button" id="sosBetter">Estou melhor</button>
        <button class="secondary-button" type="button" id="sosRepeat">Repetir SOS</button>
        <button class="secondary-button" type="button" id="sosMinute">Respirar mais 1 minuto</button>
        <button class="secondary-button" type="button" id="sos30">Fazer 30 segundos</button>
        <button class="secondary-button" type="button" id="sosPhraseButton">Receber frase de forca</button>
      </div>
    `;
    document.getElementById("sosBetter").addEventListener("click", closeSos);
    document.getElementById("sosRepeat").addEventListener("click", startSos);
    document.getElementById("sosMinute").addEventListener("click", () => {
      closeSos();
      startBreathSession({ id: "com-som", title: "Respirar mais 1 minuto", cycles: 5 });
    });
    document.getElementById("sos30").addEventListener("click", () => {
      closeSos();
      startChallenge();
    });
    document.getElementById("sosPhraseButton").addEventListener("click", () => {
      closeSos();
      openPhrase();
    });
  }

  function renderSosBreath() {
    const content = document.getElementById("sosContent");
    let cycle = 1;
    let phaseIndex = 0;
    let remaining = phases426[0].seconds;
    const totalCycles = 5;

    content.innerHTML = `
      <div class="practice-stage">
        <div class="breath-circle inhale" id="sosBreathCircle">
          <div class="circle-copy">
            <span id="sosBreathLabel">Inspire</span>
            <strong id="sosBreathTime">4</strong>
            <small id="sosBreathCycle">Ciclo 1 de 5</small>
          </div>
        </div>
      </div>
      <div class="button-row">
        <button class="secondary-button" type="button" id="pauseSosBreath">Pausar</button>
        <button class="secondary-button" type="button" id="muteSos">Silenciar</button>
      </div>
    `;

    const tick = () => {
      const phase = phases426[phaseIndex];
      const circle = document.getElementById("sosBreathCircle");
      if (!circle) return;
      circle.className = `breath-circle ${phase.className}`;
      circle.style.setProperty("--phase-duration", `${phase.seconds}s`);
      document.getElementById("sosBreathLabel").textContent = phase.label;
      document.getElementById("sosBreathTime").textContent = String(Math.max(0, remaining));
      document.getElementById("sosBreathCycle").textContent = `Ciclo ${cycle} de ${totalCycles}`;
      if (settings.soundEnabled) playTone(phase.tone, 0.15, 0.032);
      remaining -= 1;
      if (remaining < 0) {
        phaseIndex = (phaseIndex + 1) % phases426.length;
        if (phaseIndex === 0) cycle += 1;
        if (cycle > totalCycles) {
          clearNamedTimer("sos");
          sosStep = 2;
          vibrate([25, 35, 25]);
          renderSosStep();
          return;
        }
        remaining = phases426[phaseIndex].seconds;
      }
    };

    tick();
    timers.sos = setInterval(tick, 1000);
    document.getElementById("pauseSosBreath").addEventListener("click", () => clearNamedTimer("sos"));
    document.getElementById("muteSos").addEventListener("click", () => {
      settings.soundEnabled = false;
      save(STORAGE_KEYS.settings, settings);
      applySettings();
    });
  }

  function closeSos() {
    clearNamedTimer("sos");
    document.getElementById("sosOverlay").hidden = true;
  }

  function openImpulse() {
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Frear impulso</span>
        <h2>Qual impulso apareceu?</h2>
      </div>
      <div class="option-list">
        ${impulseChoices.map((choice) => `<button class="choice-button" type="button" data-impulse="${choice}">${choice}</button>`).join("")}
      </div>
    `);
    document.querySelectorAll("[data-impulse]").forEach((button) => {
      button.addEventListener("click", () => renderPare(button.dataset.impulse));
    });
  }

  function renderPare(choice) {
    increment("impulse");
    document.getElementById("sheetContent").innerHTML = `
      <div class="sheet-title">
        <span class="eyebrow">PARE</span>
        <h2>${escapeHtml(choice)}</h2>
      </div>
      <div class="step-cards">
        <button class="choice-button" type="button"><strong>P - Pare</strong><br><small>Nao aja ainda.</small></button>
        <button class="choice-button" type="button"><strong>A - Acolha</strong><br><small>O sentimento e forte, mas nao precisa comandar voce.</small></button>
        <button class="choice-button" type="button"><strong>R - Respire</strong><br><small>Inspire por 4. Expire por 6.</small></button>
        <button class="choice-button" type="button"><strong>E - Escolha</strong><br><small>Escolha uma acao menor e mais segura.</small></button>
      </div>
      <h3>Acoes seguras</h3>
      <div class="option-list">
        ${impulseActions.map((action) => `<button class="choice-button" type="button" data-impulse-action="${action}">${action}</button>`).join("")}
      </div>
    `;
    document.querySelectorAll("[data-impulse-action]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.textContent.includes("30")) return startChallenge();
        if (button.textContent.includes("Respirar")) return startBreathSession({ id: "impulso", title: "Respirar 1 minuto", cycles: 5 });
        button.classList.add("done");
        vibrate(20);
      });
    });
  }

  function startChallenge() {
    closeSheet(false);
    let remaining = 30;
    const phrases = [
      "Nao reaja ainda.",
      "Voce esta criando espaco.",
      "O impulso sobe e depois desce.",
      "Continue aqui.",
      "Voce ainda esta no controle.",
      "Escolha com mais calma.",
    ];
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">30 segundos</span>
        <h2>Fique apenas aqui.</h2>
      </div>
      <div class="practice-stage">
        <button class="tap-circle" type="button" id="rhythmTap">
          <div class="circle-copy">
            <span id="challengePhrase">${phrases[0]}</span>
            <strong id="challengeTime">30</strong>
          </div>
        </button>
      </div>
      <div class="progress-bar"><span id="challengeProgress"></span></div>
      <div class="button-row">
        <button class="secondary-button" type="button" id="challengeMute">Silenciar</button>
        <button class="secondary-button" type="button" id="challengeStop">Pausar</button>
      </div>
    `);

    document.getElementById("rhythmTap").addEventListener("click", () => {
      vibrate(12);
      if (settings.soundEnabled) playTone(330, 0.08, 0.02);
    });
    document.getElementById("challengeMute").addEventListener("click", () => {
      settings.soundEnabled = false;
      save(STORAGE_KEYS.settings, settings);
      applySettings();
    });
    document.getElementById("challengeStop").addEventListener("click", () => clearNamedTimer("challenge"));

    timers.challenge = setInterval(() => {
      remaining -= 1;
      const elapsed = 30 - remaining;
      const phraseIndex = Math.min(5, Math.floor(elapsed / 5));
      document.getElementById("challengeTime").textContent = String(Math.max(0, remaining));
      document.getElementById("challengePhrase").textContent = phrases[phraseIndex];
      document.getElementById("challengeProgress").style.width = `${(elapsed / 30) * 100}%`;
      if (settings.soundEnabled) playTone(300 + elapsed * 2, 0.055, 0.018);
      if (remaining === 20 || remaining === 10) vibrate(18);
      if (remaining <= 0) {
        clearNamedTimer("challenge");
        increment("challenge");
        playBell();
        vibrate([25, 45, 25]);
        document.getElementById("sheetContent").innerHTML = completionContent(
          "Voce criou uma pausa. Isso ja muda a proxima decisao.",
          [
            ["Repetir 30 segundos", startChallenge],
            ["Agora vou respirar", () => startBreathSession({ id: "com-som", title: "Respirar agora", cycles: 5 })],
            ["Receber frase", openPhrase],
            ["Estou melhor", closeSheet],
            ["Ainda preciso de ajuda", startSos],
          ],
        );
      }
    }, 1000);
  }

  function openAnger() {
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Raiva</span>
        <h2>A raiva pede reacao. Voce vai escolher direcao.</h2>
      </div>
      <div class="option-list">
        ${["Nao responder agora", "Soltar a tensao", "Respirar forte e lento", "Esperar antes de falar", "Escrever e nao enviar"]
          .map((text) => `<button class="choice-button" type="button">${text}</button>`)
          .join("")}
      </div>
      <button class="primary-button full" type="button" id="angerExercise">Iniciar exercicio corporal</button>
    `);
    document.querySelectorAll(".choice-button").forEach((button) => button.addEventListener("click", () => button.classList.add("done")));
    document.getElementById("angerExercise").addEventListener("click", startAngerExercise);
  }

  function startAngerExercise() {
    const steps = ["Inspire.", "Feche as maos por 3 segundos.", "Solte.", "Expire.", "Repita com menos forca."];
    let index = 0;
    let rounds = 1;
    document.getElementById("sheetContent").innerHTML = `
      <div class="sheet-title"><span class="eyebrow">Corpo</span><h2 id="angerStep">${steps[0]}</h2><p id="angerRound">Rodada 1 de 3</p></div>
      <div class="practice-stage"><div class="pulse-circle"><span>Soltar</span></div></div>
      <button class="primary-button full" type="button" id="nextAnger">Proximo</button>
    `;
    document.getElementById("nextAnger").addEventListener("click", () => {
      index += 1;
      if (index >= steps.length) {
        index = 0;
        rounds += 1;
        vibrate(20);
      }
      if (rounds > 3) {
        increment("sensory");
        document.getElementById("sheetContent").innerHTML = completionContent("Forca tambem e conseguir esperar.", [["Fechar", closeSheet], ["Respirar", () => startBreathSession({ id: "raiva", title: "Respiracao para raiva", cycles: 5 })]]);
        return;
      }
      document.getElementById("angerStep").textContent = steps[index];
      document.getElementById("angerRound").textContent = `Rodada ${rounds} de 3`;
    });
  }

  function openAnxiety() {
    const cards = ["5 coisas que vejo", "4 coisas que sinto", "3 sons que percebo", "2 pontos de apoio no corpo", "1 frase segura"];
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Ansiedade</span>
        <h2>Agora e so este momento.</h2>
        <p>Toque nos cards em ordem.</p>
      </div>
      <div class="wave-track"></div>
      <div class="option-list">
        ${cards.map((text) => `<button class="choice-button" type="button">${text}</button>`).join("")}
      </div>
      <button class="secondary-button full" type="button" id="anxietySound">Som opcional</button>
    `);
    document.querySelectorAll(".choice-button").forEach((button) => {
      button.addEventListener("click", () => {
        button.classList.add("done");
        increment("sensory");
        vibrate(18);
      });
    });
    document.getElementById("anxietySound").addEventListener("click", () => playSound("waves"));
  }

  function openBody() {
    const actions = ["Pes no chao", "Maos conscientes", "Ombros leves", "Olhar fixo", "Respiracao baixa"];
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Corpo</span>
        <h2>Volte para o corpo.</h2>
        <p>Pressione e segure por 5 segundos.</p>
      </div>
      <div class="wave-track"></div>
      <div class="option-list">
        ${actions.map((text) => `<button class="choice-button hold-button" type="button">${text}</button>`).join("")}
      </div>
      <div class="practice-stage"><button class="tap-circle" type="button" id="bodyTap">Tocar no ritmo</button></div>
    `);
    document.querySelectorAll(".hold-button").forEach(bindHoldButton);
    document.getElementById("bodyTap").addEventListener("click", () => {
      increment("sensory");
      vibrate(12);
      playTone(310, 0.08, 0.018);
    });
  }

  function bindHoldButton(button) {
    let holdTimer = null;
    const start = () => {
      button.textContent = "Segure...";
      holdTimer = setTimeout(() => {
        button.textContent = "Concluido";
        button.classList.add("done");
        increment("sensory");
        vibrate([20, 30, 20]);
      }, 5000);
    };
    const cancel = () => {
      if (holdTimer) clearTimeout(holdTimer);
      if (!button.classList.contains("done")) button.textContent = button.dataset.original || button.textContent.replace("Segure...", "");
    };
    button.dataset.original = button.textContent;
    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", cancel);
    button.addEventListener("pointerleave", cancel);
  }

  function openMind() {
    const phrases = [
      "Voce nao precisa vencer todos os pensamentos.",
      "Deixe passar.",
      "Volte para a respiracao.",
      "Agora, menos esforco.",
      "So este minuto.",
    ];
    let index = 0;
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Silencio</span>
        <h2 id="mindPhrase">${phrases[0]}</h2>
        <p>Tela escura, uma frase por vez.</p>
      </div>
      <div class="practice-stage"><div class="breath-circle inhale"><span>Respire</span></div></div>
      <div class="button-row">
        <button class="primary-button" type="button" id="nextMind">Proxima frase</button>
        <button class="secondary-button" type="button" id="mindSound">Som ambiente</button>
      </div>
    `);
    document.getElementById("actionSheet").classList.add("mind-mode");
    document.getElementById("nextMind").addEventListener("click", () => {
      index = (index + 1) % phrases.length;
      document.getElementById("mindPhrase").textContent = phrases[index];
      speak(phrases[index]);
    });
    document.getElementById("mindSound").addEventListener("click", () => playSound("low"));
  }

  function openPhrase() {
    const categories = Object.keys(phraseCategories);
    const first = nextPhrase(categories[0]);
    openSheet(`
      <div class="sheet-title">
        <span class="eyebrow">Frase</span>
        <h2 id="phraseText">${first}</h2>
      </div>
      <div class="option-list">
        ${categories.map((category) => `<button class="choice-button" type="button" data-phrase-category="${category}">${category}</button>`).join("")}
      </div>
      <div class="button-row">
        <button class="primary-button" type="button" id="readPhrase">Ler em voz alta</button>
        <button class="secondary-button" type="button" id="newPhrase">Nova frase</button>
      </div>
    `);
    let activeCategory = categories[0];
    document.querySelectorAll("[data-phrase-category]").forEach((button) => {
      button.addEventListener("click", () => {
        activeCategory = button.dataset.phraseCategory;
        document.getElementById("phraseText").textContent = nextPhrase(activeCategory);
      });
    });
    document.getElementById("newPhrase").addEventListener("click", () => {
      document.getElementById("phraseText").textContent = nextPhrase(activeCategory);
    });
    document.getElementById("readPhrase").addEventListener("click", () => speak(document.getElementById("phraseText").textContent));
  }

  function nextPhrase(category) {
    const list = phraseCategories[category];
    return list[Math.floor(Math.random() * list.length)];
  }

  function renderSoundPanel() {
    const panel = document.getElementById("soundPanel");
    panel.innerHTML = "";
    soundOptions.forEach((sound) => {
      const button = document.createElement("button");
      button.className = "choice-button";
      button.type = "button";
      button.textContent = sound.label;
      button.addEventListener("click", () => playSound(sound.id));
      panel.appendChild(button);
    });
    document.getElementById("volumeControl").value = String(settings.volume);
    document.getElementById("volumeControl").addEventListener("input", (event) => {
      settings.volume = Number(event.target.value);
      save(STORAGE_KEYS.settings, settings);
      if (activeAudio) activeAudio.volume = settings.volume;
    });
    document.getElementById("pauseSound").addEventListener("click", stopSound);
    document.getElementById("muteSound").addEventListener("click", () => {
      settings.soundEnabled = false;
      save(STORAGE_KEYS.settings, settings);
      stopSound();
      applySettings();
    });
  }

  function playSound(id) {
    unlockAudio();
    stopSound();
    const sound = soundOptions.find((item) => item.id === id);
    if (!sound || sound.id === "silence") {
      document.getElementById("soundStatus").textContent = "Silencio ativo.";
      return;
    }

    if (settings.soundEnabled && sound.file) {
      const audio = new Audio(sound.file);
      activeAudio = audio;
      audio.loop = sound.id !== "bell";
      audio.volume = settings.volume;
      audio.play()
        .then(() => {
          document.getElementById("soundStatus").textContent = `${sound.label} ativo.`;
        })
        .catch(() => startSyntheticSound(sound));
      return;
    }
    startSyntheticSound(sound);
  }

  function startSyntheticSound(sound) {
    stopSound();
    if (!settings.soundEnabled) return;
    if (sound.synth === "bell") {
      playBell();
      document.getElementById("soundStatus").textContent = "Sino suave sintetico.";
      return;
    }
    const ctx = unlockAudio();
    if (!ctx) return;
    const gain = ctx.createGain();
    gain.gain.value = settings.volume * 0.08;
    gain.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = sound.synth === "rain" ? "triangle" : "sine";
    osc.frequency.value = sound.synth === "low" ? 96 : sound.synth === "wave" ? 174 : 220;
    osc.connect(gain);
    osc.start();
    activeSynthStop = () => {
      try {
        osc.stop();
        osc.disconnect();
        gain.disconnect();
      } catch (error) {
        // Audio nodes can already be stopped by the platform.
      }
    };
    document.getElementById("soundStatus").textContent = `${sound.label} sintetico ativo.`;
  }

  function stopSound() {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    if (activeSynthStop) {
      activeSynthStop();
      activeSynthStop = null;
    }
    const status = document.getElementById("soundStatus");
    if (status) status.textContent = "Nenhum som ativo.";
  }

  function renderSettingsForm() {
    const form = document.getElementById("settingsForm");
    Object.entries(settings).forEach(([key, value]) => {
      if (!form.elements[key]) return;
      if (form.elements[key].type === "checkbox") form.elements[key].checked = Boolean(value);
      else form.elements[key].value = value;
    });
    form.addEventListener("change", () => {
      settings.soundEnabled = form.elements.soundEnabled.checked;
      settings.vibrationEnabled = form.elements.vibrationEnabled.checked;
      settings.reducedMotion = form.elements.reducedMotion.checked;
      settings.largeText = form.elements.largeText.checked;
      settings.darkMode = form.elements.darkMode.checked;
      settings.lowStimulus = form.elements.lowStimulus.checked;
      settings.theme = form.elements.theme.value;
      save(STORAGE_KEYS.settings, settings);
      applySettings();
    });
  }

  function applySettings() {
    document.body.classList.remove("theme-night", "theme-forest", "theme-dawn", "theme-minimal");
    if (settings.theme !== "ocean") document.body.classList.add(`theme-${settings.theme}`);
    document.body.classList.toggle("dark-mode", settings.darkMode);
    document.body.classList.toggle("reduced-motion", settings.reducedMotion);
    document.body.classList.toggle("large-text", settings.largeText);
    document.body.classList.toggle("low-stimulus", settings.lowStimulus);
  }

  function renderStats() {
    document.getElementById("statsRow").innerHTML = [
      ["SOS", stats.sos],
      ["Respiracoes", stats.breath],
      ["30s", stats.challenge],
      ["Impulsos", stats.impulse],
    ]
      .map(([label, value]) => `<article class="stat-card"><small>${label}</small><strong>${value}</strong></article>`)
      .join("");
  }

  function increment(key) {
    stats[key] = (stats[key] || 0) + 1;
    save(STORAGE_KEYS.stats, stats);
    renderStats();
  }

  function openSheet(html) {
    clearAllTimers();
    document.getElementById("actionSheet").classList.remove("mind-mode");
    document.getElementById("sheetContent").innerHTML = html;
    document.getElementById("sheetBackdrop").hidden = false;
    document.getElementById("actionSheet").hidden = false;
  }

  function closeSheet(clearTimers = true) {
    if (clearTimers) clearAllTimers();
    document.getElementById("sheetBackdrop").hidden = true;
    document.getElementById("actionSheet").hidden = true;
    document.getElementById("actionSheet").classList.remove("mind-mode");
  }

  function completionContent(message, buttons) {
    completionCallbacks = buttons.map((button) => button[1]);
    return `
      <div class="sheet-title">
        <span class="eyebrow">Concluido</span>
        <h2>${escapeHtml(message)}</h2>
      </div>
      <div class="option-list">
        ${buttons.map(([label], index) => `<button class="${index === 0 ? "primary-button" : "secondary-button"} full" type="button" data-complete-index="${index}">${escapeHtml(label)}</button>`).join("")}
      </div>
    `;
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-complete-index]");
    if (!button) return;
    const callback = completionCallbacks[Number(button.dataset.completeIndex)];
    if (callback) callback();
  });

  function clearNamedTimer(name) {
    if (timers[name]) {
      clearInterval(timers[name]);
      timers[name] = null;
    }
  }

  function clearAllTimers() {
    Object.keys(timers).forEach(clearNamedTimer);
  }

  function unlockAudio() {
    if (!settings.soundEnabled) return null;
    try {
      if (!audioContext) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        audioContext = new AudioCtor();
      }
      if (audioContext.state === "suspended") audioContext.resume();
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function playTone(frequency, duration, gainValue) {
    if (!settings.soundEnabled) return;
    const ctx = unlockAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, settings.volume * gainValue), ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.03);
    } catch (error) {
      // Audio is optional. Silent failure preserves the emergency flow.
    }
  }

  function playBell() {
    playTone(660, 0.42, 0.05);
    setTimeout(() => playTone(880, 0.36, 0.035), 90);
  }

  function speak(text) {
    try {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pt-BR";
      utterance.rate = 0.92;
      utterance.pitch = 0.95;
      utterance.volume = settings.soundEnabled ? settings.volume : 0;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      // Speech synthesis is optional and may be unavailable in some WebViews.
    }
  }

  function vibrate(pattern) {
    if (!settings.vibrationEnabled || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      // Vibration is optional in browsers and Android WebView.
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
})();

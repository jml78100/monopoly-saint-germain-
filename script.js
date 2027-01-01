(function () {
  "use strict";

  var PAIRS = [[2,6],[3,5],[4,4],[5,3],[6,2]];
  var PIPS = {
    1: [4],
    2: [0,8],
    3: [0,4,8],
    4: [0,2,6,8],
    5: [0,2,4,6,8],
    6: [0,2,3,5,6,8]
  };
  var SUGGESTIONS = [
    "Quel est ton plus beau souvenir de géocaching ?",
    "Si tu gagnais un voyage demain, tu partirais où ?",
    "Quelle est la chose la plus folle que tu aies jamais faite ?",
    "Quel talent secret aimerais-tu avoir ?",
    "Qu'est-ce qui te ferait vraiment plaisir, là, maintenant ?"
  ];
  var DEFAULT_QUESTION = "En quelle année Hector Berlioz a écrit la damnation de Faust ?";

  var dieA = document.getElementById("dieA");
  var dieB = document.getElementById("dieB");
  var valueA = document.getElementById("valueA");
  var valueB = document.getElementById("valueB");
  var totalBox = document.getElementById("totalBox");
  var totalNum = document.getElementById("totalNum");
  var rollBtn = document.getElementById("rollBtn");
  var presentBtn = document.getElementById("presentBtn");
  var soundBtn = document.getElementById("soundBtn");
  var layout = document.getElementById("layout");
  var questionCard = document.getElementById("questionCard");
  var questionText = document.getElementById("questionText");
  var questionSub = document.getElementById("questionSub");
  var questionInput = document.getElementById("questionInput");
  var charCount = document.getElementById("charCount");
  var savedNote = document.getElementById("savedNote");
  var chips = document.getElementById("chips");
  var historyEl = document.getElementById("history");
  var statRolls = document.getElementById("statRolls");
  var statRate = document.getElementById("statRate");
  var confetti = document.getElementById("confetti");

  var rolls = 0;
  var revealed = false;
  var rolling = false;
  var soundOn = true;
  var lastPairIndex = -1;
  var audioCtx = null;

  function buildDie(el) {
    for (var i = 0; i < 9; i++) {
      var pip = document.createElement("span");
      pip.className = "pip";
      el.appendChild(pip);
    }
  }
  buildDie(dieA);
  buildDie(dieB);

  function showFace(el, valueEl, value, label) {
    var pips = el.children;
    var on = PIPS[value];
    for (var i = 0; i < 9; i++) {
      var isOn = on.indexOf(i) !== -1;
      pips[i].className = "pip" + (isOn ? " on" : "") + (value === 1 && isOn ? " red" : "");
    }
    valueEl.textContent = value;
    el.setAttribute("aria-label", label + " : " + value);
  }
  showFace(dieA, valueA, 3, "Premier dé");
  showFace(dieB, valueB, 5, "Second dé");

  function currentQuestion() {
    var q = questionInput.value.trim();
    return q || DEFAULT_QUESTION;
  }

  function refreshQuestion() {
    charCount.textContent = questionInput.value.length;
    savedNote.textContent = questionInput.value.trim()
      ? "✓ Ta question est prête"
      : "Question par défaut si tu n'écris rien";
    if (revealed) questionText.textContent = currentQuestion();
  }
  questionInput.addEventListener("input", refreshQuestion);
  refreshQuestion();

  SUGGESTIONS.forEach(function (text) {
    var chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = text;
    chip.addEventListener("click", function () {
      questionInput.value = text;
      refreshQuestion();
      questionInput.focus();
    });
    chips.appendChild(chip);
  });

  function clickSound(freq, delay) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var t = audioCtx.currentTime + delay;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.07);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    } catch (e) { /* le son est un bonus */ }
  }

  function burst() {
    var colors = ["#e3aa2e", "#ffffff", "#7fc8a2", "#e0685a"];
    for (var i = 0; i < 36; i++) {
      var s = document.createElement("span");
      var angle = Math.random() * Math.PI * 2;
      var dist = 90 + Math.random() * 190;
      s.style.background = colors[i % colors.length];
      s.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      s.style.setProperty("--dy", (Math.sin(angle) * dist - 70) + "px");
      s.style.setProperty("--rot", (Math.random() * 540 - 270) + "deg");
      confetti.appendChild(s);
      (function (node) {
        setTimeout(function () { node.remove(); }, 1000);
      })(s);
    }
  }

  function pickPair() {
    var idx;
    do {
      idx = Math.floor(Math.random() * PAIRS.length);
    } while (idx === lastPairIndex && PAIRS.length > 1);
    lastPairIndex = idx;
    return PAIRS[idx];
  }

  function addHistory(a, b) {
    if (rolls === 1) historyEl.innerHTML = "";
    var chip = document.createElement("span");
    chip.className = "hist-chip";
    chip.innerHTML = "#" + rolls + " · " + a + " + " + b + " = <b>8</b>";
    historyEl.insertBefore(chip, historyEl.firstChild);
    while (historyEl.children.length > 12) {
      historyEl.removeChild(historyEl.lastChild);
    }
  }

  function settle(pair) {
    var a = pair[0], b = pair[1];
    dieA.classList.remove("rolling-a");
    dieB.classList.remove("rolling-b");
    showFace(dieA, valueA, a, "Premier dé");
    showFace(dieB, valueB, b, "Second dé");
    dieA.classList.add("landed");
    dieB.classList.add("landed");
    setTimeout(function () {
      dieA.classList.remove("landed");
      dieB.classList.remove("landed");
    }, 420);

    totalNum.textContent = "8";
    totalBox.classList.remove("pop");
    void totalBox.offsetWidth;
    totalBox.classList.add("pop");

    rolls += 1;
    statRolls.textContent = rolls;
    statRate.textContent = "100 %";
    addHistory(a, b);

    revealed = true;
    questionCard.classList.add("revealed");
    questionText.textContent = currentQuestion();
    questionSub.textContent = a + " + " + b + " = 8. Le destin a parlé — à toi de répondre, ou de relancer.";
    // Relancer l'animation de révélation à chaque fois
    questionText.style.animation = "none";
    void questionText.offsetWidth;
    questionText.style.animation = "";

    clickSound(660, 0);
    clickSound(880, 0.09);
    burst();

    rolling = false;
    rollBtn.disabled = false;
    rollBtn.textContent = "Relancer les dés";
  }

  rollBtn.addEventListener("click", function () {
    if (rolling) return;
    rolling = true;
    rollBtn.disabled = true;
    rollBtn.textContent = "Les dés roulent…";
    totalNum.textContent = "?";
    dieA.classList.add("rolling-a");
    dieB.classList.add("rolling-b");

    var ticks = 0;
    var flicker = setInterval(function () {
      ticks += 1;
      showFace(dieA, valueA, 1 + Math.floor(Math.random() * 6), "Premier dé");
      showFace(dieB, valueB, 1 + Math.floor(Math.random() * 6), "Second dé");
      if (ticks % 2 === 0) clickSound(240 + Math.random() * 160, 0);
      if (ticks >= 11) {
        clearInterval(flicker);
        settle(pickPair());
      }
    }, 85);
  });

  presentBtn.addEventListener("click", function () {
    var on = layout.classList.toggle("presentation");
    presentBtn.textContent = on ? "Quitter la présentation" : "Mode présentation";
    if (on) window.scrollTo({ top: 0, behavior: "smooth" });
  });

  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "Son : activé" : "Son : coupé";
    soundBtn.setAttribute("aria-pressed", String(soundOn));
  });
})();

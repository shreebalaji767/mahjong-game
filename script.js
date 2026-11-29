(() => {
  const board = document.getElementById("board");
  const timerEl = document.getElementById("timer");
  const scoreEl = document.getElementById("score");
  const pairsEl = document.getElementById("pairsLeft");
  const messageEl = document.getElementById("message");
  const undoButton = document.getElementById("undoButton");
  const hintButton = document.getElementById("hintButton");
  const shuffleButton = document.getElementById("shuffleButton");
  const modal = document.getElementById("modal");
  const modalTitle = document.getElementById("modalTitle");
  const modalContent = document.getElementById("modalContent");
  const modalEmblem = document.getElementById("modalEmblem");
  const modalAction = document.getElementById("modalAction");
  const soundButton = document.getElementById("soundButton");

  const faces = [
    ["🀇","CHARACTER"],["🀈","CHARACTER"],["🀉","CHARACTER"],["🀊","CHARACTER"],
    ["🀙","CIRCLE"],["🀚","CIRCLE"],["🀛","CIRCLE"],["🀜","CIRCLE"],
    ["🀐","BAMBOO"],["🀑","BAMBOO"],["🀒","BAMBOO"],["🀓","BAMBOO"],
    ["🀀","WIND"],["🀁","WIND"],["🀂","WIND"],["🀃","WIND"],
    ["🀄","DRAGON"],["🀅","DRAGON"],["🀆","DRAGON"],["🀫","FLOWER"],
    ["🀢","SEASON"],["🀣","SEASON"],["🀤","SEASON"],["🀥","SEASON"]
  ];
  let tiles = [], selected = null, history = [], score = 0, elapsed = 0, timer = null, started = false, soundOn = false, audio = null;
  const rows = 6, cols = 8;

  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
  function makeDeck() {
    const deck = [];
    faces.forEach((face, i) => { deck.push({ id: i * 2, face: face[0], label: face[1] }, { id: i * 2 + 1, face: face[0], label: face[1] }); });
    return shuffleArray(deck);
  }
  function isFree(tile, list = tiles) {
    if (!tile || tile.removed) return false;
    const above = list.some(other => !other.removed && other.row === tile.row && other.col === tile.col && other.layer > tile.layer);
    if (above) return false;
    const left = list.some(other => !other.removed && other.row === tile.row && other.col === tile.col - 1 && other.layer === tile.layer);
    const right = list.some(other => !other.removed && other.row === tile.row && other.col === tile.col + 1 && other.layer === tile.layer);
    return !left || !right;
  }
  function freePairs() {
    const free = tiles.filter(t => isFree(t));
    const pairs = [];
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i].face === free[j].face) pairs.push([free[i], free[j]]);
    return pairs;
  }
  function startTimer() {
    if (timer) return;
    timer = setInterval(() => { elapsed++; timerEl.textContent = formatTime(elapsed); }, 1000);
  }
  function formatTime(seconds) { return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0"); }
  function setMessage(text) { messageEl.textContent = text; }
  function updateStats() {
    const remaining = tiles.filter(t => !t.removed).length;
    pairsEl.textContent = String(remaining / 2).padStart(2, "0");
    scoreEl.textContent = String(score).padStart(4, "0");
    undoButton.disabled = history.length === 0;
  }
  function render() {
    board.innerHTML = "";
    tiles.filter(t => !t.removed).sort((a,b) => a.layer - b.layer || a.row - b.row || a.col - b.col).forEach(tile => {
      const free = isFree(tile);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tile" + (free ? "" : " blocked") + (selected && selected.id === tile.id ? " selected" : "");
      button.dataset.id = tile.id;
      button.disabled = !free;
      button.setAttribute("aria-label", (free ? "Free " : "Blocked ") + tile.label + " tile " + tile.face);
      button.innerHTML = '<span class="tile-face"><span class="tile-symbol">' + tile.face + '</span><span class="tile-sub">' + tile.label + '</span></span>';
      button.addEventListener("click", () => choose(tile.id));
      button.style.gridColumn = String(tile.col + 1);
      button.style.gridRow = String(tile.row + 1);
      button.style.zIndex = String(10 + tile.layer * 100 + tile.row);
      if (tile.layer > 0) button.style.transform = 'translate(' + (tile.layer * 5) + 'px,' + (-tile.layer * 5) + 'px)';
      board.appendChild(button);
    });
    updateStats();
  }
  function choose(id) {
    const tile = tiles.find(t => t.id === id);
    if (!tile || !isFree(tile)) return;
    if (!started) { started = true; startTimer(); }
    if (!selected) { selected = tile; render(); setMessage("Now choose its matching tile."); return; }
    if (selected.id === tile.id) { selected = null; render(); setMessage("Tile deselected."); return; }
    if (selected.face === tile.face) {
      history.push({ ids: [selected.id, tile.id], score });
      selected.removed = true; tile.removed = true; score += 100; selected = null;
      render();
      setMessage("A perfect match. The garden is in balance.");
      if (soundOn) playTone(660, .09);
      if (tiles.every(t => t.removed)) win();
      else if (!freePairs().length) setMessage("No open pairs remain. Use Shuffle to continue.");
    } else {
      const previous = selected;
      selected = tile; render();
      setMessage("Those tiles do not match. Try another pair.");
      if (soundOn) playTone(180, .07);
      const old = board.querySelector('[data-id="' + previous.id + '"]');
      if (old) old.classList.add("hinted");
    }
  }
  function playTone(frequency, duration) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.frequency.value = frequency; oscillator.type = "sine";
      gain.gain.setValueAtTime(.035, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + duration);
    } catch (_) {}
  }
  function undo() {
    const move = history.pop();
    if (!move) return;
    move.ids.forEach(id => { const t = tiles.find(item => item.id === id); if (t) t.removed = false; });
    score = move.score; selected = null; render(); setMessage("Previous match restored.");
  }
  function hint() {
    const pairs = freePairs();
    if (!pairs.length) { setMessage("No matching free pair. Try Shuffle."); return; }
    const pair = pairs[Math.floor(Math.random() * pairs.length)];
    render();
    pair.forEach(t => { const el = board.querySelector('[data-id="' + t.id + '"]'); if (el) el.classList.add("hinted"); });
    setMessage("Look for the two glowing tiles.");
  }
  function shuffleRemaining() {
    const remaining = tiles.filter(t => !t.removed);
    const deck = shuffleArray(remaining.map(t => t.face));
    remaining.forEach((tile, i) => tile.face = deck[i]);
    history = []; // A reshuffle changes tile identities, so older undo snapshots are no longer valid.
    selected = null; render(); setMessage("The remaining tiles have been reshuffled.");
    if (soundOn) playTone(420, .12);
  }
  function win() {
    clearInterval(timer); timer = null;
    modalEmblem.textContent = "✦";
    modalTitle.textContent = "Harmony restored";
    modalContent.innerHTML = '<p>You cleared every tile in <strong>' + formatTime(elapsed) + '</strong>.</p><p>Your final score is <strong>' + score + '</strong>. A beautiful game, beautifully played.</p>';
    modalAction.textContent = "Play again";
    modal.classList.remove("hidden");
    setMessage("All tiles cleared. Well played!");
  }
  function newGame() {
    if (timer) clearInterval(timer);
    timer = null; elapsed = 0; score = 0; selected = null; history = []; started = false;
    timerEl.textContent = "00:00";
    const deck = makeDeck();
    tiles = [];
    let index = 0;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const item = deck[index++];
      tiles.push({ ...item, row, col, layer: 0, removed: false });
    }
    // The board uses 24 pairs across six rows and eight columns. Tile thickness and
    // perspective create the 3D presentation; keeping one logical layer preserves fair rules.
    // Guarantee a playable opening by arranging a matching pair at opposite edges.
    const left = tiles.find(t => t.layer === 0 && t.col === 0 && t.row === 0);
    const right = tiles.find(t => t.layer === 0 && t.col === 7 && t.row === 0);
    const matchingPair = tiles.filter(t => t !== left && t !== right).reduce((found, tile, _, all) => {
      if (found) return found;
      const mate = all.find(other => other !== tile && other.face === tile.face);
      return mate ? [tile, mate] : null;
    }, null);
    if (left && right && matchingPair) {
      const oldLeft = left.face, oldRight = right.face, pairFace = matchingPair[0].face;
      left.face = pairFace; right.face = pairFace;
      matchingPair[0].face = oldLeft; matchingPair[1].face = oldRight;
    }
    render();
    setMessage("Choose two identical free tiles to make a match.");
    modal.classList.add("hidden");
  }
  document.getElementById("undoButton").addEventListener("click", undo);
  hintButton.addEventListener("click", hint);
  shuffleButton.addEventListener("click", shuffleRemaining);
  document.getElementById("newGameButton").addEventListener("click", newGame);
  document.getElementById("helpButton").addEventListener("click", () => {
    modalEmblem.textContent = "龍"; modalTitle.textContent = "How to play";
    modalContent.innerHTML = '<p>Match two identical tiles to remove them from the garden.</p><ul><li>A tile is free when no tile covers it.</li><li>It must have an open side on its left or right.</li><li>Clear every pair to complete the puzzle.</li></ul><p>Use Hint for a nudge, Undo to take back a move, or Shuffle to rearrange the remaining tiles.</p>';
    modalAction.textContent = "Let’s play"; modal.classList.remove("hidden");
  });
  document.getElementById("closeModal").addEventListener("click", () => modal.classList.add("hidden"));
  modalAction.addEventListener("click", () => { modal.classList.add("hidden"); if (tiles.every(t => t.removed)) newGame(); });
  soundButton.addEventListener("click", () => { soundOn = !soundOn; soundButton.classList.toggle("sound-on", soundOn); soundButton.setAttribute("aria-label", soundOn ? "Mute sound" : "Enable sound"); setMessage(soundOn ? "Soft game sounds enabled." : "Game sounds muted."); });
  newGame();
})();
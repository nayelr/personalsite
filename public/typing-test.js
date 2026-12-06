(() => {
  const toggle = document.querySelector(".typing-toggle");
  const test = document.getElementById("typing-test");
  const bio = document.querySelector(".bio:not(.typing-test)");
  const passage = test.querySelector(".typing-passage");
  const input = test.querySelector("textarea");
  const status = test.querySelector("[role=status]");
  const glyphs = [];
  let target = "";
  let started = 0;

  // Keep the passage in sync with the visible bio and omit the concealed employer.
  for (const original of bio.querySelectorAll("p")) {
    const copy = original.cloneNode(true);
    const secret = copy.querySelector(".redacted");
    if (secret) {
      secret.previousSibling.textContent = secret.previousSibling.textContent.replace(/\bat\s*$/, "");
      secret.remove();
    }
    const text = copy.textContent.trim().replace(/\s+/g, " ");
    const row = document.createElement("p");
    if (target) {
      const gap = document.createElement("span");
      gap.textContent = " ";
      passage.lastElementChild.append(gap);
      glyphs.push(gap);
      target += " ";
    }
    for (const letter of text) {
      const span = document.createElement("span");
      span.textContent = letter;
      row.append(span);
      glyphs.push(span);
    }
    target += text;
    passage.append(row);
  }
  input.maxLength = target.length;

  function render() {
    const value = input.value;
    let correct = 0;
    glyphs.forEach((span, i) => {
      const match = value[i] === target[i];
      if (match) correct++;
      span.className = i < value.length ? (match ? "typed" : "mistyped") : i === value.length ? "current" : "";
    });
    const current = glyphs[Math.min(value.length, glyphs.length - 1)];
    input.style.top = current.offsetTop + "px";
    input.style.left = current.offsetLeft + "px";
    if (value.length === target.length) {
      const minutes = Math.max(performance.now() - started, 1) / 60000;
      status.textContent = Math.round(correct / 5 / minutes) + " wpm · " + Math.round(correct / target.length * 100) + "% accuracy";
      input.readOnly = true;
      status.scrollIntoView({ block: "nearest" });
    }
  }
  function setActive(active) {
    bio.hidden = active;
    test.hidden = !active;
    toggle.setAttribute("aria-expanded", String(active));
    toggle.textContent = active ? "exit typing test" : "activate typing test";
    if (!active) { toggle.focus(); return; }
    input.value = "";
    input.readOnly = false;
    started = 0;
    status.textContent = "type the bio · space between paragraphs";
    render();
    input.focus({ preventScroll: true });
    glyphs[0].scrollIntoView({ block: "center" });
  }
  toggle.addEventListener("click", () => setActive(test.hidden));
  input.addEventListener("input", () => {
    if (!started && input.value) started = performance.now();
    render();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") setActive(false);
  });
  passage.addEventListener("click", () => input.focus({ preventScroll: true }));
})();
// ask-widget.js — powers the "Ask about Moiz" chat widget
(function () {
  const toggle = document.getElementById("ask-moiz-toggle");
  const panel = document.getElementById("ask-moiz-panel");
  const closeBtn = document.getElementById("ask-moiz-close");
  const form = document.getElementById("ask-moiz-form");
  const input = document.getElementById("ask-moiz-input");
  const messages = document.getElementById("ask-moiz-messages");
  const chips = document.querySelectorAll(".ask-moiz-chip");

  if (!toggle || !panel || !form) return; // widget not present on this page

  toggle.addEventListener("click", () => panel.classList.toggle("hidden"));
  closeBtn.addEventListener("click", () => panel.classList.add("hidden"));

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      input.value = chip.textContent;
      form.dispatchEvent(new Event("submit"));
    });
  });

  function addMessage(text, cls) {
    const div = document.createElement("div");
    div.className = "ask-moiz-msg " + cls;
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    return div;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question) return;

    addMessage(question, "ask-moiz-user");
    input.value = "";
    input.disabled = true;

    const loadingDiv = addMessage("Thinking...", "ask-moiz-bot");

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });

      const data = await res.json();
      loadingDiv.remove();

      if (!res.ok) {
        addMessage(data.error || "Something went wrong. Please try again.", "ask-moiz-error");
      } else {
        addMessage(data.answer, "ask-moiz-bot");
      }
    } catch (err) {
      loadingDiv.remove();
      addMessage("Network error — please check your connection and try again.", "ask-moiz-error");
    } finally {
      input.disabled = false;
      input.focus();
    }
  });
})();

// contact-widget.js — handles the portfolio contact form submission
(function () {
  const form = document.getElementById("contact-form");
  if (!form) return; // form not present on this page

  const nameInput = document.getElementById("contact-name");
  const emailInput = document.getElementById("contact-email");
  const messageInput = document.getElementById("contact-message");
  const submitBtn = document.getElementById("contact-submit");
  const status = document.getElementById("contact-status");

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setStatus(text, cls) {
    status.textContent = text;
    status.className = "contact-form-status" + (cls ? " " + cls : "");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const message = messageInput.value.trim();

    // Client-side validation (fast feedback). The backend re-validates
    // everything too, since this alone can't be trusted.
    if (!name || !email || !message) {
      setStatus("Please fill in your name, email, and message.", "contact-form-error");
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setStatus("Please enter a valid email address.", "contact-form-error");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    setStatus("", "");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatus(data.error || "Something went wrong. Please try again.", "contact-form-error");
      } else {
        setStatus("Message sent — thanks! I'll get back to you soon.", "contact-form-success");
        form.reset();
      }
    } catch (err) {
      setStatus("Network error — please check your connection and try again.", "contact-form-error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";
    }
  });
})();

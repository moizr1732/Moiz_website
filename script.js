document.querySelectorAll('link[data-defer-style]').forEach((link) => {
  link.media = 'all';
});

const loader = document.getElementById('loader');
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
const scrollTopBtn = document.getElementById('scrollTop');
const typingText = document.querySelector('.typing-text');
const progressBar = document.querySelector('.scroll-progress');
const cursorGlow = document.querySelector('.cursor-glow');
const heroSection = document.querySelector('.hero');

const words = [
  'AI Engineer',
  'Machine Learning Developer',
  'Computer Vision Enthusiast',
  'AI Automation Builder',
  'Deep Learning Learner'
];

let wordIndex = 0;
let charIndex = 0;
let isDeleting = false;

function typeLoop() {
  if (!typingText) return;

  const currentWord = words[wordIndex];
  typingText.textContent = currentWord.slice(0, charIndex);

  if (!isDeleting && charIndex < currentWord.length) {
    charIndex += 1;
    setTimeout(typeLoop, 95);
  } else if (isDeleting && charIndex > 0) {
    charIndex -= 1;
    setTimeout(typeLoop, 55);
  } else {
    isDeleting = !isDeleting;
    wordIndex = (wordIndex + 1) % words.length;
    setTimeout(typeLoop, isDeleting ? 650 : 1200);
  }
}

function initNavigation() {
  document.querySelectorAll('.nav-links a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('active');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });

  navToggle.addEventListener('click', () => {
    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!expanded));
    navLinks.classList.toggle('active');
  });
}

function initActiveNav() {
  const sections = document.querySelectorAll('main section[id]');
  const navItems = document.querySelectorAll('.nav-links a');

  const highlightSection = () => {
    let current = '';
    sections.forEach((section) => {
      const sectionTop = section.offsetTop - 140;
      if (window.scrollY >= sectionTop) {
        current = section.getAttribute('id');
      }
    });

    navItems.forEach((item) => {
      item.classList.toggle('active', item.getAttribute('href') === `#${current}`);
    });
  };

  window.addEventListener('scroll', highlightSection, { passive: true });
  highlightSection();
}

function initReveal() {
  const revealItems = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  revealItems.forEach((item) => observer.observe(item));
}

function initCounters() {
  const counters = document.querySelectorAll('.counter');
  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const target = Number(entry.target.dataset.target);
        const duration = 1200;
        const start = performance.now();

        const tick = (now) => {
          const progress = Math.min((now - start) / duration, 1);
          const value = Math.floor(progress * target);
          entry.target.textContent = `${value}+`;

          if (progress < 1) {
            requestAnimationFrame(tick);
          } else {
            entry.target.textContent = `${target}+`;
          }
        };

        requestAnimationFrame(tick);
        counterObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.7 }
  );

  counters.forEach((counter) => counterObserver.observe(counter));
}

function initScrollEffects() {
  const updateProgress = () => {
    const scrollTop = window.scrollY;
    const height = document.documentElement.scrollHeight - window.innerHeight;
    const progress = height > 0 ? scrollTop / height : 0;

    if (progressBar) {
      progressBar.style.transform = `scaleX(${progress})`;
    }

    if (scrollTopBtn) {
      scrollTopBtn.classList.toggle('visible', scrollTop > 600);
    }
  };

  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

function initParallax() {
  window.addEventListener('mousemove', (event) => {
    const x = (event.clientX / window.innerWidth - 0.5) * 12;
    const y = (event.clientY / window.innerHeight - 0.5) * 12;

    if (cursorGlow) {
      cursorGlow.style.transform = `translate(${x}px, ${y}px)`;
    }

    if (heroSection) {
      heroSection.style.setProperty('--pointer-x', `${event.clientX}px`);
      heroSection.style.setProperty('--pointer-y', `${event.clientY}px`);
    }
  });
}

window.addEventListener('load', () => {
  setTimeout(() => {
    loader.classList.add('hidden');
  }, 700);
});

initNavigation();
initActiveNav();
initReveal();
initCounters();
initScrollEffects();
initParallax();
typeLoop();

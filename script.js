// ===== THEME TOGGLE =====
const themeToggleBtn = document.getElementById('theme-toggle');
themeToggleBtn.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme');
    const next = curr === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
});

// ===== PARTICLE BACKGROUND =====
const canvas = document.getElementById('particles');
const ctx = canvas.getContext('2d');
let particles = [];
function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class Particle {
    constructor() { this.reset(); }
    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.speedY = (Math.random() - 0.5) * 0.4;
        this.opacity = Math.random() * 0.5 + 0.1;
    }
    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) this.reset();
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        const theme = document.documentElement.getAttribute('data-theme');
        ctx.fillStyle = theme === 'dark' ? `rgba(129,140,248,${this.opacity})` : `rgba(79,70,229,${this.opacity})`;
        ctx.fill();
    }
}
const particleCount = window.innerWidth <= 576 ? 25 : 60;
for (let i = 0; i < particleCount; i++) particles.push(new Particle());
function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.update(); p.draw(); });
    // Draw connections
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 120) {
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                const theme = document.documentElement.getAttribute('data-theme');
                ctx.strokeStyle = theme === 'dark' ? `rgba(129,140,248,${0.08 * (1 - dist / 120)})` : `rgba(79,70,229,${0.06 * (1 - dist / 120)})`;
                ctx.stroke();
            }
        }
    }
    requestAnimationFrame(animateParticles);
}
animateParticles();

// ===== READING PROGRESS BAR =====
const progressBar = document.querySelector('.progress-bar');
window.addEventListener('scroll', () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    progressBar.style.width = progress + '%';
});

// ===== BACK TO TOP =====
const backToTop = document.querySelector('.back-to-top');
window.addEventListener('scroll', () => {
    backToTop.classList.toggle('show', window.scrollY > 400);
});
backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== INTERSECTION OBSERVER =====
document.addEventListener("DOMContentLoaded", () => {
    const sections = document.querySelectorAll(".section");
    const navLinks = document.querySelectorAll(".sidebar a");

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                const id = entry.target.getAttribute("id");
                navLinks.forEach(link => {
                    link.classList.remove("active");
                    if (link.getAttribute("href") === "#" + id) link.classList.add("active");
                });
            }
        });
    }, { root: null, rootMargin: "-20% 0px -60% 0px", threshold: 0 });

    sections.forEach(s => observer.observe(s));

    // Smooth scrolling
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
                // Close mobile sidebar
                document.querySelector('.sidebar')?.classList.remove('open');
                document.querySelector('.mobile-overlay')?.classList.remove('show');
            }
        });
    });
});

// ===== COPY TO CLIPBOARD =====
document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const codeBlock = btn.closest('.code-block');
        const code = codeBlock.querySelector('pre code').textContent;
        navigator.clipboard.writeText(code).then(() => {
            btn.classList.add('copied');
            btn.innerHTML = '✓ Copied';
            setTimeout(() => {
                btn.classList.remove('copied');
                btn.innerHTML = '📋 Copy';
            }, 2000);
        });
    });
});

// ===== SEARCH =====
const searchInput = document.getElementById('search-input');
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        document.querySelectorAll('.section').forEach(section => {
            const text = section.textContent.toLowerCase();
            section.classList.toggle('search-hidden', query.length > 0 && !text.includes(query));
        });
        // Update sidebar
        document.querySelectorAll('.sidebar a').forEach(link => {
            const href = link.getAttribute('href');
            const section = document.querySelector(href);
            if (section) link.parentElement.style.display = section.classList.contains('search-hidden') ? 'none' : '';
        });
    });
}

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', (e) => {
    // Ctrl+K for search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInput?.focus();
    }
    // Arrow down/up for section navigation
    if (e.target.tagName === 'INPUT') return;
    const sections = [...document.querySelectorAll('.section:not(.search-hidden)')];
    const currentIdx = sections.findIndex(s => {
        const rect = s.getBoundingClientRect();
        return rect.top >= -100 && rect.top <= window.innerHeight / 2;
    });
    if (e.key === 'ArrowDown' && currentIdx < sections.length - 1) {
        e.preventDefault();
        sections[currentIdx + 1]?.scrollIntoView({ behavior: 'smooth' });
    }
    if (e.key === 'ArrowUp' && currentIdx > 0) {
        e.preventDefault();
        sections[currentIdx - 1]?.scrollIntoView({ behavior: 'smooth' });
    }
});

// ===== MOBILE MENU =====
const mobileBtn = document.querySelector('.mobile-menu-btn');
const sidebar = document.querySelector('.sidebar');
const overlay = document.querySelector('.mobile-overlay');
if (mobileBtn) {
    mobileBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('show');
    });
}
if (overlay) {
    overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('show');
    });
}

// ===== QUIZ LOGIC =====
document.querySelectorAll('.quiz-option').forEach(btn => {
    btn.addEventListener('click', function () {
        const container = this.closest('.quiz-container');
        const options = container.querySelectorAll('.quiz-option');
        const feedback = container.querySelector('.quiz-feedback');
        const isCorrect = this.dataset.correct === 'true';

        options.forEach(o => {
            o.disabled = true;
            if (o.dataset.correct === 'true') o.classList.add('correct');
        });
        if (!isCorrect) this.classList.add('wrong');

        feedback.classList.add('show', isCorrect ? 'correct-fb' : 'wrong-fb');
        feedback.textContent = isCorrect ? '✅ إجابة صحيحة! أحسنت!' : '❌ إجابة خاطئة. حاول مراجعة الشرح أعلاه.';
    });
});

// ===== STAT COUNTER ANIMATION =====
function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(el => {
        const target = parseInt(el.dataset.target);
        let current = 0;
        const increment = Math.ceil(target / 40);
        const timer = setInterval(() => {
            current += increment;
            if (current >= target) { current = target; clearInterval(timer); }
            el.textContent = current;
        }, 30);
    });
}
animateCounters();

// ===== MOBILE TABLE WRAPPER =====
// Wrap tables in scrollable containers for mobile
if (window.innerWidth <= 992) {
    document.querySelectorAll('.section table').forEach(table => {
        if (!table.parentElement.classList.contains('table-scroll-wrapper')) {
            const wrapper = document.createElement('div');
            wrapper.className = 'table-scroll-wrapper';
            wrapper.style.overflowX = 'auto';
            wrapper.style.webkitOverflowScrolling = 'touch';
            wrapper.style.margin = table.style.margin || '18px 0';
            wrapper.style.borderRadius = '10px';
            table.parentNode.insertBefore(wrapper, table);
            wrapper.appendChild(table);
        }
    });
}

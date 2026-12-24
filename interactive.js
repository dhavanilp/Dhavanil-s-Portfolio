// Interactive layer. Everything here is optional: the page reads fine without it.
(() => {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const off = name => document.documentElement.classList.contains('no-' + name);

    // ---- Nav: frosted once scrolled, current section, back to top ----
    const header = $('.site-header'), toTop = $('#to-top');
    const links = $$('.nav-link'), sections = links.map(a => $(a.hash));
    let queued = false;
    function onScroll() {
        queued = false;
        const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
        header.classList.toggle('scrolled', y > 8);
        toTop.classList.toggle('show', y > innerHeight * 0.7);
        toTop.style.setProperty('--p', max > 0 ? Math.min(100, y / max * 100) : 0);
        let current = -1;
        sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * 0.35) current = i; });
        if (max - y < 4) current = sections.length - 1;
        links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    }
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    onScroll();
    toTop.addEventListener('click', () => {
        scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
        $('.brand').focus({ preventScroll: true });
    });

    // ---- Dropdown menus: hover, click, or keyboard ----
    const menus = $$('.menu');
    const setMenu = (menu, open) => {
        menu.classList.toggle('open', open);
        $('.menu-toggle', menu).setAttribute('aria-expanded', open);
    };
    menus.forEach(menu => {
        const toggle = $('.menu-toggle', menu);
        let timer, hoverOpened = 0;
        menu.addEventListener('pointerenter', e => {
            if (e.pointerType !== 'mouse') return;
            clearTimeout(timer);
            if (!menu.classList.contains('open')) hoverOpened = performance.now();
            menus.forEach(m => setMenu(m, m === menu));
        });
        menu.addEventListener('pointerleave', e => {
            if (e.pointerType === 'mouse') timer = setTimeout(() => setMenu(menu, false), 180);
        });
        toggle.addEventListener('click', () => {
            if (performance.now() - hoverOpened < 500) return;   // the hover just opened it
            const open = !menu.classList.contains('open');
            menus.forEach(m => setMenu(m, m === menu && open));
        });
        menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) setMenu(menu, false); });
        menu.addEventListener('keydown', e => {
            const items = $$('.menu-item', menu), i = items.indexOf(document.activeElement);
            if (e.key === 'Escape') { setMenu(menu, false); toggle.focus(); }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setMenu(menu, true);
                const step = e.key === 'ArrowDown' ? 1 : -1;
                items[(i + step + items.length) % items.length].focus();
            }
        });
        $$('.menu-item', menu).forEach(item => item.addEventListener('click', () => setMenu(menu, false)));
    });
    document.addEventListener('pointerdown', e => menus.forEach(m => { if (!m.contains(e.target)) setMenu(m, false); }));

    // ---- Project cards open from anywhere on the card ----
    $$('.project-card').forEach(card => card.addEventListener('click', e => { if (!e.target.closest('a')) $('a', card).click(); }));

    // ---- Cards tilt towards the cursor. Wide cards turn less, so their edges move about the same distance ----
    if (mouse && !calm) $$('#about > .grid > div:first-child, #about .grid .grid > div, .skill-card, .project-card').forEach(card => {
        card.classList.add('tilt');
        card.addEventListener('pointermove', e => {
            if (off('tilt')) return;
            const r = card.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
            const turn = 7 * Math.min(1, 360 / card.offsetWidth);
            card.classList.add('tilting');
            card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * turn}deg) rotateY(${(x - 0.5) * turn}deg) translateY(-4px)`;
            card.style.setProperty('--gx', x * 100 + '%');
            card.style.setProperty('--gy', y * 100 + '%');
        });
        card.addEventListener('pointerleave', () => { card.classList.remove('tilting'); card.style.transform = ''; });
    });

    // ---- Magnetic buttons and cursor spotlight ----
    if (mouse && !calm) {
        // Each button can set how close the cursor must be, and how far it may move
        const magnets = $$('.magnet').map(el => ({
            el, body: $('.magnet-body', el), button: $('a, button', el),
            reach: +el.dataset.reach || 80, limit: +el.dataset.limit || 16
        }));
        const spot = $('#spotlight');
        let px = 0, py = 0, waiting = false;
        const pull = ({ el, body, button, reach, limit }) => {
            const r = el.getBoundingClientRect();
            const near = !button.disabled && px > r.left - reach && px < r.right + reach && py > r.top - reach && py < r.bottom + reach;
            const clamp = v => Math.max(-limit, Math.min(limit, v));
            el.classList.toggle('pulling', near);
            body.style.translate = near ? `${clamp((px - r.left - r.width / 2) * 0.22)}px ${clamp((py - r.top - r.height / 2) * 0.32)}px` : '';
        };
        const draw = () => {
            waiting = false;
            magnets.forEach(pull);
            // The light moves, and the pattern shifts back by the same amount, so the board stays put
            spot.style.transform = `translate(${px}px, ${py}px)`;
            spot.style.backgroundPosition = `${260 - px}px ${260 - py}px`;
            spot.classList.toggle('on', !off('spotlight'));
        };
        addEventListener('pointermove', e => {
            px = e.clientX; py = e.clientY;
            if (!waiting) { waiting = true; requestAnimationFrame(draw); }
        }, { passive: true });
        document.documentElement.addEventListener('pointerleave', () => {
            spot.classList.remove('on');
            magnets.forEach(({ el, body }) => { el.classList.remove('pulling'); body.style.translate = ''; });
        });
    }

    // ---- Reveal each block the first time it scrolls into view ----
    const targets = '#about .grid > div:first-child, #about .grid .grid > div, .skill-card, #experience .group, .project-card, #contact .grid > div, main section:not(#hero) h2';
    function armReveal() {
        if (calm || !('IntersectionObserver' in window)) return;
        const io = new IntersectionObserver(entries => {
            entries.filter(e => e.isIntersecting).forEach((e, i) => {
                const el = e.target, delay = Math.min(i, 5) * 70;
                io.unobserve(el);
                setTimeout(() => el.classList.add('in'), delay);
                setTimeout(() => el.classList.remove('reveal', 'in'), delay + 650);
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        // Anything already on screen stays put, so nothing flickers on load
        $$(targets).filter(el => el.getBoundingClientRect().top > innerHeight).forEach(el => { el.classList.add('reveal'); io.observe(el); });
    }
    armReveal();
    window.armReveal = armReveal;

    // ---- CPU demo: the Taus88 program from the ECE 410 project, one clock cycle at a time ----
    const MEM = { 236: 13, 240: 19, 244: 12, 248: 0xFFFFFFFE, 252: 0xA5A51889 };
    const lw = (rd, a) => ({ asm: `lw x${rd}, ${a}(x0)`, rd, run: () => MEM[a], states: ['FETCH', 'DECODE', 'MEM_ADR', 'MEM_READ', 'MEM_WB'] });
    const alu = (asm, rd, run) => ({ asm, rd, run, states: ['FETCH', 'DECODE', 'ALU_WB'] });
    const PROGRAM = [
        lw(10, 248), lw(11, 252), lw(12, 236), lw(13, 240), lw(14, 244), lw(15, 252),
        alu('sll x16, x15, x12', 16, x => x[15] << x[12]),
        alu('and x17, x10, x15', 17, x => x[10] & x[15]),
        alu('sll x18, x17, x14', 18, x => x[17] << x[14]),
        alu('xor x19, x15, x16', 19, x => x[15] ^ x[16]),
        alu('srl x20, x19, x13', 20, x => x[19] >>> x[13]),
        alu('xor x21, x20, x18', 21, x => x[20] ^ x[18]),
        alu('addi x15, x21, 0', 15, x => x[21]),
        { asm: 'beq x0, x0, -28', jump: 6, states: ['FETCH', 'DECODE', 'BRANCH'] }
    ];
    const ACTIVE = { FETCH: 'pc mem', DECODE: 'reg alu', MEM_ADR: 'mem', MEM_READ: 'mem mux', MEM_WB: 'reg', ALU_WB: 'mux reg', BRANCH: 'alu pc' };
    const cpu = $('#hero-view-block'), ui = n => $(`[data-cpu="${n}"]`, cpu);
    const hex = n => (n >>> 0).toString(16).toUpperCase().padStart(8, '0');
    let x, at, step, cycle, wrote, outputs, timer = null;

    function reset() { x = new Uint32Array(32); at = 0; step = -1; cycle = 0; wrote = 'nothing yet'; outputs = []; render(); }
    // Advances one clock cycle. Returns true when a new random number is ready.
    function tick() {
        if (++step === PROGRAM[at].states.length) { at = PROGRAM[at].jump ?? at + 1; step = 0; }
        cycle++;
        const op = PROGRAM[at];
        if (step < op.states.length - 1 || !op.run) return false;
        x[op.rd] = op.run(x);
        wrote = `x${op.rd} = ${hex(x[op.rd])}`;
        if (at !== 12) return false;
        outputs.unshift(hex(x[15]));
        return true;
    }
    function render() {
        const op = PROGRAM[at], state = step < 0 ? 'RESET_INIT' : op.states[step];
        const lit = (ACTIVE[state] || '').split(' ');
        ui('asm').textContent = op.asm;
        ui('state').textContent = state;
        ui('pc').textContent = at * 4;
        ui('cycle').textContent = cycle;
        ui('wrote').textContent = wrote;
        ui('latest').textContent = outputs[0] || '--------';
        ui('older').textContent = outputs.slice(1, 4).join('  ') || 'Earlier numbers show here';
        $$('[data-block]', cpu).forEach(b => b.classList.toggle('on', lit.includes(b.dataset.block)));
    }
    function stop() { clearInterval(timer); timer = null; ui('run').textContent = 'Run'; }
    function play(speed, untilNumber) {
        stop();
        ui('run').textContent = 'Pause';
        timer = setInterval(() => { const done = tick(); render(); if (done && untilNumber) stop(); }, speed);
    }
    ui('run').addEventListener('click', () => timer ? stop() : play(140));
    ui('step').addEventListener('click', () => { stop(); tick(); render(); });
    ui('next').addEventListener('click', () => { stop(); while (!tick()); render(); });
    ui('reset').addEventListener('click', () => { stop(); reset(); });
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && timer) stop(); }).observe($('#hero'));
    reset();
    if (calm) { while (!tick()); render(); } else play(80, true);   // plays once, up to the first number
})();

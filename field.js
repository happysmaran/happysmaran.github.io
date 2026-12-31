(() => {
    const canvas = document.querySelector('.page-field');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    const SPACING = 34;
    const REACH = 120;
    const LIFT = 26;

    let width = 0, height = 0, frame = 0;
    const target = { x: 0, y: 0, strength: 0 };
    const cursor = { x: 0, y: 0, strength: 0 };

    const smooth = (a, b, x) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };

    const FEATURED = [
        ['CLOS', 'https://closapp.org/'],
        ['ClassicTunes', 'https://classictunes.smaran-vallabhaneni.com/'],
        ['W.A.G.E.', 'https://smaran-vallabhaneni.com/W.A.G.E/'],
        ['Scalar Field Rendering', 'https://doi.org/10.5281/zenodo.25298639']
    ];
    const LABEL = 200;

    const hero = document.querySelector('.hero');
    const layer = document.createElement('div');
    layer.className = 'field-links';
    const links = hero ? FEATURED.map(([name, href]) => {
        const a = document.createElement('a');
        a.href = href;
        a.target = '_blank';
        a.textContent = name;
        layer.append(a);
        return a;
    }) : [];
    if (hero) document.querySelector('nav').after(layer);

    const seed = Math.random() * 2 ** 32;
    let pins = [];

    function place() {
        if (!hero || !width) return;
        let state = seed >>> 0;
        const random = () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
        const bottom = hero.getBoundingClientRect().bottom + window.scrollY;
        const open = [];
        for (let col = Math.ceil(width * 0.66 / SPACING); col * SPACING <= width - LABEL; col++) {
            for (let row = 4; row * SPACING < bottom; row++) {
                const x = col * SPACING, y = row * SPACING;
                const clear = quiet.every(r => x > r.right + 40 || x + LABEL < r.left || y > r.bottom + 24 || y < r.top - 24);
                if (clear) open.push({ col, row, order: random() });
            }
        }
        open.sort((a, b) => a.order - b.order);
        pins = [];
        for (const c of open) {
            if (pins.length === links.length) break;
            if (pins.every(p => Math.abs(p.col - c.col) * SPACING > LABEL || Math.abs(p.row - c.row) > 1)) pins.push(c);
        }
        links.forEach((a, i) => { a.hidden = !pins[i]; });
    }

    function follow(presence) {
        layer.style.opacity = presence;
        layer.style.visibility = presence > 0.3 ? 'visible' : 'hidden';
        const time = performance.now();
        const first = Math.floor(window.scrollY / SPACING);
        pins.forEach((p, i) => {
            const n = node(p.col, p.row - first, time);
            links[i].style.transform = `translate(${n.x}px, ${n.y}px)`;
            const shown = links[i] === document.activeElement ? 1 : smooth(0.1, 0.6, n.near);
            links[i].style.opacity = shown;
            links[i].style.pointerEvents = shown > 0.2 ? 'auto' : 'none';
        });
    }

    let quiet = [];

    function measure() {
        quiet = [...document.querySelectorAll('.hero h1, .hero p, .about-text p')].flatMap(el => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const pad = share => el.tagName === 'H1' ? share : 0;
            return [...range.getClientRects()].filter(r => r.width > 1).map(r => ({
                left: r.left, right: r.right,
                top: r.top + window.scrollY + r.height * pad(0.22), bottom: r.bottom + window.scrollY - r.height * pad(0.18)
            }));
        });
    }

    function clearance(x, y) {
        const pageY = y + window.scrollY;
        return quiet.reduce((least, r) => {
            const dx = Math.max(r.left - x, 0, x - r.right);
            const dy = Math.max(r.top - pageY, 0, pageY - r.bottom);
            return Math.min(least, smooth(0, 36, Math.hypot(dx, dy)));
        }, 1);
    }

    function resize() {
        measure();
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        place();
        draw(performance.now());
    }

    function node(col, row, time) {
        const x = col * SPACING;
        const y = row * SPACING - (window.scrollY % SPACING);
        const open = clearance(x, y);
        const near = open * cursor.strength * Math.exp(-((x - cursor.x) ** 2 + (y - cursor.y) ** 2) / (2 * REACH ** 2));
        const swell = still.matches ? 0 : Math.sin(x * 0.018 + (row * SPACING + window.scrollY) * 0.012 - time * 0.0009) * 3;
        return { x, y: y - swell - near * LIFT, near, open };
    }

    function line(a, b) {
        const heat = (a.near + b.near) / 2;
        if (heat < 0.05) return;
        ctx.strokeStyle = `rgba(${110 - 80 * heat}, ${110 + 30 * heat}, ${110 + 145 * heat}, ${0.45 * heat})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
    }

    function draw(time) {
        ctx.clearRect(0, 0, width, height);
        if (!width || !height) return;
        let above = [];
        for (let row = 0; (row - 1) * SPACING <= height + LIFT; row++) {
            const current = [];
            for (let col = 0; col * SPACING <= width; col++) {
                const n = node(col, row, time);
                if (col) line(current[col - 1], n);
                if (above[col]) line(above[col], n);
                current.push(n);
            }
            for (const n of current) {
                ctx.fillStyle = `rgba(${190 - 120 * n.near}, ${190 - 20 * n.near}, ${190 + 65 * n.near}, ${0.13 * n.open + 0.6 * n.near})`;
                ctx.beginPath();
                ctx.arc(n.x, n.y, 1.2 + 1.6 * n.near, 0, Math.PI * 2);
                ctx.fill();
            }
            above = current;
        }
    }

    function tick(time) {
        cursor.x += (target.x - cursor.x) * 0.12;
        cursor.y += (target.y - cursor.y) * 0.12;
        cursor.strength += (target.strength - cursor.strength) * 0.08;
        const presence = 1 - smooth(0, window.innerHeight * 0.6, window.scrollY);
        canvas.style.opacity = presence;
        const footer = document.querySelector('footer');
        const hidden = footer ? Math.max(0, canvas.clientHeight - footer.getBoundingClientRect().top) : 0;
        canvas.style.clipPath = `inset(0 0 ${hidden}px 0)`;
        if (presence) draw(time);
        follow(presence);
        frame = presence && canvas.clientWidth ? requestAnimationFrame(tick) : 0;
    }

    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

    window.addEventListener('pointermove', e => {
        target.x = e.clientX;
        target.y = e.clientY;
        target.strength = 1;
        wake();
    });
    document.documentElement.addEventListener('pointerleave', () => { target.strength = 0; });
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', () => { resize(); wake(); });

    resize();
    wake();
    document.fonts.ready.then(() => { measure(); place(); wake(); });
})();

// ========================================
// Birthday Website for Emiliana — Enhanced
// Spotify Card + Audio Visualizer + Smooth Heart
// ========================================

(function () {
    'use strict';

    // ===== STATE =====
    const pages = ['page-words', 'page-cat', 'page-book', 'page-heart'];
    let currentPage = 0;
    let flipIndex = 0;
    const totalFlipPages = 8;
    let musicStarted = false;
    let experienceStarted = false;

    // Audio context for visualizer
    let audioContext = null;
    let analyser = null;
    let dataArray = null;
    let audioSource = null;
    let visualizerRunning = false;

    // ===== HELPERS =====
    function $(sel) { return document.querySelector(sel); }
    function $$(sel) { return document.querySelectorAll(sel); }
    function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

    function showPage(index) {
        pages.forEach((id, i) => {
            const el = document.getElementById(id);
            if (i === index) el.classList.add('active');
            else el.classList.remove('active');
        });
        currentPage = index;
    }

    // ===== AUDIO + VISUALIZER =====
    function initAudio() {
        const audio = document.getElementById('bg-music');
        const playBtn = $('#sp-play');
        const playIcon = playBtn.querySelector('.play-icon');
        const pauseIcon = playBtn.querySelector('.pause-icon');
        const progressFill = $('#progress-fill');
        const progressDot = $('#progress-dot');
        const progressBar = $('.spotify-progress-bar');
        const currentTimeEl = $('#current-time');
        const totalTimeEl = $('#total-time');
        const spotifyCard = $('#spotify-card');

        function formatTime(s) {
            const m = Math.floor(s / 60);
            const sec = Math.floor(s % 60);
            return m + ':' + (sec < 10 ? '0' : '') + sec;
        }

        function setupAudioContext() {
            if (audioContext) return;
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.8;
            dataArray = new Uint8Array(analyser.frequencyBinCount);

            try {
                audioSource = audioContext.createMediaElementSource(audio);
                audioSource.connect(analyser);
                analyser.connect(audioContext.destination);
            } catch (e) {
                // Source already created
            }

            if (!visualizerRunning) {
                visualizerRunning = true;
                drawVisualizer();
            }
        }

        function tryPlay() {
            if (!musicStarted) {
                audio.volume = 0.3;
                audio.play().then(() => {
                    musicStarted = true;
                    setupAudioContext();
                    updatePlayState(true);
                    spotifyCard.classList.add('visible');
                }).catch(() => {});
            }
        }

        function updatePlayState(playing) {
            if (playing) {
                playIcon.style.display = 'none';
                pauseIcon.style.display = 'block';
            } else {
                playIcon.style.display = 'block';
                pauseIcon.style.display = 'none';
            }
        }

        // Auto-play on first interaction
        document.addEventListener('click', tryPlay);
        document.addEventListener('touchstart', tryPlay);

        // Play/Pause
        playBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setupAudioContext();
            if (audio.paused) {
                audio.play();
                updatePlayState(true);
                musicStarted = true;
                spotifyCard.classList.add('visible');
            } else {
                audio.pause();
                updatePlayState(false);
            }
        });

        // Progress update
        audio.addEventListener('timeupdate', () => {
            if (audio.duration) {
                const pct = (audio.currentTime / audio.duration) * 100;
                progressFill.style.width = pct + '%';
                progressDot.style.left = pct + '%';
                currentTimeEl.textContent = formatTime(audio.currentTime);
                totalTimeEl.textContent = formatTime(audio.duration);
            }
        });

        audio.addEventListener('loadedmetadata', () => {
            totalTimeEl.textContent = formatTime(audio.duration);
        });

        // Click on progress bar to seek
        progressBar.addEventListener('click', (e) => {
            const rect = progressBar.getBoundingClientRect();
            const pct = (e.clientX - rect.left) / rect.width;
            audio.currentTime = pct * audio.duration;
        });

        // Show card once music is loaded
        audio.addEventListener('canplaythrough', () => {
            totalTimeEl.textContent = formatTime(audio.duration);
        });
    }

    // ===== REAL-TIME AUDIO VISUALIZER =====
    function drawVisualizer() {
        const canvas = document.getElementById('visualizer-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        function resize() {
            const rect = canvas.parentElement.getBoundingClientRect();
            canvas.width = rect.width * 2; // Hi-DPI
            canvas.height = rect.height * 2;
        }
        resize();
        window.addEventListener('resize', resize);

        const barCount = 48;

        // Smoothed values for buttery animation
        const smoothed = new Float32Array(barCount).fill(0);

        function draw() {
            requestAnimationFrame(draw);

            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            if (analyser && dataArray) {
                analyser.getByteFrequencyData(dataArray);

                const step = Math.floor(dataArray.length / barCount);
                const barWidth = (w / barCount) - 2;

                for (let i = 0; i < barCount; i++) {
                    // Average a range for smoother feel
                    let sum = 0;
                    for (let j = 0; j < step; j++) {
                        sum += dataArray[i * step + j] || 0;
                    }
                    const raw = sum / step / 255;

                    // Smooth interpolation
                    smoothed[i] += (raw - smoothed[i]) * 0.15;

                    const barH = Math.max(2, smoothed[i] * h * 0.9);
                    const x = i * (barWidth + 2);
                    const y = h - barH;

                    // Gradient per bar
                    const grad = ctx.createLinearGradient(x, y, x, h);
                    const hue = 320 + (i / barCount) * 40;
                    grad.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.9)`);
                    grad.addColorStop(0.5, `hsla(${hue}, 100%, 55%, 0.6)`);
                    grad.addColorStop(1, `hsla(${hue}, 100%, 40%, 0.2)`);

                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    const radius = Math.min(barWidth / 2, 3);
                    ctx.moveTo(x + radius, y);
                    ctx.lineTo(x + barWidth - radius, y);
                    ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + radius);
                    ctx.lineTo(x + barWidth, h);
                    ctx.lineTo(x, h);
                    ctx.lineTo(x, y + radius);
                    ctx.quadraticCurveTo(x, y, x + radius, y);
                    ctx.fill();

                    // Glow on top of bar
                    if (smoothed[i] > 0.3) {
                        ctx.shadowColor = `hsla(${hue}, 100%, 65%, 0.5)`;
                        ctx.shadowBlur = 8;
                        ctx.fillRect(x, y, barWidth, 2);
                        ctx.shadowBlur = 0;
                    }
                }
            } else {
                // Idle animation when no audio context
                const time = Date.now() / 1000;
                const barWidth = (w / barCount) - 2;
                for (let i = 0; i < barCount; i++) {
                    const val = (Math.sin(time * 2 + i * 0.3) + 1) / 2;
                    const barH = Math.max(2, val * h * 0.3);
                    const x = i * (barWidth + 2);
                    const y = h - barH;
                    const hue = 320 + (i / barCount) * 40;
                    ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${0.2 + val * 0.3})`;
                    ctx.fillRect(x, y, barWidth, barH);
                }
            }
        }

        draw();
    }

    // ===== FLOATING PARTICLES OVERLAY =====
    function createParticlesOverlay() {
        const canvas = document.getElementById('particles-overlay');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        const particles = Array.from({ length: 25 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 3 + 1,
            speedX: (Math.random() - 0.5) * 0.3,
            speedY: -(Math.random() * 0.4 + 0.1),
            opacity: Math.random() * 0.15 + 0.05,
            pulse: Math.random() * Math.PI * 2
        }));

        function draw() {
            requestAnimationFrame(draw);
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            particles.forEach(p => {
                p.x += p.speedX;
                p.y += p.speedY;
                p.pulse += 0.02;

                const alpha = p.opacity + Math.sin(p.pulse) * 0.05;

                // Small glowing dot
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 105, 180, ${Math.max(0.02, alpha)})`;
                ctx.fill();

                // Outer glow
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 105, 180, ${Math.max(0.01, alpha * 0.3)})`;
                ctx.fill();

                // Wrap
                if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
                if (p.x < -10) p.x = canvas.width + 10;
                if (p.x > canvas.width + 10) p.x = -10;
            });
        }

        draw();
    }

    // ===== MATRIX RAIN (waterfall style) =====
    function createMatrixRain(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        let running = true;

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        const chars = '0123456789ABCDEF♡♥❤';
        const charArr = chars.split('');
        const fontSize = 10;
        let columns = 0;
        let drops = [];

        function initDrops() {
            columns = Math.floor(canvas.width / fontSize);
            drops = Array(columns).fill(0).map(() => ({
                y: Math.random() * (canvas.height / fontSize),
                speed: 0.18 + Math.random() * 0.12
            }));
        }
        initDrops();
        window.addEventListener('resize', initDrops);

        let matrixOpacity = 1;

        function draw() {
            if (!running) return;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.018)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.font = fontSize + 'px monospace';

            for (let i = 0; i < drops.length; i++) {
                const d = drops[i];
                const char = charArr[Math.floor(Math.random() * charArr.length)];
                const hue = 320 + Math.random() * 40;
                const lightness = 50 + Math.random() * 30;
                ctx.fillStyle = `hsla(${hue}, 100%, ${lightness}%, ${matrixOpacity})`;
                ctx.fillText(char, i * fontSize, d.y * fontSize);

                d.y += d.speed;

                if (d.y * fontSize > canvas.height) {
                    d.y = 0;
                    d.speed = 0.18 + Math.random() * 0.12;
                }
            }
            requestAnimationFrame(draw);
        }
        draw();

        return {
            stop() { running = false; },
            fadeOut(duration) {
                const start = performance.now();
                const tick = (now) => {
                    const progress = Math.min(1, (now - start) / duration);
                    matrixOpacity = 1 - progress;
                    canvas.style.opacity = String(1 - progress);
                    if (progress < 1) requestAnimationFrame(tick);
                    else { running = false; }
                };
                requestAnimationFrame(tick);
            }
        };
    }

    // ===== STARFIELD =====
    function createStarfield(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        let running = true;

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        const stars = Array.from({ length: 200 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2 + 0.5,
            opacity: Math.random(),
            twinkleSpeed: (Math.random() * 0.02 + 0.005) * (Math.random() < 0.5 ? 1 : -1)
        }));

        const shootingStars = [];

        // Floating love particles
        const hearts = Array.from({ length: 18 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 10 + 6,
            opacity: Math.random() * 0.4 + 0.15,
            speedX: (Math.random() - 0.5) * 0.4,
            speedY: -(Math.random() * 0.5 + 0.15),
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.015,
            pulse: Math.random() * Math.PI * 2
        }));

        function drawHeart(cx, cy, size, rotation, alpha) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rotation);
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            const s = size / 15;
            ctx.moveTo(0, -3 * s);
            ctx.bezierCurveTo(-5 * s, -15 * s, -20 * s, -5 * s, 0, 10 * s);
            ctx.moveTo(0, -3 * s);
            ctx.bezierCurveTo(5 * s, -15 * s, 20 * s, -5 * s, 0, 10 * s);
            ctx.fillStyle = 'rgba(255, 105, 180, 1)';
            ctx.shadowColor = 'rgba(255, 105, 180, 0.6)';
            ctx.shadowBlur = size;
            ctx.fill();
            ctx.restore();
        }

        function draw() {
            if (!running) return;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            stars.forEach(s => {
                s.opacity += s.twinkleSpeed;
                if (s.opacity > 1 || s.opacity < 0.15) s.twinkleSpeed *= -1;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255,255,255,${Math.max(0.1, s.opacity)})`;
                ctx.fill();
                if (s.size > 1.5) {
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, s.size * 2, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255,105,180,${s.opacity * 0.1})`;
                    ctx.fill();
                }
            });

            // Shooting stars
            if (Math.random() < 0.004 && shootingStars.length < 2) {
                shootingStars.push({
                    x: Math.random() * canvas.width, y: 0,
                    length: Math.random() * 80 + 40,
                    speed: Math.random() * 8 + 4,
                    angle: Math.PI / 4 + Math.random() * 0.3,
                    opacity: 1
                });
            }
            for (let i = shootingStars.length - 1; i >= 0; i--) {
                const ss = shootingStars[i];
                const ex = ss.x + Math.cos(ss.angle) * ss.length;
                const ey = ss.y + Math.sin(ss.angle) * ss.length;
                const g = ctx.createLinearGradient(ss.x, ss.y, ex, ey);
                g.addColorStop(0, `rgba(255,255,255,${ss.opacity})`);
                g.addColorStop(1, 'rgba(255,105,180,0)');
                ctx.beginPath(); ctx.moveTo(ss.x, ss.y); ctx.lineTo(ex, ey);
                ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.stroke();
                ss.x += Math.cos(ss.angle) * ss.speed;
                ss.y += Math.sin(ss.angle) * ss.speed;
                ss.opacity -= 0.012;
                if (ss.opacity <= 0 || ss.x > canvas.width || ss.y > canvas.height) shootingStars.splice(i, 1);
            }

            // Floating love particles
            hearts.forEach(h => {
                h.x += h.speedX;
                h.y += h.speedY;
                h.rot += h.rotSpeed;
                h.pulse += 0.03;
                const pAlpha = h.opacity + Math.sin(h.pulse) * 0.1;

                drawHeart(h.x, h.y, h.size, h.rot, Math.max(0.05, pAlpha));

                // Wrap around edges
                if (h.y < -20) { h.y = canvas.height + 20; h.x = Math.random() * canvas.width; }
                if (h.x < -20) h.x = canvas.width + 20;
                if (h.x > canvas.width + 20) h.x = -20;
            });

            requestAnimationFrame(draw);
        }
        draw();

        return { stop() { running = false; } };
    }

    // ===== PLACEHOLDER PORTRAIT GENERATOR =====
    function generatePlaceholderPhotos() {
        const configs = {
            left1:  { hair: '#2c1810', skin: '#e8b89d', bg: '#1a0a2e', shirt: '#ff69b4', side: 'left' },
            right1: { hair: '#1a1a2e', skin: '#f0c8a8', bg: '#1a0a2e', shirt: '#6a5acd', side: 'right' },
            left2:  { hair: '#3d2314', skin: '#e8b89d', bg: '#0d1b2a', shirt: '#ff1493', side: 'left' },
            right2: { hair: '#221111', skin: '#f0c8a8', bg: '#0d1b2a', shirt: '#4169E1', side: 'right' },
            left3:  { hair: '#2c1810', skin: '#e8b89d', bg: '#1b0028', shirt: '#ff69b4', side: 'left' },
            right3: { hair: '#1a1a2e', skin: '#f0c8a8', bg: '#1b0028', shirt: '#9370DB', side: 'right' }
        };

        $$('.placeholder-photo').forEach(canvas => {
            const s = configs[canvas.dataset.person];
            if (!s) return;
            const ctx = canvas.getContext('2d');
            const w = canvas.width = canvas.offsetWidth || 200;
            const h = canvas.height = canvas.offsetHeight || 200;

            // bg
            const bg = ctx.createLinearGradient(0, 0, 0, h);
            bg.addColorStop(0, s.bg); bg.addColorStop(1, '#000');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

            // soft light
            const lg = ctx.createRadialGradient(s.side === 'left' ? w * 0.3 : w * 0.7, h * 0.3, 0, w * 0.5, h * 0.3, w * 0.6);
            lg.addColorStop(0, 'rgba(255,105,180,0.08)'); lg.addColorStop(1, 'transparent');
            ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);

            const cx = w / 2, by = h * 0.35;

            // body
            ctx.beginPath(); ctx.ellipse(cx, h * 0.85, w * 0.35, h * 0.35, 0, 0, Math.PI * 2);
            ctx.fillStyle = s.shirt; ctx.fill();

            // neck
            ctx.fillStyle = s.skin; ctx.fillRect(cx - 12, by + 35, 24, 30);

            // face
            ctx.beginPath(); ctx.ellipse(cx, by, 38, 45, 0, 0, Math.PI * 2);
            ctx.fillStyle = s.skin; ctx.fill();

            // hair top
            ctx.beginPath(); ctx.ellipse(cx, by - 15, 42, 38, 0, Math.PI, Math.PI * 2);
            ctx.fillStyle = s.hair; ctx.fill();

            // side hair
            const sideSign = s.side === 'left' ? -1 : 1;
            ctx.beginPath(); ctx.ellipse(cx + sideSign * -38, by + 5, 12, 40, sideSign * 0.2, 0, Math.PI * 2);
            ctx.fillStyle = s.hair; ctx.fill();
            ctx.beginPath(); ctx.ellipse(cx + sideSign * 35, by + 5, 10, 35, sideSign * -0.1, 0, Math.PI * 2);
            ctx.fillStyle = s.hair; ctx.fill();

            // eyes
            ctx.fillStyle = '#333';
            ctx.beginPath(); ctx.ellipse(cx - 12, by - 2, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(cx + 12, by - 2, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(cx - 10, by - 4, 1.5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 14, by - 4, 1.5, 0, Math.PI * 2); ctx.fill();

            // smile
            ctx.beginPath(); ctx.arc(cx, by + 10, 10, 0.1, Math.PI - 0.1);
            ctx.strokeStyle = '#c0756b'; ctx.lineWidth = 2; ctx.stroke();

            // blush
            ctx.fillStyle = 'rgba(255,105,180,0.25)';
            ctx.beginPath(); ctx.ellipse(cx - 20, by + 6, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(cx + 20, by + 6, 8, 5, 0, 0, Math.PI * 2); ctx.fill();

            // bokeh
            for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 12 + 4, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255,105,180,${Math.random() * 0.06 + 0.02})`;
                ctx.fill();
            }
        });
    }

    // ===== HEART MOSAIC (smooth, beautiful animation) =====
    function createHeartMosaic() {
        const container = $('#heart-mosaic-container');
        if (!container) return;
        container.innerHTML = '';

        const W = window.innerWidth;
        const H = window.innerHeight;
        const isMobile = W < 600;
        const isTablet = W >= 600 && W <= 1024;
        const isLandscape = W > H;

        // 15 unique photo filenames for the heart mosaic
        const photos = [
            'foto1.jpg',
            'foto2.jpg',
            'foto3.jpg',
            'foto4.jpg',
            'foto5.jpg',
            'foto6.jpg',
            'foto7.jpg',
            'foto8.jpg',
            'foto9.jpg',
            'foto10.jpg',
            'foto11.jpg',
            'foto17.jpeg',
            'foto18.jpeg',
            'foto20.jpeg',
            'foto15.jpeg'
        ];

        // Photo tile size — responsive per device
        let tileW, tileH;
        if (isMobile) {
            tileW = 65;
            tileH = 80;
        } else if (isTablet) {
            tileW = isLandscape ? 85 : 95;
            tileH = isLandscape ? 105 : 115;
        } else {
            tileW = 100;
            tileH = 120;
        }

        // Heart coordinates
        const gapX = tileW * 0.85;
        const gapY = tileH * 0.75;

        const heartGrid = [
            // Row 0 — bump peaks
            { c: -1.4, r: -1 },  { c: 1.4, r: -1 },
            // Row 1 — bump flanks
            { c: -2.2, r: 0 },  { c: -0.7, r: 0 },
            { c:  0.7, r: 0 },  { c:  2.2, r: 0 },
            // Row 2 — widest merge
            { c: -1.8, r: 1 },  { c: -0.9, r: 1 },  { c: 0, r: 1 },
            { c:  0.9, r: 1 },  { c:  1.8, r: 1 },
            // Row 3 — tapering
            { c: -0.9, r: 2 },  { c: 0, r: 2 },  { c: 0.9, r: 2 },
            // Row 4 — bottom tip
            { c: 0, r: 3 }
        ];

        const placements = heartGrid.map(g => ({
            x: g.c * gapX,
            y: g.r * gapY
        }));

        // Compute bounding box
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        placements.forEach(p => {
            const l = p.x - tileW / 2, r = p.x + tileW / 2;
            const t = p.y - tileH / 2, b = p.y + tileH / 2;
            if (l < minX) minX = l;
            if (r > maxX) maxX = r;
            if (t < minY) minY = t;
            if (b > maxY) maxY = b;
        });

        const pad = 20;
        const heartW = maxX - minX + pad * 2;
        const heartH = maxY - minY + pad * 2;

        container.style.width  = heartW + 'px';
        container.style.height = heartH + 'px';

        // Slight rotation per tile
        const rotations = [-6, 4, -3, 5, -4, 3, -5, 6, -3, 2, -5, 4, -2, 3, -3];

        // Animate from center outward (spiral-like)
        const indices = placements.map((_, i) => i);
        // Sort by distance from center for a nicer reveal
        indices.sort((a, b) => {
            const da = Math.sqrt(placements[a].x ** 2 + placements[a].y ** 2);
            const db = Math.sqrt(placements[b].x ** 2 + placements[b].y ** 2);
            return da - db;
        });

        const tiles = [];

        indices.forEach((idx, order) => {
            const p = placements[idx];
            const rot = rotations[idx % rotations.length];

            const div = document.createElement('div');
            div.className = 'heart-tile';

            const finalLeft = p.x - minX + pad - tileW / 2;
            const finalTop  = p.y - minY + pad - tileH / 2;

            div.style.width  = tileW + 'px';
            div.style.height = tileH + 'px';
            div.style.left   = finalLeft + 'px';
            div.style.top    = finalTop  + 'px';

            // Start from center with scale 0 (bloom outward)
            const centerX = heartW / 2 - finalLeft - tileW / 2;
            const centerY = heartH / 2 - finalTop - tileH / 2;

            div.style.transform = `translate(${centerX}px, ${centerY}px) rotate(0deg) scale(0)`;

            const img = document.createElement('img');
            img.src = photos[idx % photos.length];
            img.alt = 'memory';
            img.draggable = false;
            div.appendChild(img);

            container.appendChild(div);

            tiles.push({
                el: div,
                finalRot: rot,
                delay: order * 120 + 200
            });
        });

        // Staggered bloom from center to final position
        tiles.forEach(t => {
            setTimeout(() => {
                t.el.classList.add('fly-in');
                t.el.style.transform = `translate(0, 0) rotate(${t.finalRot}deg) scale(1)`;
            }, t.delay);
        });

        // After all land, add neon pulse + show text
        const totalTime = tiles.length * 120 + 2500;
        setTimeout(() => {
            tiles.forEach((t, i) => {
                setTimeout(() => {
                    t.el.classList.add('landed');
                }, i * 50);
            });
            const finalText = $('#final-text');
            if (finalText) {
                setTimeout(() => finalText.classList.add('show'), 400);
            }
        }, totalTime);
    }

    // ===== 3D FLIP BOOK =====
    function initFlipBook() {
        const fbPages = $$('#flipbook .fb-page');
        const prevBtn = $('#flip-prev');
        const nextBtn = $('#flip-next');
        const indicator = $('#flip-indicator');
        const wrapper = $('#flipbook-wrapper');

        const labels = ['Cover', 'Page 1', 'Page 2', 'Page 3'];

        function updateNav() {
            prevBtn.disabled = flipIndex <= 0;
            nextBtn.disabled = flipIndex >= totalFlipPages;
            indicator.textContent = flipIndex === 0 ? 'Cover' :
                flipIndex >= totalFlipPages ? 'Back' :
                `Page ${flipIndex}`;
        }

        function flipForward() {
            if (flipIndex >= totalFlipPages) return;
            const page = fbPages[flipIndex];
            page.classList.add('flipped');
            flipIndex++;
            updateNav();

            // After flipping the last page, transition to heart mosaic
            if (flipIndex >= totalFlipPages) {
                setTimeout(() => {
                    showPage(3);
                    createStarfield('stars-canvas-2');
                    setTimeout(() => createHeartMosaic(), 400);
                }, 1500);
            }
        }

        function flipBack() {
            if (flipIndex <= 0) return;
            flipIndex--;
            const page = fbPages[flipIndex];
            page.classList.remove('flipped');
            updateNav();
        }

        nextBtn.addEventListener('click', flipForward);
        prevBtn.addEventListener('click', flipBack);

        // Swipe on the book
        let touchStartX = 0;
        const viewport = $('#flipbook-viewport');
        viewport.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
        viewport.addEventListener('touchend', (e) => {
            const diff = touchStartX - e.changedTouches[0].screenX;
            if (Math.abs(diff) > 50) {
                if (diff > 0) flipForward();
                else flipBack();
            }
        }, { passive: true });

        // Mouse drag on desktop
        let mDown = false, mStartX = 0, mDragged = false;
        viewport.addEventListener('mousedown', (e) => { mDown = true; mDragged = false; mStartX = e.clientX; });
        viewport.addEventListener('mousemove', (e) => {
            if (mDown && Math.abs(e.clientX - mStartX) > 10) mDragged = true;
        });
        viewport.addEventListener('mouseup', (e) => {
            if (!mDown) return;
            mDown = false;
            const diff = mStartX - e.clientX;
            if (Math.abs(diff) > 50) {
                if (diff > 0) flipForward(); else flipBack();
            } else if (!mDragged) {
                // Tap (no drag) — flip forward
                flipForward();
            }
        });
        viewport.addEventListener('mouseleave', () => { mDown = false; });

        updateNav();
    }

    // ===== BOOK COVER DRAG + TAP TO OPEN =====
    function initBookCover() {
        const cover = $('#book-cover');
        if (!cover) return;
        let isDragging = false;
        let dragMoved = false;
        let startX, startY, offX = 0, offY = 0;

        function onStart(e) {
            isDragging = true;
            dragMoved = false;
            const p = e.touches ? e.touches[0] : e;
            startX = p.clientX - offX;
            startY = p.clientY - offY;
            cover.style.transition = 'none';
            cover.style.animation = 'none';
        }

        function onMove(e) {
            if (!isDragging) return;
            e.preventDefault();
            const p = e.touches ? e.touches[0] : e;
            offX = p.clientX - startX;
            offY = p.clientY - startY;
            if (Math.abs(offX) > 5 || Math.abs(offY) > 5) dragMoved = true;
            cover.style.transform = `translate(${offX}px, ${offY}px) rotateY(${-offX * 0.1}deg) rotateX(${offY * 0.05}deg)`;
        }

        function onEnd() {
            if (!isDragging) return;
            isDragging = false;
            cover.style.transition = 'transform 0.5s ease';
            cover.style.transform = 'translate(0,0)';
            offX = 0; offY = 0;
            setTimeout(() => { cover.style.animation = 'bookFloat 3s ease-in-out infinite'; }, 500);

            if (!dragMoved) openBookCover();
        }

        cover.addEventListener('mousedown', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onEnd);
        cover.addEventListener('touchstart', onStart, { passive: false });
        document.addEventListener('touchmove', onMove, { passive: false });
        document.addEventListener('touchend', onEnd);
    }

    function openBookCover() {
        const cover = $('#book-cover');
        const container = $('#book-closed-container');
        const flipWrapper = $('#flipbook-wrapper');

        // Animate cover opening (flip away)
        cover.style.animation = 'none';
        cover.style.transition = 'transform 1s cubic-bezier(0.645, 0.045, 0.355, 1), opacity 0.8s ease 0.3s';
        cover.style.transformOrigin = 'left center';
        cover.style.transform = 'perspective(1200px) rotateY(-160deg) scale(0.9)';
        cover.style.opacity = '0';

        setTimeout(() => {
            container.style.display = 'none';
            flipWrapper.style.display = 'flex';
            generatePlaceholderPhotos();
            initFlipBook();
        }, 900);
    }

    // ===== MAIN WORD-BY-WORD SEQUENCE =====
    async function startExperience() {
        if (experienceStarted) return;
        experienceStarted = true;

        // Remove the tap prompt
        const prompt = $('.tap-prompt');
        if (prompt) prompt.remove();

        const wordEl = $('#big-word');

        // Clear the canvas first
        const matrixCanvas = document.getElementById('matrix-canvas');
        if (matrixCanvas) {
            const clearCtx = matrixCanvas.getContext('2d');
            clearCtx.clearRect(0, 0, matrixCanvas.width, matrixCanvas.height);
            matrixCanvas.style.opacity = '1';
        }

        const matrixRain = createMatrixRain('matrix-canvas');
        await delay(500);

        // Show words one by one
        const words = [
            { text: 'HAPPY', isHeart: false },
            { text: 'BIRTHDAY', isHeart: false },
            { text: 'FOR', isHeart: false },
            { text: 'Emiliana', isHeart: false },
            { text: '❤️', isHeart: true }
        ];

        for (const w of words) {
            wordEl.textContent = w.text;
            if (w.isHeart) {
                wordEl.classList.add('heart-mode');
                wordEl.style.fontFamily = 'inherit';
            } else {
                wordEl.classList.remove('heart-mode');
                wordEl.style.fontFamily = '';
            }

            // Fade in
            wordEl.classList.remove('fade-out');
            wordEl.classList.add('show');
            await delay(w.isHeart ? 1800 : 1200);

            // Fade out
            wordEl.classList.remove('show');
            wordEl.classList.add('fade-out');
            await delay(800);
            wordEl.classList.remove('fade-out');
        }

        // Now gradually fade matrix to black, then transition to starfield
        if (matrixRain) matrixRain.fadeOut(2000);
        await delay(2200);

        // Transition to cat page with starfield
        showPage(1);
        createStarfield('stars-canvas-cat');

        // After showing cat GIF, transition to book page
        await delay(4000);
        showPage(2);
        createStarfield('stars-canvas');
        initBookCover();
    }

    // ===== INIT =====
    function init() {
        initAudio();
        createParticlesOverlay();
        showPage(0);

        // Start the idle visualizer immediately
        drawVisualizer();

        // Pre-start: show matrix with tap prompt
        const matrixLanding = createMatrixRain('matrix-canvas');
        const wordEl = $('#big-word');
        wordEl.textContent = '♡';
        wordEl.classList.add('show', 'heart-mode');

        const prompt = document.createElement('p');
        prompt.className = 'tap-prompt';
        prompt.textContent = 'Tap anywhere to start';
        $('#page-words').appendChild(prompt);

        const firstClick = () => {
            // Stop landing matrix (we'll re-create it fresh in startExperience)
            if (matrixLanding) matrixLanding.stop();
            wordEl.classList.remove('show');
            wordEl.classList.remove('heart-mode');
            document.removeEventListener('click', firstClick);
            document.removeEventListener('touchstart', firstClick);
            startExperience();
        };

        document.addEventListener('click', firstClick);
        document.addEventListener('touchstart', firstClick);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

})();

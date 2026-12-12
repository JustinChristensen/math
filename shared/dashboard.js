(function (global) {
  'use strict';

  const TWO_PI = Math.PI * 2;

  const EXACT_PI_LABELS = {
    0: '0',
    30: 'π/6',
    45: 'π/4',
    60: 'π/3',
    90: 'π/2',
    120: '2π/3',
    135: '3π/4',
    150: '5π/6',
    180: 'π',
    210: '7π/6',
    225: '5π/4',
    240: '4π/3',
    270: '3π/2',
    300: '5π/3',
    315: '7π/4',
    330: '11π/6',
    360: '2π'
  };

  function normalizeAngle(rad) {
    const mod = rad % TWO_PI;
    return mod < 0 ? mod + TWO_PI : mod;
  }

  function formatPiFraction(rad, decimals = 3, toleranceDeg = 0.6) {
    const norm = normalizeAngle(rad);
    const deg = (norm * 180) / Math.PI;
    const nearest15 = Math.round(deg / 15) * 15;
    if (Math.abs(deg - nearest15) < toleranceDeg) {
      const key = ((nearest15 % 360) + 360) % 360;
      if (EXACT_PI_LABELS[key] !== undefined) {
        return EXACT_PI_LABELS[key];
      }
    }
    return norm.toFixed(decimals);
  }

  function createGlowSprite(size, innerColor, midColor, outerColor) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, innerColor);
    grad.addColorStop(0.28, midColor);
    grad.addColorStop(0.65, outerColor);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function createBaseSprites(extraSprites) {
    const base = {
      lime: createGlowSprite(64, 'rgba(255,255,255,1)', 'rgba(223,255,0,0.85)', 'rgba(223,255,0,0.18)'),
      cyan: createGlowSprite(48, 'rgba(255,255,255,1)', 'rgba(0,243,255,0.85)', 'rgba(0,243,255,0.15)'),
      magenta: createGlowSprite(48, 'rgba(255,255,255,1)', 'rgba(255,42,133,0.85)', 'rgba(255,42,133,0.15)'),
      purple: createGlowSprite(56, 'rgba(255,255,255,1)', 'rgba(184,77,255,0.9)', 'rgba(184,77,255,0.2)'),
      amber: createGlowSprite(56, 'rgba(255,255,255,1)', 'rgba(255,174,0,0.9)', 'rgba(255,174,0,0.18)'),
      sparkLime: createGlowSprite(24, 'rgba(255,255,240,1)', 'rgba(223,255,0,0.8)', 'rgba(223,255,0,0.1)'),
      sparkWhite: createGlowSprite(24, 'rgba(255,255,255,1)', 'rgba(210,255,180,0.8)', 'rgba(223,255,0,0.1)')
    };
    return extraSprites ? Object.assign(base, extraSprites) : base;
  }

  function createParticlePool(size) {
    const items = new Array(size);
    for (let i = 0; i < size; i++) {
      items[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        isWhite: false
      };
    }
    let cursor = 0;

    return {
      spawn(x, y, vx, vy, maxLife, particleSize, isWhite) {
        const p = items[cursor];
        cursor = (cursor + 1) % size;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.maxLife = maxLife;
        p.size = particleSize;
        p.isWhite = isWhite;
      },
      updateAndDraw(ctx, dt, sparkWhiteSprite, sparkLimeSprite, alphaScale = 0.9) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < size; i++) {
          const p = items[i];
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 12 * dt;

          ctx.globalAlpha = (1 - p.life / p.maxLife) * alphaScale;
          const sprite = p.isWhite ? sparkWhiteSprite : sparkLimeSprite;
          const half = p.size * 0.5;
          ctx.drawImage(sprite, p.x - half, p.y - half, p.size, p.size);
        }
        ctx.restore();
      }
    };
  }

  function createTextCache() {
    const cache = Object.create(null);
    return function setTextCached(key, el, val) {
      if (cache[key] !== val) {
        cache[key] = val;
        el.textContent = val;
      }
    };
  }

  function updatePauseStatusUI({ statusDot, statusText, isPaused, rotationPeriodSec, pausedText, activeText }) {
    const periodStr = Number.isInteger(rotationPeriodSec)
      ? rotationPeriodSec.toFixed(1)
      : rotationPeriodSec.toString();
    if (isPaused) {
      statusDot.classList.remove('cycle-indicator', 'bg-[#dfff00]', 'shadow-[0_0_10px_#dfff00]');
      statusDot.classList.add('bg-[#ffae00]', 'shadow-[0_0_10px_#ffae00]');
      statusText.textContent = pausedText;
      statusText.classList.add('text-amber-300');
      statusText.classList.remove('text-slate-400');
    } else {
      statusDot.classList.add('cycle-indicator', 'bg-[#dfff00]', 'shadow-[0_0_10px_#dfff00]');
      statusDot.classList.remove('bg-[#ffae00]', 'shadow-[0_0_10px_#ffae00]');
      statusText.textContent = typeof activeText === 'function' ? activeText(periodStr) : activeText;
      statusText.classList.remove('text-amber-300');
      statusText.classList.add('text-slate-400');
    }
  }

  function bindPeriodControls({ periodInput, state, minPeriod, maxPeriod, defaultPeriod, onUpdate }) {
    periodInput.addEventListener('input', () => {
      const parsed = parseFloat(periodInput.value);
      if (Number.isFinite(parsed) && parsed >= minPeriod) {
        state.rotationPeriodSec = Math.min(maxPeriod, parsed);
        if (!state.isPaused) onUpdate();
      }
    });

    periodInput.addEventListener('blur', () => {
      const parsed = parseFloat(periodInput.value);
      if (!Number.isFinite(parsed) || parsed < minPeriod) {
        state.rotationPeriodSec = defaultPeriod;
      }
      periodInput.value = state.rotationPeriodSec.toString();
      onUpdate();
    });
  }

  function bindUnitToggle({ btnRad, btnDeg, state, onChange }) {
    const activeCls = 'px-3 py-1 text-xs font-semibold transition-all bg-[#dfff00]/15 text-[#dfff00]';
    const inactiveCls = 'px-3 py-1 text-xs font-semibold transition-all text-slate-400 hover:text-slate-200';

    function setUnitMode(mode) {
      if (state.unitMode === mode) return;
      state.unitMode = mode;
      btnRad.className = mode === 'rad' ? activeCls : inactiveCls;
      btnDeg.className = mode === 'deg' ? activeCls : inactiveCls;
      if (onChange) onChange(mode);
    }

    btnRad.addEventListener('click', () => setUnitMode('rad'));
    btnDeg.addEventListener('click', () => setUnitMode('deg'));
    return setUnitMode;
  }

  function bindDashboardKeyboard({ state, periodInput, periodStep, minPeriod, maxPeriod, onPauseChange, onStepAngle, onCustomKey }) {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();

      if (key === 'k' || key === 'j') {
        e.preventDefault();
        const delta = key === 'k' ? -periodStep : periodStep;
        state.rotationPeriodSec = Math.max(
          minPeriod,
          Math.min(maxPeriod, Math.round((state.rotationPeriodSec + delta) * 1e10) / 1e10)
        );
        periodInput.value = state.rotationPeriodSec.toString();
        onPauseChange();
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        if (e.repeat) return;
        state.isPaused = !state.isPaused;
        onPauseChange();
        return;
      }

      if (onCustomKey && onCustomKey(key, e)) {
        return;
      }

      if (key !== 'h' && key !== 'l') return;
      e.preventDefault();
      const stepRad = (e.shiftKey ? 10 : 2) * (Math.PI / 180);
      const delta = key === 'h' ? stepRad : -stepRad;
      onStepAngle(delta);
    });
  }

  function observeCanvasResize(wrappers, onResize) {
    const observer = new ResizeObserver(() => onResize());
    for (let i = 0; i < wrappers.length; i++) {
      observer.observe(wrappers[i]);
    }
    return observer;
  }

  function startAnimationLoop(onFrame) {
    let lastTimestamp = 0;
    function tick(now) {
      if (!lastTimestamp) lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      onFrame(dt, now);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  global.MathDashboard = {
    TWO_PI,
    normalizeAngle,
    formatPiFraction,
    createGlowSprite,
    createBaseSprites,
    createParticlePool,
    createTextCache,
    updatePauseStatusUI,
    bindPeriodControls,
    bindUnitToggle,
    bindDashboardKeyboard,
    observeCanvasResize,
    startAnimationLoop
  };
})(window);

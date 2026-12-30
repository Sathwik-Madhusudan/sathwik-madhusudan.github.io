(function (globalScope) {
  'use strict';

  const STOVES = Object.freeze([
    Object.freeze({
      id: 'wok',
      index: 0,
      name: 'Swift Wok',
      cap: 4,
      cool: 2,
      specialty: 'wok',
      specialtyLabel: 'Wok',
      blurb: 'Cools fast (−2), small cap',
    }),
    Object.freeze({
      id: 'pot',
      index: 1,
      name: 'Broth Pot',
      cap: 5,
      cool: 1,
      specialty: 'broth',
      specialtyLabel: 'Broth',
      blurb: 'Balanced pot (−1 cool)',
    }),
    Object.freeze({
      id: 'clay',
      index: 2,
      name: 'Heavy Clay',
      cap: 6,
      cool: 1,
      specialty: 'rich',
      specialtyLabel: 'Rich',
      blurb: 'Deep cap (6), holds heat',
    }),
  ]);

  const STYLE_META = Object.freeze({
    wok: Object.freeze({ label: 'WOK', tag: 'Wok' }),
    broth: Object.freeze({ label: 'BROTH', tag: 'Broth' }),
    rich: Object.freeze({ label: 'RICH', tag: 'Rich' }),
  });

  const SHIFTS = Object.freeze([
    Object.freeze({
      id: 'midnight-rush',
      name: 'Midnight Rush',
      orders: Object.freeze([
        Object.freeze({ name: 'Clear Shio', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Bone Tonkotsu', style: 'rich', heat: 4 }),
        Object.freeze({ name: 'Scallion Wok', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Black Garlic', style: 'rich', heat: 4 }),
        Object.freeze({ name: 'Red Miso', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Blistered Wok', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Midnight Boss', style: 'rich', heat: 5 }),
      ]),
    }),
    Object.freeze({
      id: 'rainy-counter',
      name: 'Rainy Counter',
      orders: Object.freeze([
        Object.freeze({ name: 'Ginger Wok', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Pepper Wok', style: 'wok', heat: 3 }),
        Object.freeze({ name: 'Dashi Broth', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Sesame Rich', style: 'rich', heat: 4 }),
        Object.freeze({ name: 'Kelp Broth', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Chili Wok', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Last-Train Boss', style: 'rich', heat: 5 }),
      ]),
    }),
    Object.freeze({
      id: 'neon-rush',
      name: 'Neon Rush',
      orders: Object.freeze([
        Object.freeze({ name: 'Shio Broth', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Miso Broth', style: 'broth', heat: 4 }),
        Object.freeze({ name: 'Garlic Wok', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Black Tonkotsu', style: 'rich', heat: 4 }),
        Object.freeze({ name: 'Yuzu Shio', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Smoked Tantan', style: 'wok', heat: 4 }),
        Object.freeze({ name: 'Charred Shoyu', style: 'broth', heat: 3 }),
        Object.freeze({ name: 'Dawn Special', style: 'rich', heat: 5 }),
      ]),
    }),
  ]);

  function normalizeShiftIndex(index) {
    const n = SHIFTS.length;
    const raw = Number.isInteger(index) ? index : 0;
    return ((raw % n) + n) % n;
  }

  function effectiveHeat(stove, order) {
    if (!stove || !order) return 0;
    const discount = stove.specialty === order.style ? 1 : 0;
    return Math.max(1, order.heat - discount);
  }

  function createGame(shiftIndex) {
    const idx = normalizeShiftIndex(shiftIndex);
    const shift = SHIFTS[idx];
    return {
      shiftIndex: idx,
      shiftName: shift.name,
      orders: shift.orders,
      orderIndex: 0,
      served: 0,
      heats: STOVES.map(() => 0),
      status: 'playing',
      reason: null,
      failedStove: null,
      overflowHeat: null,
      lastMove: null,
      history: [],
      currentOrder: shift.orders[0] || null,
      nextOrder: shift.orders[1] || null,
    };
  }

  function previewStove(state, stoveIndex) {
    const stove = STOVES[stoveIndex];
    if (!stove) {
      throw new RangeError(`Invalid stove index: ${stoveIndex}`);
    }
    const order = state.currentOrder;
    const currentHeat = state.heats[stoveIndex];
    if (!order || state.status === 'won') {
      return {
        stoveIndex,
        currentHeat,
        cap: stove.cap,
        addHeat: 0,
        matchedSpecialty: false,
        projectedHeat: currentHeat,
        safe: true,
        risk: 'idle',
        idleCooling: STOVES.map(() => 0),
      };
    }

    const matchedSpecialty = stove.specialty === order.style;
    const addHeat = effectiveHeat(stove, order);
    const projectedHeat = currentHeat + addHeat;
    const safe = projectedHeat <= stove.cap;
    const risk = !safe ? 'boil' : projectedHeat === stove.cap ? 'edge' : 'safe';
    const idleCooling = STOVES.map((s, i) => {
      if (i === stoveIndex) return 0;
      return Math.min(state.heats[i], s.cool);
    });

    return {
      stoveIndex,
      currentHeat,
      cap: stove.cap,
      addHeat,
      matchedSpecialty,
      projectedHeat,
      safe,
      risk,
      idleCooling,
    };
  }

  function applyMove(state, stoveIndex) {
    if (!state || state.status !== 'playing') {
      return state;
    }
    const stove = STOVES[stoveIndex];
    if (!stove) {
      return state;
    }
    const order = state.currentOrder;
    if (!order) {
      return state;
    }

    const preview = previewStove(state, stoveIndex);
    const nextHistory = state.history.concat(stoveIndex);

    if (!preview.safe) {
      const boundedHeats = state.heats.map((h, i) =>
        i === stoveIndex ? stove.cap : h
      );
      return {
        ...state,
        heats: boundedHeats,
        status: 'lost',
        reason: 'boil-over',
        failedStove: stoveIndex,
        overflowHeat: preview.projectedHeat,
        lastMove: {
          stoveIndex,
          order,
          addHeat: preview.addHeat,
          matchedSpecialty: preview.matchedSpecialty,
          projectedHeat: preview.projectedHeat,
          boiledOver: true,
        },
        history: nextHistory,
      };
    }

    const nextHeats = STOVES.map((s, i) => {
      if (i === stoveIndex) {
        return Math.min(s.cap, Math.max(0, preview.projectedHeat));
      }
      return Math.max(0, state.heats[i] - s.cool);
    });

    const nextOrderIndex = state.orderIndex + 1;
    const nextServed = state.served + 1;
    const nextCurrentOrder = state.orders[nextOrderIndex] || null;
    const upcomingOrder = state.orders[nextOrderIndex + 1] || null;

    const baseNext = {
      ...state,
      orderIndex: nextOrderIndex,
      served: nextServed,
      heats: nextHeats,
      currentOrder: nextCurrentOrder,
      nextOrder: upcomingOrder,
      lastMove: {
        stoveIndex,
        order,
        addHeat: preview.addHeat,
        matchedSpecialty: preview.matchedSpecialty,
        projectedHeat: preview.projectedHeat,
        boiledOver: false,
      },
      history: nextHistory,
    };

    if (!nextCurrentOrder) {
      return {
        ...baseNext,
        status: 'won',
        reason: 'complete',
      };
    }

    const anySafeNext = STOVES.some((_, idx) => previewStove(baseNext, idx).safe);
    if (!anySafeNext) {
      return {
        ...baseNext,
        status: 'lost',
        reason: 'jammed',
        failedStove: null,
        overflowHeat: null,
      };
    }

    return baseNext;
  }

  function undoMove(state) {
    if (!state || !Array.isArray(state.history) || state.history.length === 0) {
      return state;
    }
    let replayed = createGame(state.shiftIndex);
    const keepCount = state.history.length - 1;
    for (let i = 0; i < keepCount; i++) {
      replayed = applyMove(replayed, state.history[i]);
    }
    return replayed;
  }

  function resetGame(state) {
    const idx = state ? state.shiftIndex : 0;
    return createGame(idx);
  }

  function nextShift(state) {
    const idx = state ? state.shiftIndex + 1 : 0;
    return createGame(idx);
  }

  function getTemperature(state) {
    if (!state) return 'calm';
    if (state.status === 'won') return 'won';
    if (state.status === 'lost') return 'lost';
    const anyHot = STOVES.some((stove, idx) => state.heats[idx] >= stove.cap - 1);
    return anyHot ? 'hot' : 'calm';
  }

  function getTicketSummary(state, index) {
    const order = state && state.orders ? state.orders[index] : null;
    if (!order) {
      throw new RangeError(`Invalid ticket index: ${index}`);
    }
    let ticketState = 'queued';
    let tag = STYLE_META[order.style].label;

    if (index < state.served) {
      ticketState = 'done';
      tag = 'DONE';
    } else if (state.status === 'lost' && index === state.orderIndex) {
      ticketState = 'failed';
      tag = state.reason === 'boil-over' ? 'BOIL' : 'JAM';
    } else if (state.status === 'playing' && index === state.orderIndex) {
      ticketState = 'current';
      tag = 'NOW';
    } else if (state.status === 'playing' && index === state.orderIndex + 1) {
      ticketState = 'next';
      tag = 'NEXT';
    }

    const heatLabel = `+${order.heat}`;
    const styleName = STYLE_META[order.style].tag;
    const ariaLabel = `Order ${index + 1}: ${order.name}, ${styleName}, ${heatLabel} heat, ${ticketState}`;

    return {
      index,
      state: ticketState,
      tag,
      heatLabel,
      ariaLabel,
    };
  }

  const ENGINE = {
    STOVES,
    SHIFTS,
    createGame,
    effectiveHeat,
    previewStove,
    applyMove,
    undoMove,
    resetGame,
    nextShift,
    getTicketSummary,
    getTemperature,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ENGINE;
  }

  // Browser Web Component registration (skipped in pure Node)
  if (typeof HTMLElement === 'undefined' || typeof customElements === 'undefined') {
    return;
  }

  const STYLES = `
    :host {
      display: block;
      width: 100%;
      box-sizing: border-box;
      font-family: inherit;
      color: #edf1ff;
      --ink: #10132c;
      --panel: #171b3d;
      --panel-hi: #212754;
      --mint: #73f6ea;
      --violet: #aca4ff;
      --pink: #ff4289;
      --paper: #edf1ff;
      container-type: inline-size;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .shell {
      position: relative;
      background:
        radial-gradient(circle at 12px 12px, rgba(172, 164, 255, 0.1) 1.2px, transparent 1.3px) 0 0 / 16px 16px,
        linear-gradient(180deg, #171b3d 0%, #10132c 100%);
      border: 3px solid var(--paper);
      border-radius: 14px;
      box-shadow: 5px 5px 0 var(--violet);
      padding: 14px;
      display: grid;
      gap: 12px;
      width: 100%;
      min-width: 0;
    }

    /* Header bar */
    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      border-bottom: 2px solid rgba(237, 241, 255, 0.22);
      padding-bottom: 10px;
    }

    .shift-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .shift-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--paper);
      color: var(--ink);
      border: 2px solid var(--ink);
      border-radius: 6px;
      padding: 3px 9px;
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      box-shadow: 2px 2px 0 var(--mint);
    }

    .rules-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 0.76rem;
      line-height: 1.3;
      color: var(--paper);
    }

    .rule-chip {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1.5px solid rgba(172, 164, 255, 0.55);
      background: rgba(16, 19, 44, 0.7);
      white-space: nowrap;
    }

    .rule-chip strong {
      color: var(--mint);
      margin-right: 4px;
      font-weight: 800;
    }

    .rule-chip.warn strong {
      color: var(--pink);
    }

    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .ctrl-btn {
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: var(--ink);
      background: var(--paper);
      border: 2.5px solid var(--ink);
      border-radius: 8px;
      padding: 6px 11px;
      min-height: 36px;
      cursor: pointer;
      box-shadow: 3px 3px 0 var(--violet);
      transition: transform 0.12s ease, box-shadow 0.12s ease, background-color 0.12s ease;
    }

    .ctrl-btn:hover:not(:disabled) {
      background: var(--mint);
      color: var(--ink);
      border-color: var(--ink);
      transform: translate(-1px, -1px);
      box-shadow: 4px 4px 0 var(--violet);
    }

    .ctrl-btn:active:not(:disabled) {
      transform: translate(2px, 2px);
      box-shadow: 1px 1px 0 var(--violet);
    }

    .ctrl-btn:disabled {
      cursor: default;
      opacity: 0.45;
      box-shadow: 2px 2px 0 rgba(172, 164, 255, 0.35);
    }

    .ctrl-btn[data-muted="true"] {
      background: rgba(237, 241, 255, 0.14);
      color: rgba(237, 241, 255, 0.8);
      border-color: rgba(237, 241, 255, 0.45);
      box-shadow: 2px 2px 0 rgba(172, 164, 255, 0.45);
    }

    .ctrl-btn:focus-visible,
    .stove-btn:focus-visible {
      outline: 3px solid var(--mint);
      outline-offset: 2px;
    }

    /* Ticket rail */
    .tickets {
      display: grid;
      grid-template-columns: repeat(var(--ticket-count, 7), minmax(0, 1fr));
      gap: 6px;
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .ticket {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      padding: 5px 3px;
      min-height: 54px;
      min-width: 0;
      border-radius: 7px;
      border: 2px solid rgba(237, 241, 255, 0.35);
      background: rgba(16, 19, 44, 0.72);
      color: rgba(237, 241, 255, 0.78);
      font-size: 0.7rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }

    .ticket-num {
      font-size: 0.65rem;
      line-height: 1.05;
      opacity: 0.85;
      white-space: nowrap;
    }

    .ticket-tag {
      font-size: 0.66rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      line-height: 1.1;
      white-space: nowrap;
    }

    .ticket-heat {
      font-size: 0.66rem;
      font-weight: 900;
      line-height: 1.05;
      color: var(--pink);
      white-space: nowrap;
    }

    .ticket[data-state="done"] .ticket-heat {
      color: var(--mint);
      opacity: 0.75;
    }

    .ticket[data-state="current"] .ticket-heat,
    .ticket[data-state="failed"] .ticket-heat {
      color: var(--ink);
    }

    .ticket[data-state="next"] .ticket-heat {
      color: var(--paper);
    }

    .ticket[data-state="done"] {
      background: rgba(115, 246, 234, 0.16);
      border-color: var(--mint);
      color: var(--mint);
    }

    .ticket[data-state="current"] {
      background: var(--paper);
      border-color: var(--ink);
      color: var(--ink);
      box-shadow: 3px 3px 0 var(--mint);
      transform: translateY(-1px);
    }

    .ticket[data-state="next"] {
      border-style: dashed;
      border-color: var(--violet);
      color: var(--violet);
      background: rgba(172, 164, 255, 0.12);
    }

    .ticket[data-state="failed"] {
      background: var(--pink);
      border-color: var(--paper);
      color: var(--ink);
      box-shadow: 3px 3px 0 var(--ink);
    }

    /* Order desk: Current + Up Next */
    .order-desk {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: 10px;
    }

    .order-card {
      border-radius: 10px;
      padding: 10px 12px;
      border: 2.5px solid var(--paper);
      background: var(--panel-hi);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 68px;
      min-width: 0;
    }

    .order-card.current {
      background: var(--paper);
      color: var(--ink);
      border-color: var(--ink);
      box-shadow: 4px 4px 0 var(--mint);
    }

    .order-card.next {
      border-style: dashed;
      border-color: var(--violet);
      background: rgba(23, 27, 61, 0.9);
    }

    .order-copy {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }

    .order-kicker {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.8;
    }

    .order-name {
      font-size: 1.02rem;
      font-weight: 900;
      line-height: 1.15;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .order-card.next .order-name {
      font-size: 0.94rem;
      color: var(--paper);
    }

    .order-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      flex-shrink: 0;
    }

    .style-badge,
    .heat-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      font-variant-numeric: tabular-nums;
      border: 2px solid var(--ink);
    }

    .style-badge {
      background: var(--violet);
      color: var(--ink);
    }

    .heat-badge {
      background: var(--pink);
      color: var(--ink);
    }

    .order-card.next .style-badge {
      background: rgba(172, 164, 255, 0.22);
      color: var(--violet);
      border-color: var(--violet);
    }

    .order-card.next .heat-badge {
      background: rgba(255, 66, 137, 0.2);
      color: var(--paper);
      border-color: var(--pink);
    }

    /* Stoves grid */
    .stoves {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }

    .stove-btn {
      position: relative;
      font-family: inherit;
      color: var(--paper);
      background: var(--panel);
      border: 3px solid var(--paper);
      border-radius: 12px;
      padding: 10px 10px 11px;
      display: grid;
      grid-template-rows: auto auto auto auto;
      gap: 8px;
      text-align: left;
      cursor: pointer;
      box-shadow: 4px 4px 0 var(--ink);
      transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease, background-color 0.12s ease;
      min-width: 0;
    }

    .stove-btn:hover:not(:disabled) {
      transform: translate(-2px, -2px);
      background: var(--panel-hi);
      box-shadow: 6px 6px 0 var(--mint);
      border-color: var(--mint);
    }

    .stove-btn[data-risk="edge"]:hover:not(:disabled) {
      box-shadow: 6px 6px 0 var(--violet);
      border-color: var(--violet);
    }

    .stove-btn[data-risk="boil"] {
      border-style: dashed;
      border-color: var(--pink);
    }

    .stove-btn[data-risk="boil"]:hover:not(:disabled) {
      box-shadow: 6px 6px 0 var(--pink);
      border-color: var(--pink);
    }

    .stove-btn[data-failed="true"] {
      background: rgba(255, 66, 137, 0.2);
      border-color: var(--pink);
      border-style: solid;
      box-shadow: 4px 4px 0 var(--pink);
    }

    .stove-btn:active:not(:disabled) {
      transform: translate(2px, 2px);
      box-shadow: 2px 2px 0 var(--ink);
    }

    .stove-btn:disabled {
      cursor: default;
      opacity: 0.88;
    }

    .stove-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      min-width: 0;
    }

    .stove-title-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .keycap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      flex-shrink: 0;
      border-radius: 5px;
      background: var(--paper);
      color: var(--ink);
      border: 2px solid var(--ink);
      font-size: 0.76rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    .stove-name {
      font-size: 0.9rem;
      font-weight: 900;
      line-height: 1.15;
      color: var(--paper);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cool-pill {
      font-size: 0.68rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--mint);
      border: 1.5px solid var(--mint);
      border-radius: 999px;
      padding: 1px 6px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .stove-art {
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(16, 19, 44, 0.72);
      border: 2px solid rgba(237, 241, 255, 0.22);
      border-radius: 9px;
      padding: 4px 6px;
      height: 92px;
      overflow: hidden;
    }

    .stove-svg {
      width: 100%;
      max-width: 132px;
      height: 82px;
      display: block;
    }

    /* Manga steam animation (disabled under quiet / prefers-reduced-motion) */
    .steam-path {
      transform-origin: center bottom;
      animation: steamRise 2.2s ease-in-out infinite;
    }

    .steam-path.s2 {
      animation-delay: 0.45s;
    }

    .steam-path.s3 {
      animation-delay: 0.9s;
    }

    @keyframes steamRise {
      0%, 100% {
        transform: translateY(0px);
        opacity: 0.72;
      }
      50% {
        transform: translateY(-4px);
        opacity: 1;
      }
    }

    /* Heat gauge */
    .meter-block {
      display: grid;
      gap: 4px;
    }

    .meter-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 0.74rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .spec-tag {
      padding: 1px 6px;
      border-radius: 4px;
      border: 1.5px solid rgba(172, 164, 255, 0.55);
      color: var(--violet);
      font-size: 0.68rem;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }

    .spec-tag[data-match="true"] {
      background: var(--mint);
      color: var(--ink);
      border-color: var(--ink);
    }

    .segments {
      display: grid;
      grid-template-columns: repeat(var(--cap, 4), minmax(0, 1fr));
      gap: 4px;
      height: 12px;
    }

    .seg {
      border-radius: 3px;
      border: 2px solid var(--paper);
      background: rgba(16, 19, 44, 0.85);
    }

    .seg[data-fill="hot"] {
      background: var(--violet);
      border-color: var(--paper);
    }

    .seg[data-fill="critical"] {
      background: var(--pink);
      border-color: var(--paper);
    }

    .seg[data-fill="preview-safe"] {
      background: repeating-linear-gradient(
        -45deg,
        var(--mint),
        var(--mint) 3px,
        #10132c 3px,
        #10132c 6px
      );
      border-color: var(--mint);
    }

    .seg[data-fill="preview-boil"] {
      background: repeating-linear-gradient(
        -45deg,
        var(--pink),
        var(--pink) 3px,
        #10132c 3px,
        #10132c 6px
      );
      border-color: var(--pink);
    }

    /* Choice preview badge */
    .preview-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      border-radius: 7px;
      padding: 5px 8px;
      font-size: 0.74rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      border: 2px solid var(--ink);
      background: rgba(115, 246, 234, 0.16);
      color: var(--mint);
      border-color: var(--mint);
    }

    .preview-pill[data-risk="edge"] {
      background: rgba(172, 164, 255, 0.22);
      color: var(--paper);
      border-color: var(--violet);
    }

    .preview-pill[data-risk="boil"] {
      background: var(--pink);
      color: var(--ink);
      border-color: var(--paper);
    }

    .preview-pill[data-risk="idle"] {
      background: rgba(237, 241, 255, 0.1);
      color: var(--paper);
      border-color: rgba(237, 241, 255, 0.35);
    }

    /* Microcopy / outcome bar (fixed min-height to prevent layout jumps) */
    .feedback {
      border-radius: 10px;
      border: 2.5px solid var(--violet);
      background: rgba(16, 19, 44, 0.85);
      padding: 9px 12px;
      min-height: 54px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 0.83rem;
      line-height: 1.35;
    }

    .feedback[data-tone="win"] {
      background: var(--mint);
      color: var(--ink);
      border-color: var(--ink);
      box-shadow: 4px 4px 0 var(--violet);
      font-weight: 800;
    }

    .feedback[data-tone="fail"] {
      background: var(--pink);
      color: var(--ink);
      border-color: var(--paper);
      box-shadow: 4px 4px 0 var(--ink);
      font-weight: 800;
    }

    .feedback-text {
      margin: 0;
      flex: 1 1 200px;
    }

    .feedback-meta {
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-variant-numeric: tabular-nums;
      opacity: 0.9;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    /* Responsive layout for narrow containers / 310px phones */
    @container (max-width: 620px) {
      .shell {
        padding: 10px;
        gap: 10px;
        box-shadow: 4px 4px 0 var(--violet);
      }

      .order-desk {
        grid-template-columns: 1fr;
      }

      .stoves {
        grid-template-columns: 1fr;
      }

      .stove-btn {
        grid-template-columns: 88px minmax(0, 1fr);
        grid-template-rows: auto auto auto;
        align-items: center;
        column-gap: 10px;
        row-gap: 6px;
        padding: 9px;
      }

      .stove-head {
        grid-column: 1 / -1;
      }

      .stove-art {
        grid-column: 1;
        grid-row: 2 / 4;
        height: 74px;
      }

      .stove-svg {
        height: 66px;
      }

      .meter-block {
        grid-column: 2;
        grid-row: 2;
      }

      .preview-pill {
        grid-column: 2;
        grid-row: 3;
      }

      .tickets {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    @container (max-width: 420px) {
      .order-card {
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 6px 10px;
      }

      .order-name {
        white-space: normal;
        overflow: visible;
        text-overflow: clip;
      }

      .order-badges {
        justify-content: flex-start;
      }
    }

    @container (max-width: 320px) {
      .shell {
        padding: 8px;
        gap: 8px;
      }

      .tickets {
        gap: 4px;
      }

      .ticket {
        padding: 4px 2px;
        min-height: 50px;
      }

      .ticket-num,
      .ticket-tag,
      .ticket-heat {
        font-size: 0.62rem;
        letter-spacing: 0;
      }

      .stove-btn {
        grid-template-columns: 70px minmax(0, 1fr);
        column-gap: 8px;
        padding: 8px;
      }

      .stove-art {
        height: 68px;
        padding: 3px;
      }

      .stove-svg {
        height: 60px;
      }

      .preview-pill {
        padding: 4px 6px;
        font-size: 0.68rem;
      }
    }

    /* Viewport media-query fallbacks when container queries are unavailable */
    @media (max-width: 620px) {
      .shell {
        padding: 10px;
        gap: 10px;
        box-shadow: 4px 4px 0 var(--violet);
      }

      .order-desk {
        grid-template-columns: 1fr;
      }

      .stoves {
        grid-template-columns: 1fr;
      }

      .stove-btn {
        grid-template-columns: 88px minmax(0, 1fr);
        grid-template-rows: auto auto auto;
        align-items: center;
        column-gap: 10px;
        row-gap: 6px;
        padding: 9px;
      }

      .stove-head {
        grid-column: 1 / -1;
      }

      .stove-art {
        grid-column: 1;
        grid-row: 2 / 4;
        height: 74px;
      }

      .stove-svg {
        height: 66px;
      }

      .meter-block {
        grid-column: 2;
        grid-row: 2;
      }

      .preview-pill {
        grid-column: 2;
        grid-row: 3;
      }

      .tickets {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    @media (max-width: 420px) {
      .order-card {
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 6px 10px;
      }

      .order-name {
        white-space: normal;
        overflow: visible;
        text-overflow: clip;
      }

      .order-badges {
        justify-content: flex-start;
      }
    }

    @media (max-width: 320px) {
      .shell {
        padding: 8px;
        gap: 8px;
      }

      .tickets {
        gap: 4px;
      }

      .ticket {
        padding: 4px 2px;
        min-height: 50px;
      }

      .ticket-num,
      .ticket-tag,
      .ticket-heat {
        font-size: 0.62rem;
        letter-spacing: 0;
      }

      .stove-btn {
        grid-template-columns: 70px minmax(0, 1fr);
        column-gap: 8px;
        padding: 8px;
      }

      .stove-art {
        height: 68px;
        padding: 3px;
      }

      .stove-svg {
        height: 60px;
      }

      .preview-pill {
        padding: 4px 6px;
        font-size: 0.68rem;
      }
    }

    /* Respect quiet attribute and prefers-reduced-motion */
    :host([quiet]) *,
    :host([quiet]) *::before,
    :host([quiet]) *::after {
      animation: none !important;
      transition: none !important;
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  `;

  function buildPotSvg(stove, heat, risk, failed) {
    const ratio = heat / stove.cap;
    const flameColor = failed || risk === 'boil'
      ? '#ff4289'
      : ratio >= 0.75
        ? '#ff4289'
        : ratio >= 0.4
          ? '#aca4ff'
          : '#73f6ea';
    const flameVisible = heat > 0 || failed;
    const steamColor = failed ? '#ff4289' : ratio >= 0.75 ? '#ff4289' : '#73f6ea';
    const steamOpacity = failed ? 1 : heat === 0 ? 0.18 : Math.min(1, 0.35 + ratio * 0.65);

    const steamPaths = failed
      ? `
        <path class="steam-path s1" d="M40 24 L32 10 M52 20 L52 6 M68 20 L74 8 M84 24 L94 12" stroke="#ff4289" stroke-width="3" stroke-linecap="round"/>
        <circle cx="46" cy="14" r="3" fill="#ff4289"/>
        <circle cx="78" cy="14" r="3" fill="#edf1ff"/>
      `
      : `
        <path class="steam-path s1" d="M44 28 C40 22, 48 16, 44 9" fill="none" stroke="${steamColor}" stroke-width="2.5" stroke-linecap="round" opacity="${steamOpacity}"/>
        <path class="steam-path s2" d="M62 26 C58 19, 66 13, 62 6" fill="none" stroke="${steamColor}" stroke-width="2.8" stroke-linecap="round" opacity="${steamOpacity}"/>
        <path class="steam-path s3" d="M80 28 C76 22, 84 16, 80 9" fill="none" stroke="${steamColor}" stroke-width="2.5" stroke-linecap="round" opacity="${steamOpacity}"/>
      `;

    let vesselSvg = '';
    if (stove.id === 'wok') {
      vesselSvg = `
        <line x1="94" y1="42" x2="118" y2="31" stroke="#edf1ff" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="94" y1="42" x2="118" y2="31" stroke="#10132c" stroke-width="2" stroke-linecap="round"/>
        <path d="M22 40 Q60 72 98 40 Z" fill="#212754" stroke="#edf1ff" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="60" cy="40" rx="38" ry="6" fill="#aca4ff" stroke="#10132c" stroke-width="2.5"/>
        <path d="M36 40 Q60 45 84 40" fill="none" stroke="#73f6ea" stroke-width="2.2" stroke-linecap="round"/>
      `;
    } else if (stove.id === 'pot') {
      vesselSvg = `
        <path d="M24 44 L16 44 L16 52 L24 52" fill="none" stroke="#edf1ff" stroke-width="3" stroke-linejoin="round"/>
        <path d="M96 44 L104 44 L104 52 L96 52" fill="none" stroke="#edf1ff" stroke-width="3" stroke-linejoin="round"/>
        <rect x="26" y="34" width="68" height="30" rx="6" fill="#212754" stroke="#edf1ff" stroke-width="3"/>
        <ellipse cx="60" cy="34" rx="34" ry="5.5" fill="#73f6ea" stroke="#10132c" stroke-width="2.5"/>
        <line x1="76" y1="34" x2="90" y2="18" stroke="#edf1ff" stroke-width="3" stroke-linecap="round"/>
      `;
    } else {
      const lidTransform = failed ? ' transform="rotate(-12 60 34) translate(0 -4)"' : '';
      vesselSvg = `
        <path d="M22 48 C14 48, 14 56, 24 56" fill="none" stroke="#edf1ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M98 48 C106 48, 106 56, 96 56" fill="none" stroke="#edf1ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M24 42 C24 62, 36 66, 60 66 C84 66, 96 62, 96 42 Z" fill="#212754" stroke="#edf1ff" stroke-width="3" stroke-linejoin="round"/>
        <g${lidTransform}>
          <path d="M26 42 C32 28, 88 28, 94 42 Z" fill="#aca4ff" stroke="#10132c" stroke-width="2.8" stroke-linejoin="round"/>
          <rect x="53" y="25" width="14" height="6" rx="3" fill="#edf1ff" stroke="#10132c" stroke-width="2"/>
        </g>
      `;
    }

    const flameSvg = flameVisible
      ? `
        <path d="M36 74 Q42 64 48 74 Q54 62 60 74 Q66 62 72 74 Q78 64 84 74" fill="none" stroke="${flameColor}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      `
      : `
        <line x1="36" y1="74" x2="84" y2="74" stroke="rgba(237,241,255,0.28)" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round"/>
      `;

    return `
      <svg class="stove-svg" viewBox="0 0 124 84" aria-hidden="true" focusable="false">
        ${steamPaths}
        ${vesselSvg}
        ${flameSvg}
        <rect x="20" y="76" width="84" height="5" rx="2.5" fill="#edf1ff" stroke="#10132c" stroke-width="1.5"/>
      </svg>
    `;
  }

  class RamenRushElement extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._state = createGame(0);
      this._hoveredStove = null;
      this._built = false;
      this._onKeyDown = this._handleKeyDown.bind(this);
    }

    connectedCallback() {
      if (!this._built) {
        this._buildDOM();
        this._built = true;
      }
      this._render('Shift ready. Pick a stove with buttons or keys 1 to 3.');
      this.setAttribute('data-ready', 'true');
    }

    _buildDOM() {
      const root = this.shadowRoot;
      root.innerHTML = `
        <style>${STYLES}</style>
        <div class="shell" role="region" aria-label="Night ramen stove scheduling puzzle">
          <div class="topbar">
            <div class="shift-meta">
              <span class="shift-pill" data-el="shift-pill"></span>
              <div class="rules-strip" aria-label="Rules">
                <span class="rule-chip"><strong>Match style</strong> −1 heat</span>
                <span class="rule-chip"><strong>Idle stoves</strong> auto-cool</span>
                <span class="rule-chip warn"><strong>Over cap</strong> boil over</span>
              </div>
            </div>
            <div class="controls">
              <button type="button" class="ctrl-btn" data-action="undo">Undo</button>
              <button type="button" class="ctrl-btn" data-action="reset">Reset</button>
              <button type="button" class="ctrl-btn" data-action="next-shift">Next Shift</button>
            </div>
          </div>

          <ol class="tickets" data-el="tickets" aria-label="Order tickets"></ol>

          <div class="order-desk">
            <div class="order-card current" data-el="current-card">
              <div class="order-copy">
                <span class="order-kicker" data-el="current-kicker">Now Serving</span>
                <span class="order-name" data-el="current-name"></span>
              </div>
              <div class="order-badges" data-el="current-badges"></div>
            </div>

            <div class="order-card next" data-el="next-card">
              <div class="order-copy">
                <span class="order-kicker">Up Next</span>
                <span class="order-name" data-el="next-name"></span>
              </div>
              <div class="order-badges" data-el="next-badges"></div>
            </div>
          </div>

          <div class="stoves" data-el="stoves" role="group" aria-label="Choose a stove">
            ${STOVES.map((stove, i) => `
              <button type="button" class="stove-btn" data-stove="${i}">
                <div class="stove-head">
                  <span class="stove-title-wrap">
                    <span class="keycap" aria-hidden="true">${i + 1}</span>
                    <span class="stove-name">${stove.name}</span>
                  </span>
                  <span class="cool-pill">COOL −${stove.cool}</span>
                </div>
                <div class="stove-art" data-art="${i}"></div>
                <div class="meter-block">
                  <div class="meter-label">
                    <span data-heat-text="${i}"></span>
                    <span class="spec-tag" data-spec="${i}">${stove.specialtyLabel} −1</span>
                  </div>
                  <div class="segments" style="--cap:${stove.cap}" data-segs="${i}" aria-hidden="true">
                    ${Array.from({ length: stove.cap }, () => '<span class="seg"></span>').join('')}
                  </div>
                </div>
                <div class="preview-pill" data-preview="${i}">
                  <span data-preview-math="${i}"></span>
                  <span data-preview-tag="${i}"></span>
                </div>
              </button>
            `).join('')}
          </div>

          <div class="feedback" data-el="feedback" data-tone="info">
            <p class="feedback-text" data-el="feedback-text"></p>
            <span class="feedback-meta" data-el="feedback-meta"></span>
          </div>

          <div class="sr-only" role="status" aria-live="polite" aria-atomic="true" data-el="live"></div>
        </div>
      `;

      this._els = {
        shiftPill: root.querySelector('[data-el="shift-pill"]'),
        tickets: root.querySelector('[data-el="tickets"]'),
        currentKicker: root.querySelector('[data-el="current-kicker"]'),
        currentName: root.querySelector('[data-el="current-name"]'),
        currentBadges: root.querySelector('[data-el="current-badges"]'),
        nextName: root.querySelector('[data-el="next-name"]'),
        nextBadges: root.querySelector('[data-el="next-badges"]'),
        feedback: root.querySelector('[data-el="feedback"]'),
        feedbackText: root.querySelector('[data-el="feedback-text"]'),
        feedbackMeta: root.querySelector('[data-el="feedback-meta"]'),
        live: root.querySelector('[data-el="live"]'),
        undoBtn: root.querySelector('[data-action="undo"]'),
        resetBtn: root.querySelector('[data-action="reset"]'),
        nextBtn: root.querySelector('[data-action="next-shift"]'),
        stoveBtns: STOVES.map((_, i) => root.querySelector(`[data-stove="${i}"]`)),
        stoveArts: STOVES.map((_, i) => root.querySelector(`[data-art="${i}"]`)),
        heatTexts: STOVES.map((_, i) => root.querySelector(`[data-heat-text="${i}"]`)),
        specTags: STOVES.map((_, i) => root.querySelector(`[data-spec="${i}"]`)),
        segWraps: STOVES.map((_, i) => root.querySelector(`[data-segs="${i}"]`)),
        previews: STOVES.map((_, i) => root.querySelector(`[data-preview="${i}"]`)),
        previewMaths: STOVES.map((_, i) => root.querySelector(`[data-preview-math="${i}"]`)),
        previewTags: STOVES.map((_, i) => root.querySelector(`[data-preview-tag="${i}"]`)),
      };

      this._els.stoveBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => this._pickStove(idx));
        btn.addEventListener('mouseenter', () => {
          this._hoveredStove = idx;
          this._renderFeedbackOnly();
        });
        btn.addEventListener('mouseleave', () => {
          if (this._hoveredStove === idx) {
            this._hoveredStove = null;
            this._renderFeedbackOnly();
          }
        });
        btn.addEventListener('focus', () => {
          this._hoveredStove = idx;
          this._renderFeedbackOnly();
        });
        btn.addEventListener('blur', () => {
          if (this._hoveredStove === idx) {
            this._hoveredStove = null;
            this._renderFeedbackOnly();
          }
        });
      });

      this._els.undoBtn.addEventListener('click', () => {
        if (this._state.history.length === 0) return;
        this._state = undoMove(this._state);
        this._hoveredStove = null;
        const orderName = this._state.currentOrder ? this._state.currentOrder.name : 'next bowl';
        this._render(`Undid last move. Back to order ${this._state.orderIndex + 1}: ${orderName}.`);
      });

      this._els.resetBtn.addEventListener('click', () => {
        this._state = resetGame(this._state);
        this._hoveredStove = null;
        this._render(`Shift ${this._state.shiftIndex + 1} reset. Ready for ${this._state.currentOrder.name}.`);
      });

      this._els.nextBtn.addEventListener('click', () => {
        this._state = nextShift(this._state);
        this._hoveredStove = null;
        this._render(`Loaded Shift ${this._state.shiftIndex + 1}: ${this._state.shiftName}.`);
      });

      root.addEventListener('keydown', this._onKeyDown);
    }

    _handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        const idx = Number(event.key) - 1;
        const btn = this._els.stoveBtns[idx];
        if (btn) {
          event.preventDefault();
          btn.focus();
          if (this._state.status === 'playing') {
            this._pickStove(idx);
          }
        }
      }
    }

    _pickStove(idx) {
      if (this._state.status !== 'playing') return;
      const before = this._state;
      const after = applyMove(before, idx);
      this._state = after;

      const stove = STOVES[idx];
      let announcement = '';
      if (after.status === 'won') {
        announcement = `Shift complete! Served all ${after.orders.length} bowls with zero boil-overs.`;
      } else if (after.status === 'lost' && after.reason === 'boil-over') {
        announcement = `Boiled over! ${stove.name} reached ${after.overflowHeat} over cap ${stove.cap} on ${after.lastMove.order.name}. Press Reset to retry.`;
      } else if (after.status === 'lost' && after.reason === 'jammed') {
        announcement = `Kitchen jammed! Served ${after.lastMove.order.name}, but no safe stove remains for ${after.currentOrder.name}. Press Reset to retry.`;
      } else {
        announcement = `Served ${after.lastMove.order.name} on ${stove.name}. Next order: ${after.currentOrder.name}.`;
      }
      this._render(announcement);
    }

    _buildDefaultFeedback() {
      const s = this._state;
      if (s.status === 'won') {
        return {
          tone: 'win',
          text: `SHIFT COMPLETE — Served all ${s.orders.length} bowls! Try Next Shift or Reset for another route.`,
        };
      }
      if (s.status === 'lost' && s.reason === 'boil-over') {
        const stove = STOVES[s.failedStove];
        return {
          tone: 'fail',
          text: `BOILED OVER — ${stove.name} hit ${s.overflowHeat}/${stove.cap} on ${s.lastMove.order.name}. Hit Reset and watch Up Next!`,
        };
      }
      if (s.status === 'lost' && s.reason === 'jammed') {
        return {
          tone: 'fail',
          text: `KITCHEN JAMMED — No safe stove left for ${s.currentOrder.name}. Tip: lean on Swift Wok (−2 cool) early to keep Heavy Clay cool.`,
        };
      }

      if (this._hoveredStove !== null) {
        const stove = STOVES[this._hoveredStove];
        const prev = previewStove(s, this._hoveredStove);
        const matchNote = prev.matchedSpecialty ? ` (${stove.specialtyLabel} −1)` : '';
        if (!prev.safe) {
          return {
            tone: 'info',
            text: `UNSAFE: ${stove.name} would add +${prev.addHeat}${matchNote} → ${prev.projectedHeat}/${stove.cap} and boil over!`,
          };
        }
        const riskWord = prev.risk === 'edge' ? 'AT CAP' : 'SAFE';
        return {
          tone: 'info',
          text: `Preview ${stove.name}: +${prev.addHeat}${matchNote} → ${prev.projectedHeat}/${stove.cap} (${riskWord}). Other stoves cool automatically.`,
        };
      }

      if (s.lastMove) {
        const used = STOVES[s.lastMove.stoveIndex];
        return {
          tone: 'info',
          text: `Served ${s.lastMove.order.name} on ${used.name}. Pick a stove for ${s.currentOrder.name} (keys 1–3).`,
        };
      }

      return {
        tone: 'info',
        text: 'Pick a stove (keys 1–3). Check UP NEXT before heating Heavy Clay so big bowls still fit.',
      };
    }

    _renderFeedbackOnly() {
      const fb = this._buildDefaultFeedback();
      this._els.feedback.setAttribute('data-tone', fb.tone);
      this._els.feedbackText.textContent = fb.text;
      this._els.feedbackMeta.textContent = `${this._state.served}/${this._state.orders.length} SERVED`;
    }

    _render(announcement) {
      const s = this._state;
      this.setAttribute('data-status', s.status);
      this.setAttribute('data-shift', String(s.shiftIndex + 1));
      this.setAttribute('data-temperature', getTemperature(s));

      // Preserve keyboard focus before disabling Undo when history empties
      const activeBeforeControls = this.shadowRoot.activeElement;
      if (s.history.length === 0 && activeBeforeControls === this._els.undoBtn) {
        this._els.resetBtn.focus();
      }
      this._els.undoBtn.disabled = s.history.length === 0;
      this._els.nextBtn.setAttribute('data-muted', s.served === 0 ? 'true' : 'false');

      this._els.shiftPill.textContent = `Shift ${s.shiftIndex + 1}/${SHIFTS.length} · ${s.shiftName}`;

      // Rebuild tickets only if shift order count changed
      const ticketCount = s.orders.length;
      this._els.tickets.style.setProperty('--ticket-count', String(ticketCount));
      if (this._els.tickets.children.length !== ticketCount) {
        this._els.tickets.innerHTML = s.orders
          .map(
            (_, idx) => `
            <li class="ticket" data-ticket="${idx}">
              <span class="ticket-num">#${idx + 1}</span>
              <span class="ticket-tag"></span>
              <span class="ticket-heat"></span>
            </li>`
          )
          .join('');
      }

      for (let i = 0; i < ticketCount; i++) {
        const li = this._els.tickets.children[i];
        const tag = li.querySelector('.ticket-tag');
        const heatEl = li.querySelector('.ticket-heat');
        const info = getTicketSummary(s, i);

        li.setAttribute('data-state', info.state);
        li.setAttribute('aria-label', info.ariaLabel);
        tag.textContent = info.tag;
        heatEl.textContent = info.heatLabel;
      }

      // Current & next order cards
      if (s.currentOrder) {
        this._els.currentKicker.textContent =
          s.status === 'lost' ? 'Blocked Order' : `Now Serving · #${s.orderIndex + 1}`;
        this._els.currentName.textContent = s.currentOrder.name;
        this._els.currentBadges.innerHTML = `
          <span class="style-badge">${STYLE_META[s.currentOrder.style].label}</span>
          <span class="heat-badge">+${s.currentOrder.heat} HEAT</span>
        `;
      } else {
        this._els.currentKicker.textContent = 'Service Complete';
        this._els.currentName.textContent = 'All Bowls Served';
        this._els.currentBadges.innerHTML = `<span class="style-badge">CLEAR</span>`;
      }

      if (s.nextOrder) {
        this._els.nextName.textContent = s.nextOrder.name;
        this._els.nextBadges.innerHTML = `
          <span class="style-badge">${STYLE_META[s.nextOrder.style].label}</span>
          <span class="heat-badge">+${s.nextOrder.heat} HEAT</span>
        `;
      } else if (s.status === 'playing') {
        this._els.nextName.textContent = 'Final Bowl';
        this._els.nextBadges.innerHTML = `<span class="style-badge">LAST</span>`;
      } else {
        this._els.nextName.textContent = s.status === 'won' ? 'Kitchen Closed' : 'Reset to Retry';
        this._els.nextBadges.innerHTML = '';
      }

      // Preserve keyboard focus if a stove button is about to be disabled on win/loss
      const activeEl = this.shadowRoot.activeElement;
      if (s.status !== 'playing' && activeEl && this._els.stoveBtns.includes(activeEl)) {
        this._els.resetBtn.focus();
      }

      // Update each stove button in-place (preserves keyboard focus!)
      STOVES.forEach((stove, i) => {
        const btn = this._els.stoveBtns[i];
        const prev = previewStove(s, i);
        const heat = s.heats[i];
        const failed = s.status === 'lost' && s.failedStove === i;
        const displayRisk = s.status === 'playing' ? prev.risk : failed ? 'boil' : 'idle';

        btn.disabled = s.status !== 'playing';
        btn.setAttribute('data-risk', displayRisk);
        btn.setAttribute('data-failed', failed ? 'true' : 'false');

        const specTag = this._els.specTags[i];
        specTag.setAttribute('data-match', prev.matchedSpecialty && s.status === 'playing' ? 'true' : 'false');

        this._els.heatTexts[i].textContent = `HEAT ${heat}/${stove.cap}`;

        // Segments
        const segs = this._els.segWraps[i].children;
        for (let k = 0; k < stove.cap; k++) {
          let fill = 'empty';
          if (k < heat) {
            fill = heat >= stove.cap || failed ? 'critical' : 'hot';
          } else if (s.status === 'playing' && k < prev.projectedHeat) {
            fill = prev.safe ? 'preview-safe' : 'preview-boil';
          }
          segs[k].setAttribute('data-fill', fill);
        }

        // Preview pill
        const pill = this._els.previews[i];
        pill.setAttribute('data-risk', displayRisk);
        if (s.status === 'playing') {
          this._els.previewMaths[i].textContent = `+${prev.addHeat} → ${prev.projectedHeat}/${stove.cap}`;
          this._els.previewTags[i].textContent =
            prev.risk === 'boil' ? 'BOIL OVER' : prev.risk === 'edge' ? 'AT CAP' : 'SAFE';
        } else if (failed) {
          this._els.previewMaths[i].textContent = `HIT ${s.overflowHeat}/${stove.cap}`;
          this._els.previewTags[i].textContent = 'BOILED';
        } else {
          this._els.previewMaths[i].textContent = `END ${heat}/${stove.cap}`;
          this._els.previewTags[i].textContent = s.status === 'won' ? 'CLEAN' : 'STOPPED';
        }

        // SVG illustration
        this._els.stoveArts[i].innerHTML = buildPotSvg(stove, heat, displayRisk, failed);

        // Accessible button label
        const statusPhrase =
          s.status !== 'playing'
            ? `Heat ${heat} of ${stove.cap}`
            : prev.safe
              ? `Adds ${prev.addHeat} heat to ${prev.projectedHeat} of ${stove.cap}, ${prev.risk === 'edge' ? 'at cap' : 'safe'}`
              : `Unsafe: adds ${prev.addHeat} heat to ${prev.projectedHeat} of ${stove.cap}, will boil over`;
        btn.setAttribute(
          'aria-label',
          `Stove ${i + 1}: ${stove.name}. ${stove.specialtyLabel} minus 1 heat, cools minus ${stove.cool} when idle. ${statusPhrase}.`
        );
      });

      this._renderFeedbackOnly();

      if (announcement) {
        this._els.live.textContent = announcement;
      }
    }
  }

  if (!customElements.get('ramen-rush')) {
    customElements.define('ramen-rush', RamenRushElement);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

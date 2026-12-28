// Mega 5.1.15 Sim.run and damage model recovered from builder 102110f.
// Restricted benchmark adapter: one plain hit per move, no status effects.
// Reject other fixtures instead of silently changing mechanics.
  function mulberry(seed) {
    return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }


export function legacy({team, stages, K}) {
  const stage = stages[0];
  if (stages.length !== 1 || !stage.rages || stage.slots !== team.length) throw Error('Expected a single boss');
  const boss = stage.foes[0];
  const C = () => ({CRIT_CHANCE:K.CRIT, CRIT_MULT:K.CRIT_MULT,
    LEGEND_ZONE:{RAGE:K.RAGE, RAGE_TEAM:K.RAGE_TEAM, COUNTER:K.COUNTER, BURST:K.BURST},
    STALL_ROUNDS:K.STALL, MAX_ROUNDS:K.ROUNDS, LEVEL_GAP:K.GAP});
  const move = m => ({cat:m.ph?'phys':'spec',type:m.t});
  const statsOf = x => x, typesOf = x => x.t, power = m => m.p, acc = m => m.acc;
  const eff = (type,types) => types.reduce((n,t)=>n*K.CHART[type][t],1);
  const effectOf = () => null, recharges = () => false;
  const unsupported = () => { throw Error('Outside the historical benchmark subset'); };
  const capOf=unsupported, canGet=unsupported, srHit=unsupported, srMul=unsupported, hitsOf=unsupported;
  const hit = (a,d) => {
    const m = a.moves[0];
    if (a.n !== 1 || m.n || m.fs || m.dr || a.ail.length) throw Error('Unsupported move');
    return attack({...a,level:a.lv},{...d,level:d.lv},m,null,false);
  };
  function attack(att, def, k, wx, night = false) {
    const mv = move(k);
    if (k === 'struggle' || !mv) return { k, base: 0, acc: 100, phys: true, type: 'normal', fx: null, recharge: false };
    const A = statsOf(att), D = statsOf(def), phys = mv.cat === 'phys';
    const maxL = C().MAX_LEVEL || 100, lv = Math.min(att.level, maxL);
    const gap = (C().LEVEL_GAP || 1.06) ** (att.level - def.level);
    const stab = typesOf(att).includes(mv.type) ? 1.5 : 1;
    const w = (wx?.[mv.type] ?? 1) * (night ? C().NIGHT_DAMAGE?.[mv.type] ?? 1 : 1);
    const base = (((2 * lv) / 5 + 2) * power(k) * (phys ? A.atk : A.spa) / Math.max(1, phys ? D.def : D.spd) / 50 + 2) * stab * eff(mv.type, typesOf(def)) * gap * w;
    const e = effectOf(k);
    return { k, base, acc: acc(k), phys, type: mv.type, fx: e ? [e.status, Math.min(e.chance, capOf(k))] : null, recharge: recharges(k), multi: (C().MULTI_HIT || {})[k] != null };
  }


  const allies = team.map(a => {
    const bossHit = hit(boss,a);
    return {hp:a.hp, spe:a.spe, atk:hit(a,boss), bossHit, burst:bossHit, counter:bossHit, fin:[], bossFin:[]};
  });
  const st = {allies, boss:{hp:boss.hp,spe:boss.spe}, power:stage.power, ragePower:stage.back};
  function run(st, rnd, trace) {
    const c = C(), LZ = c.LEGEND_ZONE || {}, BSx = c.BOSS_STATUS || {};
    const P = st.power, PR = st.ragePower, crit = c.CRIT_CHANCE ?? 1 / 24, critM = c.CRIT_MULT ?? 1.5;
    const RAGE = LZ.RAGE ?? 8, CNT = LZ.COUNTER ?? 0.3, BURST = LZ.BURST ?? 1;
    const HURT = st.zone?.hurt ?? BSx.HURT ?? 40, RESIST = st.zone?.resist ?? 1, BURN_ATK = BSx.BURN_ATK ?? 0.75, SLEEP_CD = BSx.SLEEP_CD ?? 2;
    const SMC = c.STATUS_MOVE_CHANCE ?? 0.3, PARA = c.FULL_PARA_CHANCE ?? 0.25, THAW = c.THAW_CHANCE ?? 0.2, CONF = c.CONFUSION_SELF_HIT ?? 0.33;
    const STALL = c.STALL_ROUNDS ?? 8, MAXR = c.MAX_ROUNDS ?? 200;
    // game 0.5.10 status rules (when its config has them): a status lowers one stat (burn Atk, poison Sp. Atk,
    // sleep Def, freeze Sp. Def, x0.75 each), burn / poison wear off after DOT_TURNS ticks (4 on a boss, 5 on yours),
    // paralysis after PARA_TURNS, and a boss stays asleep / frozen up to LOCK_MAX turns, then can't be again for LOCK_CD
    const FX = c.STATUS_FX || null, NEW = !!FX && BSx.LOCK_MAX != null;
    const STAT = FX?.STAT || {}, DOT_B = NEW ? +BSx.DOT_TURNS || 0 : 0, DOT_A = NEW ? +FX.DOT_TURNS || 0 : 0, PARA_T = NEW ? +FX.PARA_TURNS || 0 : 0;
    const LOCK_MAX = +BSx.LOCK_MAX || 0, LOCK_CD = BSx.LOCK_CD ?? SLEEP_CD;
    const sm = (u, stat) => { const e = STAT[u.status]; return e && e[0] === stat ? +e[1] || 1 : 1; };
    // damage multiplier from both sides' status (old rules: burn halves your physical hits, BURN_ATK on the boss's)
    const fxMult = (att, def, atk) => {
      if (!NEW) return att.status === 'burn' && atk.phys ? (att.boss ? BURN_ATK : 0.5) : 1;
      return (atk.phys ? sm(att, 'atk') : sm(att, 'spa')) / (atk.phys ? sm(def, 'def') : sm(def, 'spd'));
    };
    const A = st.allies.map((a, i) => ({ ...a, cur: Math.max(1, Math.min(a.hp, st.startHp?.[i] ?? a.hp)), status: null, sleep: 0, confused: 0, recharge: false }));
    const B = { ...st.boss, cur: st.boss.hp, status: null, sleep: 0, confused: 0, rage: 0, sleepCd: 0, boss: true, recharge: false };
    const alive = () => A.filter((a) => a.cur > 0);
    const rageStep = LZ.RAGE_TEAM && A.length ? (C().TEAM_SIZE || 6) / Math.min(C().TEAM_SIZE || 6, A.length) : 1; // 5.0.7: a smaller team fills the rage faster (game v0.6.31)
    // the game's miss rule: after a Pokémon misses, its next attack can't miss (a WeakSet of attackers who just missed)
    const hitOk = (atk, u) => {
      if (u && u.sure) { u.sure = false; return true; }
      if (rnd() * 100 > atk.acc) { if (u) u.sure = true; return false; }
      return true;
    };
    const roll1 = (atk, burnMult, mult, scale = 1, u = null, first = true) => {
      if (first && !hitOk(atk, u)) return 0; // the game checks accuracy once per move, not per hit
      const cr = rnd() < crit ? critM : 1;
      const d = Math.max(1, Math.floor(atk.base * scale * (burnMult || 1) * cr * (0.85 + rnd() * 0.15)));
      return mult === 1 ? d : Math.max(1, Math.round(d * mult));
    };
    const roll = (atk, burnMult, mult, u = null) => {
      if (!atk.base) return 0;
      if (!atk.multi) return roll1(atk, burnMult, mult, 1, u);
      let sum = 0, n = 0;
      for (const s of hitsOf(atk.k, rnd)) { const d = roll1(atk, burnMult, mult, s, u, n++ === 0); if (!d && sum === 0) return 0; sum += d; }
      return sum;
    };
    const inflict = (u, s) => {
      if (s === 'tri') s = ['burn', 'paralysis', 'freeze'][Math.floor(rnd() * 3)];
      if (!canGet(u, s)) return false;
      if (s === 'confusion') u.confused = 2 + Math.floor(rnd() * 4);
      else { u.status = s; u.bit = 0; u.lost = 0; if (s === 'sleep') u.sleep = 1 + Math.floor(rnd() * 3); srHit(u, s); }
      return true;
    };
    let calm = 0, rounds = 0;
    const blocked = (u) => {
      if (u.recharge) { u.recharge = false; return true; }
      if (NEW && u.boss && (u.status === 'sleep' || u.status === 'freeze')) {
        const lost = u.lost || 0;
        if (lost < LOCK_MAX && (u.status === 'sleep' ? lost < u.sleep : rnd() >= THAW)) { u.lost = lost + 1; return true; }
        u.status = null; u.sleep = 0; u.lost = 0; u.sleepCd = LOCK_CD + 1; // wakes / thaws and acts this turn
      } else if (u.boss && u.status === 'sleep') { u.status = null; u.sleep = 0; u.sleepCd = SLEEP_CD + 1; return true; }
      if (u.status === 'sleep') { if (u.sleep > 0) { u.sleep--; return true; } u.status = null; }
      else if (u.status === 'freeze') { if (rnd() >= THAW) return true; u.status = null; }
      else if (u.status === 'paralysis' && rnd() < PARA) return true;
      if (u.confused) { if (--u.confused <= 0) u.confused = 0; else if (rnd() < CONF) { u.cur -= u.selfHit; calm = 0; return true; } }
      return false;
    };
    const tick = (u) => {
      if ((u.status === 'burn' || u.status === 'poison') && u.cur > 0) {
        u.cur -= Math.max(1, Math.floor(u.hp / (u.boss ? HURT : 8))); calm = 0;
        const lim = u.boss ? DOT_B : DOT_A;
        u.bit = (u.bit || 0) + 1; if (lim && u.bit >= lim && u.cur > 0) { u.status = null; u.bit = 0; }
      } else if (u.status === 'paralysis' && PARA_T) { u.bit = (u.bit || 0) + 1; if (u.bit >= PARA_T) { u.status = null; u.bit = 0; } }
    };
    const thaw = (u, atk, dmg) => { if (dmg && u.status === 'freeze' && atk.type === 'fire' && u.cur > 0) u.status = null; };
    for (;;) {
      if (B.cur <= 0) return { ko: true, dealt: 1, rounds };
      if (!alive().length) return { ko: false, dealt: 1 - B.cur / B.hp, rounds };
      rounds++;
      if (trace) trace.push([Math.max(0, B.cur), A.reduce((t, a) => t + Math.max(0, a.cur), 0), alive().length, B.status, B.rage]);
      if (B.sleepCd > 0) B.sleepCd--;
      if (++calm > STALL || rounds > MAXR) {
        const mine = A.reduce((s, a) => s + Math.max(0, a.cur), 0) / A.reduce((s, a) => s + a.hp, 0);
        const theirs = Math.max(0, B.cur) / B.hp;
        return { ko: mine > theirs, dealt: 1 - theirs, rounds, timeout: true };
      }
      const q = [...alive().map((a) => ({ a, s: a.spe * (a.status === 'paralysis' ? 0.25 : 1), r: rnd() })),
        { a: null, s: B.spe * (B.status === 'paralysis' ? 0.25 : 1), r: rnd() }].sort((x, y) => y.s - x.s || x.r - y.r);
      for (const { a } of q) {
        if (B.cur <= 0 || !alive().length) break;
        if (a) {
          if (a.cur <= 0) continue;
          let dmg = 0;
          if (!blocked(a) && a.cur > 0) {
            const fin = a.fin.find((f) => f.min >= B.cur && f.min > 0);
            if (!fin && a.sm && canGet(B, a.sm.st) && (rnd() < SMC || !a.atk.base)) {
              if (rnd() * 100 < a.sm.chance * RESIST * srMul(B, a.sm.st)) { inflict(B, a.sm.st); calm = 0; }
            } else {
              const atk = fin ? fin.atk : a.atk, drain = fin ? fin.drain : a.atkDrain;
              dmg = roll(atk, fxMult(a, B, atk), 1, a);
              if (atk.recharge) a.recharge = true;
              if (dmg) {
                calm = 0; B.cur -= dmg;
                if (drain && a.cur > 0) a.cur = Math.min(a.hp, a.cur + Math.max(1, Math.ceil(a.hp * drain))); // v0.5.13: share of its own max HP
                thaw(B, atk, dmg);
                if (B.cur > 0 && atk.fx && rnd() * 100 < atk.fx[1] * RESIST * srMul(B, atk.fx[0])) inflict(B, atk.fx[0]);
              }
            }
          }
          tick(a);
          // rage: every landed hit charges it (not while the boss sleeps); below max it counters
          // a random Pokémon, at max it bursts the whole team (measured: ~97% of hits counter)
          if (dmg > 0 && B.cur > 0 && B.status !== 'sleep') {
            B.rage = Math.min(RAGE, B.rage + rageStep);
            const targets = alive();
            if (targets.length) {
              if (B.rage >= RAGE - 1e-9) { B.rage = 0; for (const t of targets) t.cur -= roll(t.burst, fxMult(B, t, t.burst), PR * BURST, B); }
              else { const t = targets[Math.floor(rnd() * targets.length)]; t.cur -= roll(t.counter, fxMult(B, t, t.counter), PR * CNT, B); }
              calm = 0;
            }
          }
        } else {
          if (!blocked(B) && B.cur > 0) {
            const targets = alive();
            if (targets.length) {
              // the game picks the boss's target at random (checked against 362 recorded hits)
              const t = targets[Math.floor(rnd() * targets.length)];
              const fin = t.bossFin.find((f) => f.min >= t.cur && f.min > 0);
              if (!fin && t.bossSm && canGet(t, t.bossSm.st) && (rnd() < SMC || !t.bossHit.base)) {
                if (rnd() * 100 < t.bossSm.chance * srMul(t, t.bossSm.st)) { inflict(t, t.bossSm.st); calm = 0; }
              } else {
                const atk = fin ? fin.atk : t.bossHit, drain = fin ? fin.drain : t.bossDrain;
                const dmg = roll(atk, fxMult(B, t, atk), P, B);
                if (atk.recharge) B.recharge = true;
                if (dmg) {
                  calm = 0; t.cur -= dmg;
                  if (drain) B.cur = Math.min(B.hp, B.cur + Math.max(1, Math.ceil(B.hp * drain))); // v0.5.13: share of its own max HP
                  thaw(t, atk, dmg);
                  if (t.cur > 0 && atk.fx && rnd() * 100 < atk.fx[1] * srMul(t, atk.fx[0])) inflict(t, atk.fx[0]);
                }
              }
            }
          }
          tick(B);
        }
      }
    }
  }


  return (seed) => run(st, mulberry(seed));
}

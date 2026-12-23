// The fight: best of three rounds. In each round two fighters share one word. A right letter's
// Scrabble value picks the attack and its damage, and the letter that completes the word is a special
// move. A wrong letter, or running out of time, gets you punched and passes the turn. Empty a
// health bar to take the round; in the round that decides the match the winner instead gets FINISH
// HIM and one fresh word, with a few tries, for the fatality. The word level (js/hangman.js) sets the
// time for each guess and the tries.

const PUNISH_DAMAGE = 10;
const ROUNDS_TO_WIN = 2;
const TOASTY_SECONDS = 2.5;
const WINDOW = { x: 46, y: 38, w: W - 92, h: 76 }; // the word window
const PRAISE = ['excellent', 'outstanding', 'superb', 'welldone'];

class Fight {
  constructor(opts) {
    this.opts = opts;
    this.arena = new Arena(opts.arena || pickOf(ARENA_NAMES));
    this.fighters = [new Fighter(opts.p1, 0), new Fighter(opts.p2, 1)];
    this.cpu = opts.cpu;
    this.fx = new Effects();
    this.deck = opts.dealt || opts.deck;
    this.link = !!opts.link;                             // the other player is on another tablet (js/link.js)
    this.rand = this.link ? seeded(opts.seed) : Math.random; // for the chances that both tablets must agree on
    this.turnNo = 0;
    this.words = wordLevel(opts.words);
    this.turn = 0;
    this.streak = 0;
    this.round = null;
    this.roundNo = 0;
    this.wins = [0, 0];
    this.state = 'intro';
    this.finishing = false;
    this.missesLeft = 0;
    this.timeLeft = this.words.seconds;
    this.attacker = null;
    this.banners = [];
    this.note = null;
    this.dim = 0;
    this.dimTarget = 0;
    this.shake = 0;
    this.solvedFlash = 0;
    this.revealing = false;
    this.toastyT = 0;
    Keyboard.show(true);
    Keyboard.reset();
  }

  enter() {
    this.run(this.startRound());
  }

  run(promise) {
    promise.catch(err => console.error(err));
  }

  // True once the player has left this fight (Esc), so late async steps stop.
  get gone() {
    return Game.scene !== this;
  }

  // Whether the fighter on side i is played on this device.
  mine(i) {
    return this.link ? i === Link.me : !this.cpu[i];
  }

  player(i) {
    if (this.link) return i === Link.me ? 'YOU' : Link.peer || '';
    return this.cpu[i] ? 'CPU' : this.cpu[1 - i] ? 'YOU' : `PLAYER ${i + 1}`;
  }

  // ROUND N ... FIGHT!, both fighters fresh, and a coin toss for who guesses first.
  async startRound() {
    this.roundNo++;
    this.state = 'intro';
    this.finishing = false;
    this.hideWindow = true;
    this.round = null;
    this.streak = 0;
    this.attacker = null;
    this.banners = [];
    this.fx.clear();
    this.dimTarget = 0;
    for (const f of this.fighters) f.reset();
    this.turn = this.rand() < 0.5 ? 0 : 1;
    await Clock.wait(0.5);
    this.banner({ text: `ROUND ${this.roundNo}`, y: 150, size: 22, font: 'MK2' }, 1.6);
    await Promise.all([Sound.say(['round', `round${this.roundNo}`]), Clock.wait(1.4)]);
    if (this.gone) return;
    this.banner({ prop: '0311' }, 1.3);
    Sound.play('fight');
    await Clock.wait(1.3);
    this.hideWindow = false;
    this.setNote(`COIN TOSS: ${this.fighters[this.turn].def.name} GUESSES FIRST`, 2);
    this.newWord();
    this.awaitTurn();
  }

  newWord() {
    this.round = this.deck.next();
    Keyboard.reset();
  }

  awaitTurn() {
    this.state = 'input';
    this.timeLeft = this.words.seconds;
    this.turnNo++;
    Keyboard.enable(this.mine(this.turn));
    if (this.freeNext) {
      this.freeNext = false;
      if (this.mine(this.turn)) this.freeLetter();
    }
    if (this.cpu[this.turn]) this.run(this.cpuTurn());
  }

  async cpuTurn() {
    const round = this.round;
    await Clock.wait(0.9 + Math.random() * 1.1);
    if (this.state !== 'input' || this.round !== round) return;
    this.guess(cpuGuess(this.round, this.deck.words, this.opts.level));
  }

  onKey(key) {
    if (key === ' ' && this.toastyT > 0) {
      this.catchToasty();
      return;
    }
    if (this.state === 'over' && (key === 'Enter' || key === ' ')) {
      Game.show(new Select(this.opts));
      return;
    }
    if (this.state === 'input' && this.mine(this.turn) && /^[A-Z]$/.test(key)) this.guess(key);
  }

  onClick(x, y) {
    const r = prop('hud', '0816');
    if (this.toastyT > 0 && r && x > W - r[2] - 10 && y > H - r[3] - 16) this.catchToasty();
    else if (this.state === 'over') this.onKey('Enter');
  }

  // The clock ran out: it counts as a wrong guess.
  timeUp() {
    this.tell(null);
    this.state = 'busy';
    Keyboard.enable(false);
    Sound.play('buzz');
    this.run(this.finishing ? this.fatalityGuess(null, 'miss') : this.fightGuess(null, 'miss'));
  }

  guess(letter) {
    const result = this.round.guess(letter);
    if (result === 'repeat') {
      Sound.play('buzz');
      this.setNote(`"${letter}" WAS ALREADY GUESSED`, 1.2);
      return;
    }
    this.tell(letter);
    Keyboard.mark(letter, result === 'hit');
    this.state = 'busy';
    Keyboard.enable(false);
    this.run(this.finishing ? this.fatalityGuess(letter, result) : this.fightGuess(letter, result));
  }

  // Two tablets: send this turn's guess (null when time ran out), and play theirs when it's in. The
  // health bars go along to check that both fights still agree.
  tell(letter) {
    if (this.link && this.mine(this.turn)) Link.send({ t: 'go', n: this.turnNo, c: letter, hp: this.fighters.map(f => f.health) });
  }

  hear() {
    const m = Link.moves.shift();
    if (m.t === 'free') return this.giveLetter(m.c);
    if (m.n !== this.turnNo || this.fighters.some((f, i) => f.health !== m.hp[i])) console.error(`The tablets disagree at turn ${this.turnNo}: ${JSON.stringify(m)}`);
    if (m.c) this.guess(m.c);
    else this.timeUp();
  }

  async fightGuess(letter, result) {
    const me = this.fighters[this.turn];
    const foe = this.fighters[1 - this.turn];
    if (result === 'miss') {
      // A miss costs you: the other fighter comes over and punches, then it is their turn.
      this.streak = 0;
      Sound.play('miss');
      if (Math.random() < 0.3) Sound.play('taunt');
      const what = letter ? `NO "${letter}"` : "TIME'S UP";
      this.setNote(`${what} - ${foe.def.name} ATTACKS!`, 2.2);
      await Clock.wait(0.5);
      await this.strike(foe, me, 'punch', PUNISH_DAMAGE);
      if (me.health <= 0) {
        await this.ko(foe, me);
        return;
      }
      this.turn = 1 - this.turn;
      this.awaitTurn();
      return;
    }
    Sound.play('reveal');
    this.streak++;
    const count = [...this.round.word].filter(c => c === letter).length;
    const hit = attackFor(letter, count);
    const pts = hit.value === 1 ? '1 POINT' : `${hit.value} POINTS`;
    const times = count > 1 ? ` X${count}` : '';
    if (this.round.solved) {
      this.solvedFlash = 1;
      Sound.play(pickOf(PRAISE));
      this.setNote(`${letter} = ${pts}${times} - WORD DONE: SPECIAL MOVE (${hit.finisher})`, 2.6);
      await this.special(me, foe, hit.finisher);
    } else {
      this.setNote(`${letter} = ${pts}${times} - ${ATTACK_NAMES[hit.kind]} (${hit.damage})`, 2.2);
      if (hit.kind === 'special') await this.special(me, foe, hit.damage);
      else if (hit.kind === 'uppercut') await this.uppercutStrike(me, foe, hit.damage);
      else await this.strike(me, foe, hit.kind, hit.damage);
    }
    if (foe.health <= 0) {
      await this.ko(me, foe);
      return;
    }
    if (this.round.solved) {
      await Clock.wait(0.8);
      this.solvedFlash = 0;
      this.newWord();
    }
    this.awaitTurn();
  }

  // A health bar is empty: show the word, then either the next round or FINISH HIM.
  async ko(winner, loser) {
    this.state = 'busy';
    await this.revealWord();
    this.wins[winner.side]++;
    if (this.wins[winner.side] >= ROUNDS_TO_WIN) await this.finishHim(winner, loser);
    else await this.roundOver(winner, loser);
  }

  // The word is being dropped unfinished: every letter shows, the missing ones flashing red.
  async revealWord() {
    if (!this.round || this.round.solved) return;
    this.hideWindow = false;
    this.revealing = true;
    this.setNote(`THE WORD WAS ${this.round.word}`, 1.6);
    await Clock.wait(1.5);
    this.revealing = false;
  }

  async roundOver(winner, loser) {
    await Clock.until(() => loser.anim !== 'hit' && !(loser.anim === 'fall' && !loser.done));
    this.hideWindow = true;
    if (!(loser.anim === 'fall' && loser.stopAt === loser.lyingFrame)) {
      loser.play('fall', { stopAt: loser.lyingFrame, next: null });
      Sound.play('fallThud');
    }
    await winner.walkTo(winner.home);
    winner.play('victory', { next: null });
    this.banner({ wins: winner }, 4);
    const flawless = winner.health >= 100;
    await Promise.all([Sound.say([`name_${winner.slug}`, 'wins']), Clock.wait(1.6)]);
    if (this.gone) return;
    if (flawless) {
      this.banner({ text: 'FLAWLESS VICTORY', y: 104 }, 2.2);
      Sound.play('flawless');
    }
    await Clock.wait(2.4);
    await this.startRound();
  }

  // Walk in, punch or kick, walk back. A punch or kick connects at full stretch and pulls back; a
  // roundhouse connects mid-spin and plays through.
  async strike(att, vic, kind, damage) {
    this.attacker = att;
    const gap = att.reach(kind) + vic.stanceW * 0.62 - 10;
    await att.walkTo(vic.x - att.dir * gap);
    att.play(kind, { next: null });
    if (Math.random() < 0.6) Sound.play(att.female ? 'femaleAttack' : 'maleAttack', 0.8);
    Sound.play('swing', 0.7);
    const contact = att.contactFrame(kind);
    await Clock.until(() => att.index >= contact);
    this.land(vic, damage, att.dir, kind === 'punch' ? 'punchHit' : 'kickHit', 6 + damage / 2);
    this.maybeToasty(vic, damage);
    if (contact >= att.frames.length - 1) {
      await Clock.wait(0.14);
      att.play(kind, { reverse: true, next: null });
    }
    await Clock.until(() => att.done);
    await att.walkTo(att.home);
  }

  // Walk in and uppercut them off their feet.
  async uppercutStrike(att, vic, damage) {
    this.attacker = att;
    const gap = att.reach('uppercut') + vic.stanceW * 0.62 - 12;
    await att.walkTo(vic.x - att.dir * gap);
    await this.uppercut(att, vic, damage);
    this.maybeToasty(vic, damage);
    await Clock.until(() => vic.anim !== 'hit' && !(vic.anim === 'fall' && !vic.done));
    await Promise.all([att.walkTo(att.home), vic.health > 0 ? vic.walkTo(vic.home) : null]);
  }

  // Dan Forden pops up now and then after a hit, more often after a big one.
  maybeToasty(vic, damage) {
    if (vic.health > 0 && (this.link || this.toastyT <= 0) && this.rand() < (damage >= 12 ? 0.3 : 0.08)) this.toasty();
  }

  // One blow lands: damage, blood, the thud and the victim's grunt.
  land(vic, damage, dir, sound, blood) {
    const c = vic.chest();
    vic.hurt(damage, dir * 9);
    vic.play('hit');
    this.fx.blood(c.x, c.y - 4, dir, blood);
    Sound.play(sound);
    Sound.play(vic.female ? 'femaleHurt' : 'maleHurt', 0.9);
    this.shake = Math.max(this.shake, damage >= 15 ? 0.25 : 0.12);
  }

  // The guesser's MK2 special move: for completing the word, or for a 8- or 10-point letter.
  async special(att, vic, damage) {
    this.attacker = att;
    const sp = att.def.special;
    att.play('sp_throw', { next: null });
    Sound.play(`${att.slug}Special`) || Sound.play(att.female ? 'femaleAttack' : 'maleAttack');
    await Clock.until(() => att.done);
    const last = att.frames[att.frames.length - 1];
    const hand = { x: att.x + att.dir * (last[2] - last[4] - 8), y: GROUND - att.height * 0.66 };
    const target = vic.chest();
    Sound.play(sp.spear ? 'spear' : 'projectile');
    const shot = this.fx.shoot(sp.spear ? spearShot(att, hand) : projectile(att, hand));
    await Clock.until(() => att.dir * (shot.tip() - target.x) >= 0);
    this.fx.shots = this.fx.shots.filter(s => s !== shot);
    if (att.def.anims.sp_impact) {
      this.fx.anim(att.image, att.def.anims.sp_impact, target.x, target.y, 16, att.dir < 0);
    }
    if (sp.spear) {
      Sound.play('getOverHere');
      vic.hurt(Math.ceil(damage / 2), 0);
      vic.play('hit', { next: 'dizzy' });
      this.fx.blood(target.x, target.y, att.dir, 10);
      Sound.play('punchHit');
      const pullTo = att.x + att.dir * (att.reach('uppercut') + vic.stanceW * 0.62 - 12);
      await vic.walkTo(pullTo, 260);
      vic.play('dizzy');
      await Clock.wait(0.5);
      await this.uppercut(att, vic, Math.floor(damage / 2));
    } else if (sp.freeze) {
      Sound.play('freeze');
      vic.hurt(Math.ceil(damage / 2), 0);
      vic.play('hit', { next: null });
      vic.freeze(true);
      await Clock.wait(0.5);
      const gap = att.reach('uppercut') + vic.stanceW * 0.62 - 12;
      await att.walkTo(vic.x - att.dir * gap);
      vic.freeze(false);
      await this.uppercut(att, vic, Math.floor(damage / 2));
    } else {
      this.knockdown(vic, damage, att.dir);
      Sound.play('specialHit');
    }
    await Clock.until(() => vic.anim !== 'hit' && !(vic.anim === 'fall' && !vic.done));
    if (att.anim === 'sp_throw') att.play('stance');
    await Promise.all([att.walkTo(att.home), vic.health > 0 ? vic.walkTo(vic.home) : null]);
  }

  async uppercut(att, vic, damage) {
    att.play('uppercut', { next: null });
    Sound.play(att.female ? 'femaleAttack' : 'maleAttack');
    const peak = Math.floor(att.frames.length * 0.6);
    await Clock.until(() => att.index >= peak);
    this.knockdown(vic, damage, att.dir);
    Sound.play('uppercutHit');
    await Clock.until(() => att.done);
    att.play('stance');
  }

  // Knocked off their feet. Knocked out stays down, unless this decides the match: then they get
  // back up dizzy for FINISH HIM.
  knockdown(vic, damage, dir) {
    const c = vic.chest();
    vic.hurt(damage, 0);
    const out = vic.health <= 0;
    const decides = out && this.wins[1 - vic.side] + 1 >= ROUNDS_TO_WIN;
    if (out && !decides) vic.play('fall', { stopAt: vic.lyingFrame, next: null });
    else vic.play('fall', { next: out ? 'dizzy' : 'stance' });
    this.fx.blood(c.x, c.y - 10, dir, 18);
    Sound.play(vic.female ? 'femaleHurt' : 'maleHurt');
    Sound.play('fallThud', 0.8);
    this.shake = 0.35;
  }

  // Dan Forden pops up in the corner. Catch him (Space, or click/tap his head) for a free letter.
  toasty() {
    Sound.play('toasty');
    this.toastyT = TOASTY_SECONDS;
    this.toastyCaught = false;
  }

  // With two tablets he's only for whoever landed the blow, who has the next guess.
  get toastyMine() {
    return !this.link || (!!this.attacker && this.mine(this.attacker.side));
  }

  catchToasty() {
    if (this.toastyCaught || !this.round || this.finishing || !this.toastyMine) return;
    this.toastyCaught = true;
    this.toastyT = Math.min(this.toastyT, 0.4);
    if (this.link && !(this.state === 'input' && this.mine(this.turn))) this.freeNext = true; // on their next turn, so both tablets give it at the same point
    else this.freeLetter();
  }

  freeLetter() {
    const hidden = [...new Set(this.round.word)].filter(c => !this.round.guessed.has(c));
    if (hidden.length < 2) {
      this.setNote('TOASTY! (NO FREE LETTER ON THE LAST ONE)', 1.8);
      return;
    }
    const c = pickOf(hidden);
    if (this.link) Link.send({ t: 'free', c });
    this.giveLetter(c);
  }

  giveLetter(c) {
    this.round.guessed.add(c);
    Keyboard.mark(c, true);
    Sound.play('reveal');
    this.setNote(`TOASTY! FREE LETTER: ${c}`, 2.2);
  }

  async finishHim(winner, loser) {
    this.finishing = true;
    this.winner = winner;
    this.loser = loser;
    this.toastyT = 0;
    await Clock.until(() => loser.anim !== 'fall' && loser.anim !== 'hit');
    await Promise.all([winner.walkTo(winner.home), loser.walkTo(loser.home)]);
    loser.play('dizzy');
    this.hideWindow = true;
    this.banner({ prop: loser.female ? '0313' : '0312' }, 1.8);
    Sound.play(loser.female ? 'finishHer' : 'finishHim');
    Sound.music('finishMusic', 0.5);
    await Clock.wait(1.8);
    this.turn = winner.side;
    this.attacker = winner;
    this.missesLeft = this.words.tries;
    this.solvedFlash = 0;
    this.hideWindow = false;
    this.setNote(`${winner.def.name}: SOLVE IT FOR THE FATALITY`, 2.5);
    this.newWord();
    this.awaitTurn();
  }

  async fatalityGuess(letter, result) {
    if (result === 'hit') {
      Sound.play('reveal');
      if (this.round.solved) {
        this.solvedFlash = 1;
        await this.fatality();
        return;
      }
    } else {
      // Three misses (running out of time counts as one) and the chance is gone.
      this.missesLeft--;
      Sound.play('miss');
      const what = letter ? `NO "${letter}"` : "TIME'S UP";
      const left = this.missesLeft === 1 ? '1 TRY LEFT' : `${this.missesLeft} TRIES LEFT`;
      this.setNote(this.missesLeft ? `${what} - ${left}` : `${what} - NO FATALITY`, 1.6);
      if (!this.missesLeft) {
        await Clock.wait(0.6);
        await this.revealWord();
        await this.plainWin();
        return;
      }
    }
    await Clock.wait(0.3);
    this.awaitTurn();
  }

  async fatality() {
    const { winner, loser } = this;
    await Clock.wait(0.9);
    this.hideWindow = true;
    Sound.stopMusic();
    this.dimTarget = 0.6;
    Sound.music('fatalityMusic', 0.55);
    const gap = loser.stanceW + winner.stanceW - 12;
    await winner.walkTo(loser.x - winner.dir * gap, 90);
    winner.play('fatality', { next: null });
    if (winner.slug === 'raiden') Sound.play('raidenSpecial');
    await Clock.until(() => winner.done);
    const fx = winner.def.anims.fatality_fx;
    if (fx) {
      const c = loser.chest();
      if (winner.def.special.freeze) loser.freeze(true);
      this.fx.anim(winner.image, fx, c.x, c.y, 12, winner.dir < 0);
      Sound.play(winner.def.special.freeze ? 'freeze' : 'projectile');
      await Clock.wait(fx.length / 12 + 0.2);
    }
    loser.visible = false;
    this.fx.explode(loser);
    Sound.play('explode');
    Sound.play(loser.female ? 'femaleScream' : 'maleScream');
    Sound.play('gore');
    this.shake = 0.6;
    await Clock.wait(1.6);
    this.banner({ fatality: true }, 3.2);
    Sound.play('fatality');
    await Clock.wait(2.4);
    winner.play('stance');
    await this.victory(true);
  }

  async plainWin() {
    const { loser } = this;
    loser.play('fall', { stopAt: loser.lyingFrame, next: null });
    Sound.play(loser.female ? 'femaleHurt' : 'maleHurt');
    Sound.play('fallThud');
    this.hideWindow = true;
    await Clock.wait(1.2);
    await this.victory(false);
  }

  async victory(fatal) {
    const { winner } = this;
    Sound.stopMusic();
    this.dimTarget = 0;
    winner.play('victory', { next: null });
    this.banner({ wins: winner }, 999);
    await Sound.say([`name_${winner.slug}`, 'wins']);
    if (this.gone) return;
    if (winner.health >= 100) {
      this.banner({ text: 'FLAWLESS VICTORY', y: 104 }, 999);
      Sound.play('flawless');
    }
    this.result = fatal ? 'FATALITY' : 'NO FATALITY';
    await Clock.wait(1.2);
    this.state = 'over';
    Keyboard.show(false);
  }

  banner(b, seconds) {
    this.banners = this.banners.filter(x => !(b.prop || b.fatality) || !(x.prop || x.fatality));
    this.banners.push({ ...b, t: 0, life: seconds });
  }

  setNote(str, seconds) {
    this.note = { str, life: seconds };
  }

  update(dt) {
    this.arena.update(dt);
    for (const f of this.fighters) f.update(dt);
    this.fx.update(dt);
    for (const b of this.banners) b.t += dt;
    this.banners = this.banners.filter(b => b.t < b.life);
    if (this.note && (this.note.life -= dt) <= 0) this.note = null;
    this.dim += (this.dimTarget - this.dim) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt);
    if (this.toastyT) this.toastyT = Math.max(0, this.toastyT - dt);
    if (this.state === 'input') {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft -= dt;
      const now = Math.ceil(this.timeLeft);
      if (now < before && now <= 5 && now > 0 && this.mine(this.turn)) Sound.play('cursor', 0.7);
      const theirs = this.link && !this.mine(this.turn); // their tablet runs their clock
      if (theirs) this.timeLeft = Math.max(0, this.timeLeft);
      if (theirs && Link.moves.length) this.hear();
      else if (this.timeLeft <= 0 && !theirs) this.timeUp();
    }
  }

  draw(ctx) {
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 4 * this.shake * 4, (Math.random() - 0.5) * 3 * this.shake * 4);
    this.arena.draw(ctx);
    if (this.dim > 0.01) {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.dim})`;
      ctx.fillRect(-10, -10, W + 20, H + 20);
    }
    const top = this.attacker || this.fighters[this.turn];
    for (const f of [this.fighters[1 - top.side], top]) f.draw(ctx);
    this.fx.draw(ctx);
    ctx.restore();
    this.drawHud(ctx);
    this.drawWindow(ctx);
    this.drawBanners(ctx);
    if (this.toastyT > 0) this.drawToasty(ctx);
  }

  drawHud(ctx) {
    const [a, b] = this.fighters;
    healthBar(ctx, a, 12, 9, 162, false);
    healthBar(ctx, b, W - 12 - 162, 9, 162, true);
    this.drawTimer(ctx);
    // A dragon medallion under the bar for each round won, as in MK2.
    const medal = prop('hud', '0002');
    for (const f of this.fighters) {
      for (let i = 0; i < this.wins[f.side]; i++) {
        const mx = f.side === 0 ? 174 - 13 * (i + 1) : W - 174 + 13 * i;
        blit(ctx, Images[ASSETS.props.image], medal, mx, 21, false, 0.5);
      }
    }
    const blink = Math.floor(Clock.now * 3) % 2 === 0;
    for (const f of this.fighters) {
      const active = this.state === 'input' && this.turn === f.side;
      const label = this.player(f.side) + (active && blink ? '  - TURN' : '');
      text(ctx, label, f.side === 0 ? 13 : W - 13, 28, { size: 6, align: f.side === 0 ? 'left' : 'right',
        color: active ? '#ffe36a' : '#aaa' });
    }
  }

  // MK2's round timer between the health bars: seconds left for this guess, flashing at 5 and under.
  drawTimer(ctx) {
    if (this.state === 'over' || this.hideWindow) return;
    const secs = Math.max(0, Math.ceil(this.timeLeft));
    if (secs <= 5 && this.state === 'input' && Math.floor(Clock.now * 4) % 2 === 0) return;
    const digits = String(secs).padStart(2, '0').split('').map(d => prop('timer', d));
    const width = digits.reduce((w, r) => w + r[2] + 1, -1);
    let x = W / 2 - width / 2;
    for (const r of digits) {
      blit(ctx, Images[ASSETS.props.image], r, x, 8, false);
      x += r[2] + 1;
    }
  }

  drawWindow(ctx) {
    if (!this.round || this.hideWindow) return;
    const { x, y, w, h } = WINDOW;
    panel(ctx, x, y, w, h);
    const tries = this.missesLeft === 1 ? '1 TRY LEFT' : `${this.missesLeft} TRIES LEFT`;
    const header = this.finishing ? `FATALITY WORD - ${tries}` : `ROUND ${this.roundNo} - ${this.words.hints ? 'HINT' : 'DEFINITION'}`;
    text(ctx, header, W / 2, y + 8, { size: 6, align: 'center', color: this.finishing ? '#ff5050' : '#d9a640' });
    // Definition, shrinking the type until it fits in three lines.
    let size = 12;
    let lines = wrap(ctx, this.round.definition, w - 12, size);
    while ((lines.length > 3 || (lines.length > 2 && size > 8.5) || (lines.length > 1 && size > 10.5)) && size > 5) lines = wrap(ctx, this.round.definition, w - 12, (size -= 0.5));
    lines.forEach((l, i) => text(ctx, l, W / 2, y + 19 + (lines.length === 1 ? 5 : 0) + i * (size + 1.2), { size, align: 'center', color: '#f2f2f2' }));
    // The word: letters found so far over underscores. When an unfinished word is being dropped,
    // the letters nobody found show too, flashing red.
    const word = this.round.word;
    const slot = Math.min(18, (w - 16) / word.length);
    const startX = W / 2 - (slot * word.length) / 2;
    const base = y + 58;
    const pattern = this.round.pattern();
    const glow = this.solvedFlash && Math.floor(Clock.now * 8) % 2 === 0;
    const flash = Math.floor(Clock.now * 6) % 2 === 0;
    const size2 = Math.min(15, slot * 0.95);
    for (let i = 0; i < word.length; i++) {
      const cx = startX + slot * i + slot / 2;
      ctx.fillStyle = '#d9a640';
      ctx.fillRect(cx - slot * 0.36, base + 1.5, slot * 0.72, 1);
      if (pattern[i]) text(ctx, pattern[i], cx, base, { size: size2, align: 'center', color: glow ? '#ffffff' : 'gold' });
      else if (this.revealing) text(ctx, word[i], cx, base, { size: size2, align: 'center', color: flash ? '#ff2a2a' : '#ffffff' });
    }
    // Whose turn it is, or what just happened.
    const msg = this.note ? this.note.str : this.prompt();
    if (msg) text(ctx, msg, W / 2, y + 71.5, { size: 7.5, align: 'center', color: this.note ? '#ffe36a' : '#fff' });
  }

  prompt() {
    if (this.state !== 'input') return '';
    const f = this.fighters[this.turn];
    if (this.cpu[this.turn]) return `${f.def.name} (CPU) IS THINKING...`;
    if (this.link) return this.mine(this.turn) ? 'YOUR TURN: PICK A LETTER' : this.timeLeft > 0 ? `${Link.peer} IS PICKING A LETTER...` : `WAITING FOR ${Link.peer}...`;
    const who = this.cpu[1 - this.turn] ? '' : `${this.player(this.turn)}: `;
    return `${who}${f.def.name}, PICK A LETTER`;
  }

  drawBanners(ctx) {
    const sheet = Images[ASSETS.props.image];
    for (const b of this.banners) {
      if (b.prop) {
        const pop = Math.min(1, b.t * 6);
        drawProp(ctx, 'text', b.prop, W / 2, 150, 0.6 + 0.4 * pop);
      } else if (b.fatality) {
        const ids = Object.keys(ASSETS.props.items.text).filter(id => id >= '0108' && id <= '0120');
        const id = ids[Math.min(ids.length - 1, Math.floor(b.t * 10))];
        drawProp(ctx, 'text', id, W / 2, 140);
      } else if (b.wins) {
        const label = prop('text', b.wins.def.label);
        const wins = prop('text', '0055');
        const s = 2;
        const total = (label[2] + 6 + wins[2]) * s;
        const left = W / 2 - total / 2;
        blit(ctx, sheet, label, left, 46, false, s);
        blit(ctx, sheet, wins, left + (label[2] + 6) * s, 46 + (label[3] - wins[3]) * s, false, s);
        if (this.state === 'over') {
          text(ctx, this.result, W / 2, 84, { size: 9, align: 'center', color: this.result === 'FATALITY' ? '#ff3030' : '#bbb' });
          if (Math.floor(Clock.now * 2) % 2 === 0) text(ctx, TOUCH ? 'TAP TO FIGHT AGAIN' : 'PRESS ENTER TO FIGHT AGAIN', W / 2, 250, { size: 8, align: 'center', color: 'gold' });
        }
      } else if (b.text) {
        text(ctx, b.text, W / 2, b.y || 130, { size: b.size || 14, align: 'center', color: 'gold', font: b.font || 'MKTitle' });
      }
    }
  }

  drawToasty(ctx) {
    const r = prop('hud', '0816');
    if (!r) return;
    const slide = Math.min(1, (TOASTY_SECONDS - this.toastyT) * 8, this.toastyT * 8);
    const left = W - r[2] * slide;
    blit(ctx, Images[ASSETS.props.image], r, left, H - r[3], false);
    text(ctx, 'TOASTY!', left + r[2] / 2, H - r[3] - 10, { size: 8, align: 'center', color: '#ff9030' });
    if (!this.toastyCaught && this.toastyMine && Math.floor(Clock.now * 5) % 2 === 0) {
      text(ctx, TOUCH ? 'TAP HIM: FREE LETTER' : 'SPACE OR CLICK: FREE LETTER', left + r[2] / 2 - 22, H - r[3] - 2, { size: 6.5, align: 'center', color: '#fff' });
    }
  }
}

// A projectile special: the fighter's own MK2 projectile frames, flying straight at the opponent.
function projectile(att, hand) {
  const frames = att.def.anims.sp_proj;
  return {
    x: hand.x, y: hand.y, vx: att.dir * 300, t: 0,
    tip() {
      return this.x + att.dir * frames[0][2] * 0.4;
    },
    draw(ctx) {
      const r = frames[Math.floor(this.t * 14) % frames.length];
      blit(ctx, att.image, r, this.x - r[2] / 2, this.y - r[3] / 2, att.dir < 0);
    },
  };
}

// Scorpion's spear: the rope pays out from his hand, drawn from the spear tip backwards.
function spearShot(att, hand) {
  const r = att.def.anims.sp_proj[0];
  return {
    x: hand.x, y: hand.y, len: 10, vx: 0, t: 0,
    tip() {
      return hand.x + att.dir * (20 + this.t * 520);
    },
    draw(ctx) {
      this.len = Math.min(r[2], 20 + this.t * 520);
      const L = Math.round(this.len);
      const src = [r[0] + r[2] - L, r[1], L, r[3]];
      const left = att.dir > 0 ? hand.x : hand.x - L;
      blit(ctx, att.image, src, left, hand.y - r[3] / 2, att.dir < 0);
    },
  };
}

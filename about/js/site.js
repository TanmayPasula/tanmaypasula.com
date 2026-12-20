(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── The contrail ──────────────────────────────────
     One continuous line on the home page. It crosses the whole screen under the
     name, flying one loop beside it, then swings back and forth down the page,
     arriving above each stop in turn and ending in a dot at the email address.
     Only as much of it is drawn as you have scrolled to, so its tip travels
     down the page just ahead of you. */

  var sky = $('#contrail');
  if (sky) {
    var line = $('path', sky), dot = $('circle', sky), nameEl = $('#homeName'), home = sky.parentNode;
    var stops = [].slice.call(document.querySelectorAll('.stop')), endMark = $('#endMark');
    var total = 0, first = 0, shown = 0, goal = 0, lows = [], STEP = 8, drawing = 0, opening = true;
    var f = function (v) { return v.toFixed(1); };

    var paint = function () {
      line.style.strokeDashoffset = f(total - shown);
      var p = line.getPointAtLength(shown);
      dot.setAttribute('cx', f(p.x));
      dot.setAttribute('cy', f(p.y));
    };

    var build = function () {
      var box = home.getBoundingClientRect(), W = box.width, vh = window.innerHeight;
      var L = -30, R = W + 30, len = R - L;                   // the line runs past both edges
      sky.setAttribute('viewBox', '0 0 ' + f(W) + ' ' + f(box.height));

      // Under the name, with the loop in the open space to its right
      var n = nameEl.getBoundingClientRect(), words = document.createRange();
      words.selectNodeContents(nameEl);
      var nameRight = words.getBoundingClientRect().right - box.left;
      var y = n.bottom - box.top - parseFloat(getComputedStyle(nameEl).paddingBottom) + Math.max(14, vh * 0.025);
      var w = Math.max(12, Math.min(46, len * 0.04)), h = w * 3.5;
      var a = Math.max(L + len * 0.78, nameRight + 28 + w * 0.3);
      if (a > W - w * 2.4) { a = L + len * 0.78; y += w * 2.8; }   // no room beside the name: loop under it
      var b = a + w * 0.7, k = Math.sqrt(9 * w * w + h * h), sx = 3 * w / k, sy = h / k;
      var lead = Math.min(len * 0.1, 90), tail = (R - b) * 0.4, edgeY = y - 8;
      var d = 'M' + f(L) + ' ' + f(y) +
        ' C' + f(L + len * 0.3) + ' ' + f(y) + ' ' + f(a - sx * lead) + ' ' + f(y + sy * lead) + ' ' + f(a) + ' ' + f(y) +
        ' C' + f(a + 3 * w) + ' ' + f(y - h) + ' ' + f(b - 3 * w) + ' ' + f(y - h) + ' ' + f(b) + ' ' + f(y) +
        ' C' + f(b + sx * tail) + ' ' + f(y + sy * tail) + ' ' + f(R - tail) + ' ' + f(edgeY) + ' ' + f(R) + ' ' + f(edgeY);
      line.setAttribute('d', d);
      first = line.getTotalLength();                          // this much is always drawn

      // Then one sweep per stop: turn around off-screen, cross the page, arrive above the stop
      var side = 1, lastY = edgeY, clear = edgeY + 50;        // side: 1 at the right edge, -1 at the left
      stops.forEach(function (s, i) {
        var r = s.getBoundingClientRect(), fromX = side > 0 ? R : L, toX = side > 0 ? L : R;
        var toY = r.top - box.top - 26;
        if (i === stops.length - 1 && endMark) {              // the last sweep lands beside the email address
          var m = endMark.getBoundingClientRect();
          toX = side > 0 ? m.right - box.left + 22 : m.left - box.left - 22;   // stop short of the text, on the side it comes from
          toY = m.top - box.top + m.height * 0.55;
        }
        var fromY = Math.max(clear, toY - vh * 0.3);
        if (i === 0) fromY = Math.max(clear, Math.min(fromY, vh * 0.74));   // peeks into the first screen
        fromY = Math.min(fromY, toY - 10);
        var turn = fromX + side * (fromY - lastY) * 0.5, span = toX - fromX;
        d += ' C' + f(turn) + ' ' + f(lastY) + ' ' + f(turn) + ' ' + f(fromY) + ' ' + f(fromX) + ' ' + f(fromY) +
             ' C' + f(fromX + span * 0.4) + ' ' + f(fromY) + ' ' + f(fromX + span * 0.6) + ' ' + f(toY) + ' ' + f(toX) + ' ' + f(toY);
        lastY = toY;
        clear = r.bottom - box.top + 24;                      // the next sweep starts below this stop
        side = -side;
      });
      line.setAttribute('d', d);
      total = line.getTotalLength();
      line.style.strokeDasharray = f(total) + ' ' + f(total);

      // How far down the page the line has reached at each point along it
      lows = [];
      for (var at = 0, low = -1e9; at <= total; at += STEP) {
        low = Math.max(low, line.getPointAtLength(at).y);
        lows.push(low);
      }
      sky.classList.add('on');
    };

    var aim = function () {
      var reach = window.innerHeight * 0.82 - home.getBoundingClientRect().top;   // page depth to draw down to
      var lo = 0, hi = lows.length - 1;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (lows[mid] < reach) lo = mid + 1; else hi = mid; }
      var atEnd = window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 4;
      goal = (atEnd || lows[lo] < reach) ? total : Math.max(first, Math.min(total, lo * STEP));
    };

    var glide = function () {
      var gap = goal - shown, most = opening ? 38 : 70;       // the first draw, on arriving, is unhurried
      var move = Math.max(-most, Math.min(most, gap * (opening ? 0.08 : 0.12)));   // long stretches unroll, they do not jump
      shown = Math.abs(gap) < 0.5 ? goal : shown + move;
      if (shown === goal) opening = false;
      paint();
      drawing = shown === goal ? 0 : requestAnimationFrame(glide);
    };
    var follow = function () { aim(); if (!drawing) drawing = requestAnimationFrame(glide); };
    var rebuild = function () {
      build();
      if (still) { shown = total; paint(); return; }          // reduced motion: the whole line, standing still
      shown = Math.min(shown, total);
      follow();
    };

    rebuild();
    window.addEventListener('resize', rebuild);
    window.addEventListener('load', rebuild);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
    if (!still) window.addEventListener('scroll', follow, { passive: true });
  }

  /* ── Work panels ───────────────────────────────────
     The chosen project's diagram and story sit to the left of the Work list.
     Until a name is chosen they take turns; choosing one keeps it there. */

  var panels = $('#panels');
  if (panels) {
    var cards = [].slice.call(panels.querySelectorAll('.panel'));
    var picks = [].slice.call(document.querySelectorAll('.names [data-show]'));
    var current = 0, chosen = false, reading = false;
    var turnTo = function (id) {
      cards.forEach(function (card, i) {
        var on = card.id === id;
        card.classList.toggle('on', on);
        card.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (on) current = i;
      });
      picks.forEach(function (btn) {
        var on = btn.getAttribute('data-show') === id;
        btn.classList.toggle('now', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    picks.forEach(function (btn) {
      btn.addEventListener('click', function () {
        chosen = true;
        turnTo(btn.getAttribute('data-show'));
        if (panels.getBoundingClientRect().top < 0) panels.scrollIntoView({ block: 'start' });   // on a phone the panel is above the list
      });
    });
    panels.addEventListener('pointerenter', function () { reading = true; });
    panels.addEventListener('pointerleave', function () { reading = false; });
    cards.forEach(function (card, i) { if (card.classList.contains('on')) current = i; });
    turnTo(cards[current].id);
    if (!still) {
      setInterval(function () {
        if (!chosen && !reading && !document.hidden) turnTo(cards[(current + 1) % cards.length].id);
      }, 7000);
    }
  }

  /* ── Diagrams ──────────────────────────────────────
     Each <svg data-diagram="name"> is built once, then redrawn every frame
     while its panel is showing. They share one drawing vocabulary (see .dgm
     in the stylesheet) and a 600 by 250 canvas. */

  (function () {
    var NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2, RAD = Math.PI / 180;
    var n1 = function (v) { return v.toFixed(1); };
    var put = function (parent, tag, cls, attrs) {
      var n = document.createElementNS(NS, tag), k;
      if (cls) n.setAttribute('class', cls);
      for (k in attrs || {}) n.setAttribute(k, attrs[k]);
      parent.appendChild(n);
      return n;
    };
    var trace = function (pts, close) {                       // a path through a list of [x, y] points
      return 'M' + pts.map(function (p) { return n1(p[0]) + ' ' + n1(p[1]); }).join(' L') + (close ? 'Z' : '');
    };
    var ease = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    var clock = function (cx, cy, r, deg) {                   // a point on a dial: 0 degrees is straight up, clockwise
      var a = (deg - 90) * RAD;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    var spoke = function (cx, cy, r0, r1, deg) { return trace([clock(cx, cy, r0, deg), clock(cx, cy, r1, deg)]); };
    var naca = function (u) {                                 // half-thickness of a NACA 4-digit section, for thickness 1
      return 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u);
    };

    var build = {};

    /* FishBAC: a Fish Bone Active Camber wing in cross-section. The front third
       and the trailing-edge strip are rigid. Between them a spine bends at a
       constant curvature, carrying ribs that hold the skin, pulled by two
       tendons from a pulley in the rigid front. */
    build.fishbac = function (svg) {
      var nose = put(svg, 'path', 'd-solid'), strip = put(svg, 'path', 'd-solid'), tendons = put(svg, 'path', 'd-dash');
      var ribs = put(svg, 'path'), skin = put(svg, 'path', 'd-bold'), spine = put(svg, 'path', 'd-hot');
      var X = 30, Y = 125, CHORD = 540, THICK = 0.15, A = 0.35, B = 0.85, PX = X + 0.27 * CHORD, PR = 11;
      put(svg, 'circle', 'd-white', { cx: n1(PX), cy: Y, r: PR });
      var pin = put(svg, 'path');
      var half = function (u) { return THICK * CHORD * naca(u); };

      var pose = function (bend) {                            // bend: trailing-edge angle in radians, + is down
        var k = bend / ((B - A) * CHORD);
        var mid = function (u) {                              // centre line: point and slope at chord fraction u
          if (u <= A) return { x: X + u * CHORD, y: Y, a: 0 };
          var s = (Math.min(u, B) - A) * CHORD, a = k * s, x = X + A * CHORD, y = Y;
          if (Math.abs(k) < 1e-7) x += s; else { x += Math.sin(a) / k; y += (1 - Math.cos(a)) / k; }
          if (u > B) { var e = (u - B) * CHORD; x += Math.cos(a) * e; y += Math.sin(a) * e; }
          return { x: x, y: y, a: a };
        };
        var at = function (u, side, share) {                  // a point off the centre line: side 1 is the top
          var m = mid(u), t = half(u) * side * (share == null ? 1 : share);
          return [m.x + Math.sin(m.a) * t, m.y - Math.cos(m.a) * t];
        };
        var run = function (u0, u1, side, share) {            // points along one surface
          var pts = [], steps = Math.max(2, Math.round(Math.abs(u1 - u0) * 70));
          for (var i = 0; i <= steps; i++) {
            var p = i / steps;                                // bunch the points at the rounded nose
            if (u0 === 0) p = p * p; else if (u1 === 0) p = 1 - (1 - p) * (1 - p);
            pts.push(at(u0 + (u1 - u0) * p, side, share));
          }
          return pts;
        };
        skin.setAttribute('d', trace(run(0, 1, 1).concat(run(1, 0, -1)), true));
        nose.setAttribute('d', trace(run(0, A, 1).concat(run(A, 0, -1)), true));
        strip.setAttribute('d', trace(run(B, 1, 1).concat(run(1, B, -1)), true));
        spine.setAttribute('d', trace(run(A, B, 0)));
        var r = '';
        for (var i = 0; i <= 10; i++) { var u = A + (B - A) * i / 10; r += trace([at(u, 1), at(u, -1)]); }
        ribs.setAttribute('d', r);
        tendons.setAttribute('d', trace([[PX, Y - PR]].concat(run(A, B, 1, 0.5))) + trace([[PX, Y + PR]].concat(run(A, B, -1, 0.5))));
        pin.setAttribute('d', spoke(PX, Y, -PR, PR, bend * 5 / RAD));   // the pulley winds as the tendons pull
      };
      return function (t) { pose(0.32 * Math.sin(t / 5200 * TAU + 0.7)); };
    };

    /* Interpolation: two real airfoil sections (a thin symmetric one and a
       thick cambered one, both NACA 4-digit shapes) and the blend between
       them, set by the slider underneath. */
    build.interp = function (svg) {
      var X = 80, Y = 128, CHORD = 440, PEAK = 0.4;           // PEAK: where along the chord the camber is greatest
      var section = function (camber, thick) {
        var top = [], bottom = [], N = 48;
        for (var i = 0; i <= N; i++) {
          var u = 0.5 - 0.5 * Math.cos(Math.PI * i / N);      // points bunched at both ends
          var t = thick * naca(u), fore = u < PEAK, span = fore ? PEAK * PEAK : (1 - PEAK) * (1 - PEAK);
          var c = camber / span * (fore ? 2 * PEAK * u - u * u : 1 - 2 * PEAK + 2 * PEAK * u - u * u);
          var a = Math.atan(2 * camber / span * (PEAK - u));
          top.push([X + (u - t * Math.sin(a)) * CHORD, Y - (c + t * Math.cos(a)) * CHORD]);
          bottom.push([X + (u + t * Math.sin(a)) * CHORD, Y - (c - t * Math.cos(a)) * CHORD]);
        }
        return trace(top.concat(bottom.reverse()), true);
      };
      var THIN = { camber: 0, thick: 0.08 }, FULL = { camber: 0.075, thick: 0.17 };
      put(svg, 'path', 'd-ghost', { d: section(THIN.camber, THIN.thick) });
      put(svg, 'path', 'd-ghost', { d: section(FULL.camber, FULL.thick) });
      var blend = put(svg, 'path', 'd-hot d-tint');
      var S0 = 170, S1 = 430, SY = 220;
      put(svg, 'path', '', { d: 'M' + S0 + ' ' + SY + ' H' + S1 + ' M' + S0 + ' ' + (SY - 7) + ' v14 M' + S1 + ' ' + (SY - 7) + ' v14' });
      var knob = put(svg, 'circle', 'd-hotfill', { cy: SY, r: 7 });
      return function (t) {
        var k = 0.5 - 0.5 * Math.cos(t / 7000 * TAU);
        blend.setAttribute('d', section(THIN.camber + (FULL.camber - THIN.camber) * k, THIN.thick + (FULL.thick - THIN.thick) * k));
        knob.setAttribute('cx', n1(S0 + (S1 - S0) * k));
      };
    };

    /* Contrails: a side view that follows one aircraft. The grey patches are
       cold, humid air, the only places a contrail lasts. It flies through the
       first and leaves an orange trail that lingers and spreads; it climbs
       over the second and leaves nothing. The dashed line is its route. */
    build.contrails = function (svg) {
      var LEVEL = 152, PX = 440, LOOP = 1200, SPEED = 0.11;  // PX: where the aircraft sits; SPEED: pixels per millisecond
      var WET = { at: 240, half: 150 }, DODGED = { at: 800, half: 115 }, CLIMB = 62, RAMP = 200, TAIL = 62;
      var blob = function (half, tall, seed) {                // a soft-edged patch of air, centred on 0, 0
        var pts = [];
        for (var i = 0; i < 72; i++) {
          var a = i / 72 * TAU, wob = 1 + 0.06 * Math.sin(3 * a + seed) + 0.04 * Math.sin(5 * a + seed * 2);
          pts.push([Math.cos(a) * half * wob, Math.sin(a) * tall * wob]);
        }
        return trace(pts, true);
      };
      var patches = [[WET, blob(WET.half, 36, 1)], [DODGED, blob(DODGED.half, 33, 2.4)]].map(function (p) {
        var g = put(svg, 'g');
        put(g, 'path', 'd-solid', { d: p[1] });
        put(g, 'path', 'd-dash', { d: p[1] });
        return { air: p[0], g: g };
      });
      var route = put(svg, 'path', 'd-dash'), trail = put(svg, 'path', 'd-hotfill');
      var plane = put(svg, 'g');
      put(plane, 'path', 'd-ink', { d: 'M8 2 L-24 25 L-35 25 L-13 2 Z' });                       // wing
      put(plane, 'path', 'd-ink', { d: 'M-9 10 h15 a3.5 3.5 0 0 1 0 7 h-15 Z' });                // engine
      put(plane, 'path', 'd-ink', { d: 'M-45 -3 L-62 5 L-69 5 L-56 -3 Z' });                     // tailplane
      put(plane, 'path', 'd-ink', { d: 'M58 2 C54 -4 44 -6.5 33 -6.5 L-37 -6.5 L-54 -28 L-63 -28 L-58 -5.5 L-65 -3 L-41 6.5 L33 6.5 C44 6.5 54 5.5 58 2 Z' });   // body and fin

      var height = function (x) {                             // the route: level, except for the climb over the second patch
        var w = ((x % LOOP) + LOOP) % LOOP, edge = DODGED.half + 10;
        return LEVEL - CLIMB * ease(DODGED.at - edge - RAMP, DODGED.at - edge, w) * (1 - ease(DODGED.at + edge, DODGED.at + edge + RAMP, w));
      };
      return function (t) {
        var u = t * SPEED, toScreen = PX - u, pts = [], x;    // u: how far the aircraft has flown
        patches.forEach(function (p) {                        // each patch comes round again every LOOP
          var lap = Math.round((u - 130 - p.air.at) / LOOP);
          p.g.setAttribute('transform', 'translate(' + n1(p.air.at + lap * LOOP + toScreen) + ' ' + LEVEL + ')');
        });
        for (x = 0; x <= 600; x += 8) pts.push([x, height(x - toScreen)]);
        route.setAttribute('d', trace(pts));

        var y = height(u), tilt = 0.6 * Math.atan2(height(u + 3) - height(u - 3), 6) / RAD;   // eased off, so it never looks like a dive
        plane.setAttribute('transform', 'translate(' + PX + ' ' + n1(y) + ') rotate(' + n1(tilt) + ')');

        var lap = Math.round((u - 130 - WET.at) / LOOP) * LOOP;                 // the trail lies inside the first patch
        var from = WET.at - WET.half + 14 + lap, to = Math.min(WET.at + WET.half - 14 + lap, u - TAIL);
        var top = [], bottom = [];
        for (x = from; x <= to; x += 5) {
          var age = u - TAIL - x, grown = 1 - Math.exp(-age / 150), half = (1.5 + 7.5 * grown) * ease(from - 4, from + 34, x);   // it spreads as it ages, and starts to a point
          top.push([x + toScreen, LEVEL - half + 1.8 * grown * Math.sin(x * 0.047)]);
          bottom.push([x + toScreen, LEVEL + half + 1.5 * grown * Math.sin(x * 0.061 + 1)]);
        }
        trail.setAttribute('d', top.length > 1 ? trace(top.concat(bottom.reverse()), true) : '');
      };
    };

    /* Flight simulators: the three instruments a pilot scans most, during a
       gentle climbing and descending turn. Airspeed on the left, attitude in
       the middle, altitude on the right. */
    build.sims = function (svg) {
      var CY = 125, AX = 98, MX = 300, LX = 502, R = 70, RM = 94, i;
      var clip = 'dial-' + Math.random().toString(36).slice(2, 8);

      // attitude: the horizon moves behind a fixed aircraft symbol
      put(put(put(svg, 'defs'), 'clipPath', '', { id: clip }), 'circle', '', { cx: MX, cy: CY, r: RM });
      var world = put(put(svg, 'g', '', { 'clip-path': 'url(#' + clip + ')' }), 'g');
      put(world, 'rect', 'd-sky', { x: MX - 300, y: CY - 400, width: 600, height: 400 });
      put(world, 'rect', 'd-hotfill', { x: MX - 300, y: CY, width: 600, height: 400 });
      put(world, 'path', 'd-bold', { d: 'M' + (MX - 300) + ' ' + CY + ' h600' });
      put(world, 'path', '', { d: [-48, -24, 24, 48].map(function (dy) {
        var w = Math.abs(dy) > 30 ? 30 : 16;
        return 'M' + (MX - w) + ' ' + (CY + dy) + ' h' + (2 * w);
      }).join(' ') });
      put(svg, 'circle', 'd-bold', { cx: MX, cy: CY, r: RM });
      var bank = '';
      [-45, -30, -20, -10, 0, 10, 20, 30, 45].forEach(function (deg) { bank += spoke(MX, CY, RM - (deg % 30 ? 8 : 13), RM - 1, deg); });
      put(svg, 'path', '', { d: bank });
      var pointer = put(svg, 'path', 'd-ink');
      put(svg, 'path', 'd-bold', { d: 'M' + (MX - 52) + ' ' + CY + ' h30 l22 14 l22 -14 h30' });

      // airspeed: one needle over a normal-range band
      put(svg, 'circle', 'd-white d-bold', { cx: AX, cy: CY, r: R });
      put(svg, 'path', 'd-band', { d: 'M' + clock(AX, CY, R - 7, -70).map(n1).join(' ') + ' A' + (R - 7) + ' ' + (R - 7) + ' 0 0 1 ' + clock(AX, CY, R - 7, 80).map(n1).join(' ') });
      var marks = '';
      for (i = -140; i <= 140; i += 20) marks += spoke(AX, CY, R - (i % 40 ? 9 : 14), R - 2, i);
      put(svg, 'path', '', { d: marks });
      var speedHand = put(svg, 'path', 'd-hot');
      put(svg, 'circle', 'd-ink', { cx: AX, cy: CY, r: 4.5 });

      // altitude: a long hand for hundreds of feet, a short one for thousands
      put(svg, 'circle', 'd-white d-bold', { cx: LX, cy: CY, r: R });
      marks = '';
      for (i = 0; i < 360; i += 36) marks += spoke(LX, CY, R - 14, R - 2, i);
      for (i = 18; i < 360; i += 36) marks += spoke(LX, CY, R - 8, R - 2, i);
      put(svg, 'path', '', { d: marks });
      var thousands = put(svg, 'path', 'd-bold'), hundreds = put(svg, 'path', 'd-hot');
      put(svg, 'circle', 'd-ink', { cx: LX, cy: CY, r: 4.5 });

      return function (t) {
        var pitch = 7 * Math.sin(t / 9000 * TAU), roll = 18 * Math.sin(t / 13000 * TAU + 1);   // degrees
        world.setAttribute('transform', 'rotate(' + n1(-roll) + ' ' + MX + ' ' + CY + ') translate(0 ' + n1(pitch * 2.4) + ')');
        pointer.setAttribute('d', trace([clock(MX, CY, RM - 15, -roll), clock(MX, CY, RM - 27, -roll - 5), clock(MX, CY, RM - 27, -roll + 5)], true));
        speedHand.setAttribute('d', spoke(AX, CY, -10, R - 18, -pitch * 7.5));           // slower in the climb
        var feet = 4500 - 300 * Math.cos(t / 9000 * TAU);                                // climbing while the nose is up
        hundreds.setAttribute('d', spoke(LX, CY, -10, R - 16, feet % 1000 * 0.36));
        thousands.setAttribute('d', spoke(LX, CY, 0, R - 36, feet / 10000 * 360));
      };
    };

    /* HOTAS: the throttle and stick on the left, the code that reads them in
       the middle, and an aircraft seen from behind on the right. Leaning the
       stick banks it; the throttle sets how brightly the engines burn. */
    build.hotas = function (svg) {
      var TX = 88, SX = 190, BASE = 204, PX = 486, PY = 122;
      put(svg, 'rect', 'd-solid', { x: 34, y: BASE, width: 216, height: 15, rx: 4 });
      put(svg, 'rect', '', { x: 34, y: BASE, width: 216, height: 15, rx: 4 });
      put(svg, 'path', 'd-dash', { d: 'M' + clock(TX, BASE, 62, -30).map(n1).join(' ') + ' A62 62 0 0 1 ' + clock(TX, BASE, 62, 30).map(n1).join(' ') });
      var lever = put(svg, 'g');
      put(lever, 'path', 'd-bold', { d: 'M' + TX + ' ' + BASE + ' v-66' });
      put(lever, 'rect', 'd-white d-bold', { x: TX - 19, y: BASE - 86, width: 38, height: 21, rx: 7 });
      put(svg, 'path', 'd-solid', { d: 'M' + (SX - 22) + ' ' + BASE + ' l11 -24 h22 l11 24 Z' });
      put(svg, 'path', '', { d: 'M' + (SX - 22) + ' ' + BASE + ' l11 -24 h22 l11 24' });
      var stick = put(svg, 'g');
      put(stick, 'path', 'd-bold', { d: 'M' + SX + ' ' + (BASE - 24) + ' v-58' });
      put(stick, 'rect', 'd-hotfill', { x: SX - 12, y: BASE - 146, width: 24, height: 64, rx: 11 });
      put(stick, 'path', 'd-bold', { d: 'M' + (SX + 12) + ' ' + (BASE - 126) + ' h7 v12' });

      var wire = put(svg, 'path', 'd-dash', { d: 'M250 212 H288 M356 212 C400 212 366 ' + PY + ' 408 ' + PY });
      put(svg, 'rect', 'd-white', { x: 288, y: 184, width: 68, height: 56, rx: 9 });
      put(svg, 'path', '', { d: 'M311 202 l-10 10 10 10 M333 202 l10 10 -10 10 M327 198 l-10 28' });   // the code

      put(svg, 'path', 'd-ghost', { d: 'M416 ' + PY + ' H584' });                                     // level, for reference
      var plane = put(svg, 'g');
      put(plane, 'path', 'd-bold', { d: 'M' + (PX - 96) + ' ' + (PY - 8) + ' L' + (PX - 18) + ' ' + (PY + 4) + ' h36 L' + (PX + 96) + ' ' + (PY - 8) });
      put(plane, 'path', 'd-bold', { d: 'M' + PX + ' ' + (PY - 17) + ' v-38 M' + (PX - 36) + ' ' + (PY - 30) + ' h72' });
      put(plane, 'circle', 'd-white d-bold', { cx: PX, cy: PY, r: 18 });
      var glow = [-1, 1].map(function (side) {
        put(plane, 'circle', 'd-white d-bold', { cx: PX + side * 52, cy: PY + 11, r: 10 });
        return put(plane, 'circle', 'd-hotfill', { cx: PX + side * 52, cy: PY + 11 });
      });

      return function (t) {
        var lean = 15 * Math.sin(t / 5200 * TAU), power = 0.5 + 0.5 * Math.sin(t / 8300 * TAU);
        stick.setAttribute('transform', 'rotate(' + n1(lean) + ' ' + SX + ' ' + BASE + ')');
        lever.setAttribute('transform', 'rotate(' + n1(-26 + 52 * power) + ' ' + TX + ' ' + BASE + ')');
        plane.setAttribute('transform', 'rotate(' + n1(lean * 1.5) + ' ' + PX + ' ' + PY + ')');
        glow.forEach(function (g) { g.setAttribute('r', n1(1.5 + 6.5 * power)); });
        wire.setAttribute('stroke-dashoffset', n1(-t * 0.03));                                        // the signal travels right
      };
    };

    /* The Robotics Academy: a first program. "Forward, then turn", repeated
       four times, drives a small robot around a square. The step being run is
       outlined, and a dot fills in for each time around the loop. */
    build.academy = function (svg) {
      put(svg, 'rect', '', { x: 40, y: 34, width: 184, height: 184, rx: 16 });
      var dots = [0, 1, 2, 3].map(function (i) { return put(svg, 'circle', 'd-white', { cx: 68 + i * 24, cy: 62, r: 6.5 }); });
      var forward = put(svg, 'rect', 'd-white', { x: 60, y: 88, width: 144, height: 50, rx: 11 });
      var turn = put(svg, 'rect', 'd-white', { x: 60, y: 150, width: 144, height: 50, rx: 11 });
      put(svg, 'path', 'd-bold', { d: 'M102 113 h58 M149 103 l11 10 -11 10' });
      put(svg, 'path', 'd-bold', { d: 'M108 186 h30 a16 16 0 0 0 16 -16 v-6 M145 173 l9 -10 9 10' });

      var Q = [[366, 190], [496, 190], [496, 60], [366, 60]];
      put(svg, 'path', 'd-dash', { d: trace(Q, true) });
      var trail = put(svg, 'path', 'd-hot');
      var bot = put(svg, 'g');
      put(bot, 'rect', 'd-ink', { x: -12, y: -22, width: 24, height: 8, rx: 3 });
      put(bot, 'rect', 'd-ink', { x: -12, y: 14, width: 24, height: 8, rx: 3 });
      put(bot, 'circle', 'd-white d-bold', { r: 16 });
      put(bot, 'path', 'd-hotfill', { d: 'M5 -7 L15 0 L5 7 Z' });

      var GO = 1300, SPIN = 650, LEG = GO + SPIN, LAP = 4 * LEG, REST = 1100;
      return function (t) {
        var now = t % (LAP + REST), done = now >= LAP;
        var leg = done ? 4 : Math.floor(now / LEG), within = now - leg * LEG, going = !done && within < GO;
        var k = done ? 0 : going ? ease(0, GO, within) : 1, spun = done || going ? 0 : ease(GO, LEG, within);
        var a = Q[leg % 4], b = Q[(leg + 1) % 4], x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
        bot.setAttribute('transform', 'translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + n1(-90 * (leg + spun)) + ')');
        trail.setAttribute('d', done ? trace(Q, true) : trace(Q.slice(0, leg + 1).concat([[x, y]])));
        forward.setAttribute('class', going ? 'd-white d-on' : 'd-white');
        turn.setAttribute('class', !done && !going ? 'd-white d-on' : 'd-white');
        dots.forEach(function (dot, i) { dot.setAttribute('class', i < leg || (i === leg && !done) ? 'd-hotfill' : 'd-white'); });
      };
    };

    /* Smart glasses: sound leaves a speaker, crosses to the glasses, and the
       sensor on the frame responds as each wave arrives. */
    build.glasses = function (svg) {
      var MX = 84, MY = 125, EX = 366, EY = 106, FAR = Math.sqrt((EX - MX) * (EX - MX) + (EY - MY) * (EY - MY));
      put(svg, 'path', 'd-white d-bold', { d: 'M50 113 h14 l18 -15 v54 l-18 -15 h-14 Z' });
      var waves = [0, 1, 2, 3].map(function () { return put(svg, 'path', 'd-bold'); });
      put(svg, 'path', 'd-bold', { d: 'M372 108 l-20 -12 M540 108 l20 -12' });
      put(svg, 'rect', 'd-white d-bold', { x: 372, y: 98, width: 78, height: 58, rx: 18 });
      put(svg, 'rect', 'd-white d-bold', { x: 462, y: 98, width: 78, height: 58, rx: 18 });
      put(svg, 'path', 'd-bold', { d: 'M450 116 q6 -9 12 0' });
      put(svg, 'path', 'd-ghost', { d: 'M390 114 l14 -7 M480 114 l14 -7' });
      put(svg, 'rect', 'd-hotfill', { x: EX - 8, y: EY - 9, width: 16, height: 18, rx: 5 });
      var ring = put(svg, 'circle', 'd-hotring', { cx: EX, cy: EY });
      put(svg, 'rect', 'd-white', { x: 372, y: 176, width: 168, height: 38, rx: 10 });     // the caption the wearer reads
      var caption = put(svg, 'text', 'd-text', { x: 386, y: 201 });
      var WORDS = ['nice', 'to', 'meet', 'you'], SHOWN = [0, 1, 2, 3, 4, 4];               // a word per wave, a pause, then again
      return function (t) {
        var heard = 0, waveNo = Math.floor((t / 3400 - (FAR - 22) / 300) * 4);             // waves that have reached the sensor
        caption.textContent = WORDS.slice(0, SHOWN[((waveNo % 6) + 6) % 6]).join(' ');
        waves.forEach(function (wave, i) {
          var r = 22 + ((t / 3400 + i / 4) % 1) * 300, a = Math.min(34 * RAD, Math.asin(Math.min(1, 84 / r)));   // the arcs stay inside the drawing
          wave.setAttribute('d', 'M' + n1(MX + Math.cos(a) * r) + ' ' + n1(MY - Math.sin(a) * r) + ' A' + n1(r) + ' ' + n1(r) + ' 0 0 1 ' + n1(MX + Math.cos(a) * r) + ' ' + n1(MY + Math.sin(a) * r));
          wave.style.opacity = n1(Math.min(1, (322 - r) / 70));
          heard = Math.max(heard, Math.exp(-Math.pow((r - FAR) / 18, 2)));
        });
        ring.setAttribute('r', n1(10 + 13 * heard));
        ring.style.opacity = heard.toFixed(2);
      };
    };

    var live = [];
    [].slice.call(document.querySelectorAll('[data-diagram]')).forEach(function (svg) {
      var make = build[svg.getAttribute('data-diagram')];
      if (!make) return;
      var draw = make(svg);
      draw(2600);                                             // a settled pose, for reduced motion and before the first frame
      live.push({ draw: draw, panel: svg.closest ? svg.closest('.panel') : null });
    });

    if (live.length && !still && 'IntersectionObserver' in window) {   // redraw only what is showing, only while on screen
      var seen = false, frame = 0;
      var tick = function (t) {
        live.forEach(function (d) { if (!d.panel || d.panel.classList.contains('on')) d.draw(t); });
        frame = seen && !document.hidden ? requestAnimationFrame(tick) : 0;
      };
      var wake = function () { if (seen && !frame && !document.hidden) frame = requestAnimationFrame(tick); };
      new IntersectionObserver(function (entries) { seen = entries[0].isIntersecting; wake(); }).observe($('#panels') || live[0].panel);
      document.addEventListener('visibilitychange', wake);
    }
  })();

  /* ── Photos page ───────────────────────────────────
     Loads photos/portfolio/1.jpg, 2.jpg, 3.jpg … and stops after a short run of
     missing numbers. A small copy in photos/portfolio/thumbs is used in the
     grid when there is one. */

  var grid = $('#photoGrid');
  if (grid) {
    var roll = [], at = 0;
    var status = $('#rollStatus');
    var enl = $('#enlarger'), enlImg = $('#enlImg'), enlCount = $('#enlCount');
    var exts = ['jpg', 'jpeg', 'png', 'webp', 'JPG', 'JPEG', 'PNG', 'WEBP'];
    var STOP = 4, HARD = 400;

    var show = function () {
      enlImg.src = roll[at].src;
      enlImg.alt = 'Photo ' + (at + 1) + ' of ' + roll.length;
      enlCount.textContent = (at + 1) + ' of ' + roll.length;
    };
    var step = function (d) { at = (at + d + roll.length) % roll.length; show(); };

    $('#enlPrev').addEventListener('click', function () { step(-1); });
    $('#enlNext').addEventListener('click', function () { step(1); });
    $('#enlClose').addEventListener('click', function () { enl.close(); });
    enl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    });
    enl.addEventListener('click', function (e) {
      if (e.target === enl || e.target.classList.contains('enl-stage')) enl.close();
    });

    var add = function (src, thumb) {
      var i = roll.length;
      roll.push({ src: src });
      var li = el('li'), btn = el('button'), img = new Image();
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Enlarge photo ' + (i + 1));
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.src = thumb;
      btn.append(img);
      btn.addEventListener('click', function () { at = i; show(); enl.showModal(); });
      li.append(btn);
      grid.append(li);
    };
    var finish = function () {
      status.textContent = roll.length
        ? roll.length + (roll.length === 1 ? ' photo.' : ' photos.') + ' Select one to enlarge it.'
        : 'No photos here yet. Add numbered files (1.jpg, 2.jpg, 3.jpg) to photos/portfolio.';
    };
    var probe = function (n, ei, miss) {
      if (n > HARD) return finish();
      if (ei >= exts.length) {
        if (miss + 1 >= STOP) return finish();
        return probe(n + 1, -1, miss + 1);
      }
      var test = new Image();
      if (ei < 0) {
        var th = 'photos/portfolio/thumbs/' + n + '.jpg';
        test.onload = function () { add('photos/portfolio/' + n + '.jpg', th); probe(n + 1, -1, 0); };
        test.onerror = function () { probe(n, 0, miss); };
        test.src = th;
        return;
      }
      var src = 'photos/portfolio/' + n + '.' + exts[ei];
      test.onload = function () { add(src, src); probe(n + 1, -1, 0); };
      test.onerror = function () { probe(n, ei + 1, miss); };
      test.src = src;
    };
    probe(1, -1, 0);
  }
})();

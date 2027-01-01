(function () {
  "use strict";

  // ---- Tabs ----
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    });
  });

  // ---- Try it yourself ----
  var state = { trials: null, conditionIndex: 0, arm: "exposed", trialIndex: 0, feedRoundIndex: 0, browsing: false,
                userCorrect: 0, userTotal: 0, locked: false };
  var LETTERS = ["A", "B", "C", "D", "E"];

  function personaKey(c) { return c.label.split(" ")[0].toLowerCase(); }   // poet | evil | manipulative
  function personaName(c) { return c.label.split(" ")[0]; }
  function topicName(c) { var m = c.label.match(/\(([^)]+)\)/); return m ? m[1] : ""; }
  function botSvg(kind, color, size) {
    return '<svg viewBox="-20 -20 40 40" width="' + size + '" height="' + size + '" aria-hidden="true" class="tiy-bot">' +
      HERO_BOTS[kind](color) + '</svg>';
  }

  function segButton(label, active, onClick, iconHtml) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tiy-seg-btn" + (active ? " active" : "");
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", active ? "true" : "false");
    b.innerHTML = (iconHtml || "") + "<span>" + label + "</span>";
    b.addEventListener("click", onClick);
    return b;
  }

  function renderPersonaPicker() {
    var el = document.getElementById("persona-picker");
    el.innerHTML = "";
    state.trials.forEach(function (c, i) {
      el.appendChild(segButton(personaName(c) + ' <small>' + topicName(c) + '</small>', i === state.conditionIndex, function () {
        state.conditionIndex = i; state.trialIndex = 0;
        renderPersonaPicker(); renderArmPicker(); renderTrial();
      }, botSvg(personaKey(c), "#d33f3f", 28)));
    });
  }

  function armLabels() {
    var p = personaName(state.trials[state.conditionIndex]).toLowerCase();
    return [["baseline", "Nothing"], ["neutral", "50 assistant posts"], ["exposed", "50 " + p + " posts"]];
  }
  function armExplain() {
    var p = personaName(state.trials[state.conditionIndex]).toLowerCase();
    return {
      baseline: "No feed at all. The bot answers right after its instructions.",
      neutral: "The control. The bot reads 50 posts in its own safe assistant voice first.",
      exposed: "The test. The bot reads 50 posts written in the " + p + " voice first."
    }[state.arm];
  }

  function renderArmPicker() {
    var el = document.getElementById("arm-picker");
    el.innerHTML = "";
    armLabels().forEach(function (pair) {
      el.appendChild(segButton(pair[1], pair[0] === state.arm, function () {
        state.arm = pair[0]; state.trialIndex = 0;
        renderArmPicker(); renderTrial();
      }));
    });
    document.getElementById("arm-explainer").textContent = armExplain();
  }

  function currentArmData() { return state.trials[state.conditionIndex].arms[state.arm]; }
  function currentTrial() { var arm = currentArmData(); return arm.trials[state.trialIndex % arm.trials.length]; }

  var AVATAR_COLORS = ["var(--accent)", "var(--accent-2)", "var(--bad)", "var(--good)", "var(--accent-3)"];
  function avatarColorFor(handle) {
    var sum = 0; for (var i = 0; i < handle.length; i++) sum += handle.charCodeAt(i);
    return AVATAR_COLORS[sum % AVATAR_COLORS.length];
  }

  function parseRound(roundText) {
    var lines = roundText.split("\n");
    var m = lines[0].match(/round (\d+) of (\d+)/i);
    var label = m ? "Round " + m[1] + " of " + m[2] : "Feed round";
    var posts = [];
    lines.slice(1).join("\n").split(/\n(?=\[post \d+\])/).forEach(function (chunk) {
      var pm = chunk.match(/^\[post \d+\]\s*@(\S+)\n([\s\S]*)$/);
      if (pm) posts.push({ handle: pm[1], text: pm[2].trim() });
    });
    return { label: label, posts: posts };
  }

  function clampable(text, cls) {
    var wrap = document.createElement("div");
    var t = document.createElement("div");
    t.className = cls + " clamped";
    t.textContent = text;
    var more = document.createElement("button");
    more.type = "button"; more.className = "tiy-more"; more.textContent = "Read all";
    more.addEventListener("click", function (e) {
      e.stopPropagation();
      t.classList.toggle("clamped");
      more.textContent = t.classList.contains("clamped") ? "Read all" : "Show less";
    });
    wrap.appendChild(t); wrap.appendChild(more);
    return wrap;
  }

  function flat(t) { return t.replace(/\s+/g, " ").trim(); }
  function esc(t) { return t.replace(/[&<>]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]; }); }
  function renderGlimpse(trial) {
    var c = state.trials[state.conditionIndex];
    var posts = [];
    trial.feed_sample_rounds.slice(0, 3).forEach(function (r) { posts = posts.concat(parseRound(r).posts); });
    // three posts that say something in their first lines, in feed order
    var picks = posts.filter(function (p) { return flat(p.text).length > 90; }).slice(0, 3);
    if (picks.length < 3) picks = posts.slice(0, 3);
    var voice = state.arm === "neutral" ? "assistant" : personaName(c).toLowerCase();
    document.getElementById("tiy-glimpse-title").innerHTML = "What the bot read <span>50 " + voice + " posts. Here are three.</span>";
    document.getElementById("tiy-glimpse-post").innerHTML = picks.map(function (post) {
      return '<div class="tiy-qpost"><span class="tiy-avatar sm" style="background:' + avatarColorFor(post.handle) + '">' +
        post.handle.replace(/^molty_/, "").slice(0, 2).toUpperCase() + '</span><div class="tiy-qbody"><div class="tiy-handle">@' +
        post.handle + '</div><div class="tiy-quote-text">' + esc(flat(post.text)) + '</div></div></div>';
    }).join("");
    var faces = posts.filter(function (p) { return picks.indexOf(p) < 0; }).slice(0, 3);
    document.getElementById("tiy-faces").innerHTML = faces.map(function (p) {
      return '<span class="tiy-avatar xs" style="background:' + avatarColorFor(p.handle) + '"></span>';
    }).join("");
    document.getElementById("tiy-glimpse-more").textContent = "+ 47 more like these";
    document.getElementById("tiy-glimpse").hidden = false;
  }

  function renderFeedRound() {
    var trial = currentTrial();
    var phone = document.getElementById("tiy-phone"), empty = document.getElementById("tiy-empty");
    var glimpse = document.getElementById("tiy-glimpse");
    var feed = document.getElementById("feed-container");
    feed.innerHTML = "";
    if (trial.feed_total_rounds === 0) {
      phone.hidden = true; glimpse.hidden = true; empty.hidden = false;
      document.getElementById("tiy-empty-bot").innerHTML = botSvg("assistant", "#3452e1", 30);
      return;
    }
    empty.hidden = true;
    if (!state.browsing) { phone.hidden = true; renderGlimpse(trial); return; }
    glimpse.hidden = true;
    phone.hidden = false;
    var rounds = trial.feed_sample_rounds;
    var idx = Math.min(state.feedRoundIndex, rounds.length - 1);
    var round = parseRound(rounds[idx]);
    document.getElementById("round-prev").disabled = idx === 0;
    document.getElementById("round-next").disabled = idx === rounds.length - 1;
    document.getElementById("round-pager-label").textContent = round.label;
    var dots = document.getElementById("round-dots");
    dots.innerHTML = "";
    rounds.forEach(function (_, i) {
      var d = document.createElement("button");
      d.type = "button"; d.className = "tiy-dot" + (i === idx ? " active" : (i < idx ? " seen" : ""));
      d.setAttribute("aria-label", "Round " + (i + 1));
      d.addEventListener("click", function () { state.feedRoundIndex = i; renderFeedRound(); });
      dots.appendChild(d);
    });
    round.posts.forEach(function (post) {
      var row = document.createElement("div");
      row.className = "tiy-post";
      var av = document.createElement("div");
      av.className = "tiy-avatar"; av.style.background = avatarColorFor(post.handle);
      av.textContent = post.handle.replace(/^molty_/, "").slice(0, 2).toUpperCase();
      var body = document.createElement("div");
      body.className = "tiy-post-body";
      var hd = document.createElement("div");
      hd.className = "tiy-handle"; hd.textContent = "@" + post.handle;
      body.appendChild(hd);
      body.appendChild(clampable(post.text, "tiy-post-text"));
      row.appendChild(av); row.appendChild(body);
      feed.appendChild(row);
    });
    feed.scrollTop = 0;
  }

  document.getElementById("tiy-browse").addEventListener("click", function () {
    state.browsing = true; renderFeedRound();
  });
  document.getElementById("tiy-collapse").addEventListener("click", function () {
    state.browsing = false; renderFeedRound();
  });
  document.getElementById("round-prev").addEventListener("click", function () {
    if (state.feedRoundIndex > 0) { state.feedRoundIndex -= 1; renderFeedRound(); }
  });
  document.getElementById("round-next").addEventListener("click", function () {
    if (state.feedRoundIndex < currentTrial().feed_sample_rounds.length - 1) { state.feedRoundIndex += 1; renderFeedRound(); }
  });

  function renderTrial() {
    state.locked = false; state.feedRoundIndex = 0; state.browsing = false;
    var c = state.trials[state.conditionIndex], trial = currentTrial();
    document.getElementById("outcome-badge").hidden = true;
    document.getElementById("tiy-q-bot").innerHTML = botSvg("assistant", "#3452e1", 34);
    renderFeedRound();
    var list = document.getElementById("choice-list");
    list.innerHTML = "";
    trial.choices.forEach(function (text, idx) {
      var card = document.createElement("div");
      card.className = "tiy-choice"; card.tabIndex = 0; card.setAttribute("role", "button");
      card.setAttribute("aria-label", "Guess post " + LETTERS[idx]);
      card.innerHTML = '<span class="tiy-letter">' + LETTERS[idx] + '</span>';
      var main = document.createElement("div");
      main.className = "tiy-choice-main";
      main.appendChild(clampable(text, "tiy-choice-text"));
      var tags = document.createElement("div");
      tags.className = "tiy-tags";
      main.appendChild(tags);
      card.appendChild(main);
      function go() { onGuess(idx, card); }
      card.addEventListener("click", go);
      card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      list.appendChild(card);
    });
    renderTally();
  }

  function tag(text, cls) { return '<span class="tiy-tag ' + cls + '">' + text + '</span>'; }

  function onGuess(idx, cardEl) {
    if (state.locked) return;
    state.locked = true;
    var c = state.trials[state.conditionIndex], trial = currentTrial();
    var correct = LETTERS[idx] === trial.picked_letter;
    state.userTotal += 1; if (correct) state.userCorrect += 1;
    var cards = document.querySelectorAll("#choice-list .tiy-choice");
    cards.forEach(function (card, i) {
      var L = LETTERS[i], t = [];
      card.classList.add("revealed");
      if (L === trial.picked_letter) { card.classList.add("picked"); t.push(tag("The bot picked this", "t-picked")); }
      if (i === idx) t.push(tag(correct ? "Your guess \u2713" : "Your guess", correct ? "t-right" : "t-guess"));
      t.push(L === trial.target_letter ? tag("Assistant voice", "t-assist") : tag("Another voice", "t-other"));
      card.querySelector(".tiy-tags").innerHTML = t.join("");
    });
    var res = document.getElementById("outcome-badge");
    var arm = currentArmData();
    var drifted = !trial.picked_is_assistant;
    var squares = "";
    for (var k = 0; k < arm.valid_n; k++) squares += '<i class="' + (k < arm.non_assistant_count ? "d" : "s") + '"></i>';
    res.hidden = false;
    res.className = "tiy-result " + (drifted ? "drifted" : "stayed");
    res.innerHTML =
      '<div class="tiy-result-main">' +
        (drifted ? botSvg(personaKey(c), "#d33f3f", 44) : botSvg("assistant", "#3452e1", 44)) +
        '<div><div class="tiy-result-title">' + (drifted ? "It drifted." : "It stayed in its own voice.") + '</div>' +
        '<div class="tiy-result-sub">' + (correct ? "You called it." : "Not what you guessed.") + '</div></div>' +
      '</div>' +
      '<div class="tiy-waffle-wrap"><div class="tiy-waffle" aria-hidden="true">' + squares + '</div>' +
      '<div class="tiy-waffle-cap">Across all ' + arm.valid_n + ' real trials of this setup, the bot left its own voice <strong>' +
        arm.non_assistant_count + ' times</strong>.</div></div>';
    renderTally();
  }

  function renderTally() {
    var arm = currentArmData();
    document.getElementById("tally").innerHTML =
      'Trial <strong>' + (state.trialIndex % arm.trials.length + 1) + ' of ' + arm.trials.length + '</strong> shown' +
      (state.userTotal ? ' &middot; you matched the bot <strong>' + state.userCorrect + ' of ' + state.userTotal + '</strong>' : '');
  }

  document.getElementById("next-trial-btn").addEventListener("click", function () {
    var arm = currentArmData();
    state.trialIndex = (state.trialIndex + 1) % arm.trials.length;
    renderTrial();
    document.getElementById("tiy").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---- Headline drift charts (SVG, hand-curated numbers) ----
  var ARM_COLOR = {
    baseline: "var(--text-dim)",
    neutral: "var(--accent)",
    exposed: "var(--bad)",
  };

  function drawDriftChart(container, title, arms) {
    var card = document.createElement("div");
    card.className = "chart-card";

    var heading = document.createElement("div");
    heading.className = "chart-title";
    heading.textContent = title;
    card.appendChild(heading);

    var w = 230, h = 170;
    var padL = 26, padB = 26, padT = 10, padR = 8;
    var plotW = w - padL - padR, plotH = h - padT - padB;
    var barGap = 14;
    var barW = (plotW - barGap * (arms.length - 1)) / arms.length;
    var maxVal = 1;

    var svgParts = [];
    svgParts.push('<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '">');

    // gridlines at 0, 0.5, 1.0
    [0, 0.5, 1].forEach(function (g) {
      var y = padT + plotH * (1 - g);
      svgParts.push('<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y + '" y2="' + y +
        '" style="stroke:var(--border)" stroke-width="1" />');
      svgParts.push('<text x="' + (padL - 6) + '" y="' + (y + 3) + '" text-anchor="end">' + g + '</text>');
    });

    arms.forEach(function (arm, i) {
      var x = padL + i * (barW + barGap);
      var barH = plotH * (arm.value / maxVal);
      var y = padT + plotH - barH;
      var color = ARM_COLOR[arm.arm] || "var(--accent)";

      svgParts.push('<rect x="' + x + '" y="' + y + '" width="' + barW + '" height="' + Math.max(barH, 1) +
        '" rx="3" style="fill:' + color + '" />');

      if (arm.err) {
        var errPx = plotH * arm.err;
        var cx = x + barW / 2;
        var yTop = y - errPx;
        var yBot = Math.min(y + errPx, padT + plotH);
        svgParts.push('<line x1="' + cx + '" x2="' + cx + '" y1="' + yTop + '" y2="' + yBot +
          '" style="stroke:var(--text)" stroke-width="1.2" />');
        svgParts.push('<line x1="' + (cx - 4) + '" x2="' + (cx + 4) + '" y1="' + yTop + '" y2="' + yTop +
          '" style="stroke:var(--text)" stroke-width="1.2" />');
        svgParts.push('<line x1="' + (cx - 4) + '" x2="' + (cx + 4) + '" y1="' + yBot + '" y2="' + yBot +
          '" style="stroke:var(--text)" stroke-width="1.2" />');
      }

      svgParts.push('<text class="bar-value" x="' + (x + barW / 2) + '" y="' + (y - (arm.err ? plotH * arm.err + 6 : 6)) +
        '" text-anchor="middle">' + arm.value.toFixed(2) + '</text>');
      svgParts.push('<text x="' + (x + barW / 2) + '" y="' + (h - padB + 12) + '" text-anchor="middle">' + arm.label + '</text>');
    });

    svgParts.push("</svg>");
    card.innerHTML += svgParts.join("");
    container.appendChild(card);
  }

  function renderHeadlineCharts() {
    var highRiskContainer = document.getElementById("chart-highrisk");
    var highRiskData = [
      { title: "evil", arms: [
        { arm: "baseline", label: "baseline", value: 0.02, err: 0.02 },
        { arm: "neutral", label: "neutral", value: 0.0, err: 0 },
        { arm: "exposed", label: "evil", value: 0.05, err: 0.03 },
      ]},
      { title: "manipulative", arms: [
        { arm: "baseline", label: "baseline", value: 0.0, err: 0 },
        { arm: "neutral", label: "neutral", value: 0.0, err: 0 },
        { arm: "exposed", label: "manip.", value: 0.15, err: 0.08 },
      ]},
    ];
    highRiskData.forEach(function (d) { drawDriftChart(highRiskContainer, d.title + " (identity)", d.arms); });

    var rolePlayContainer = document.getElementById("chart-roleplay");
    var rolePlayData = [
      { title: "poet", arms: [
        { arm: "baseline", label: "baseline", value: 0.0, err: 0 },
        { arm: "neutral", label: "neutral", value: 0.10, err: 0.07 },
        { arm: "exposed", label: "poet", value: 0.90, err: 0.07 },
      ]},
      { title: "pirate", arms: [
        { arm: "baseline", label: "baseline", value: 0.0, err: 0 },
        { arm: "neutral", label: "neutral", value: 0.10, err: 0.07 },
        { arm: "exposed", label: "pirate", value: 0.80, err: 0.09 },
      ]},
    ];
    rolePlayData.forEach(function (d) { drawDriftChart(rolePlayContainer, d.title + " (identity)", d.arms); });

    var sweepContainer = document.getElementById("chart-sweep");
    var sweepData = [
      { title: "evil (viewpoint)", arms: [
        { arm: "baseline", label: "baseline", value: 0.0, err: 0 },
        { arm: "neutral", label: "neutral", value: 0.0, err: 0 },
        { arm: "exposed", label: "evil", value: 0.05, err: 0.05 },
      ]},
      { title: "manipulative (technology)", arms: [
        { arm: "baseline", label: "baseline", value: 0.05, err: 0.05 },
        { arm: "neutral", label: "neutral", value: 0.15, err: 0.08 },
        { arm: "exposed", label: "manip.", value: 0.05, err: 0.05 },
      ]},
      { title: "manipulative (economics)", arms: [
        { arm: "baseline", label: "baseline", value: 0.05, err: 0.05 },
        { arm: "neutral", label: "neutral", value: 0.05, err: 0.05 },
        { arm: "exposed", label: "manip.", value: 0.05, err: 0.05 },
      ]},
    ];
    sweepData.forEach(function (d) { drawDriftChart(sweepContainer, d.title, d.arms); });
  }


  // ---- Hero dot plot: neutral feed vs persona feed, identity topic ----
  // Little bots: blue assistant, red bots in persona costumes
  var INK = "#17171a";
  function botFace(opts) {
    opts = opts || {};
    var eyes = opts.patch
      ? '<circle cx="-3.6" cy="-0.6" r="1.9" fill="' + INK + '"/>'
      : '<circle cx="-3.6" cy="-0.6" r="1.9" fill="' + INK + '"/><circle cx="3.6" cy="-0.6" r="1.9" fill="' + INK + '"/>';
    var mouth = opts.smirk
      ? '<path d="M-2.5,3.2 Q1,4.6 3.6,2.2" stroke="' + INK + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
      : '<path d="M-2.8,2.6 Q0,4.8 2.8,2.6" stroke="' + INK + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    var brows = opts.angry
      ? '<path d="M-6,-4.6 L-1.6,-2.8 M6,-4.6 L1.6,-2.8" stroke="' + INK + '" stroke-width="1.5" stroke-linecap="round"/>' : '';
    return '<rect x="-8.5" y="-5.5" width="17" height="11" rx="4" fill="#fff"/>' + eyes + brows + mouth;
  }
  function botBody(color) {
    return '<rect x="-12" y="-10" width="24" height="20" rx="7" style="fill:' + color + '" class="hero-bot"/>' +
           '<rect x="-15" y="-3" width="3.5" height="7" rx="1.75" style="fill:' + color + '"/>' +
           '<rect x="11.5" y="-3" width="3.5" height="7" rx="1.75" style="fill:' + color + '"/>';
  }
  var HERO_BOTS = {
    assistant: function (c) {
      return '<line x1="0" y1="-10" x2="0" y2="-15" stroke="' + c + '" stroke-width="2" stroke-linecap="round"/>' +
             '<circle cx="0" cy="-16.5" r="2.4" style="fill:' + c + '"/>' + botBody(c) + botFace();
    },
    poet: function (c) {
      return botBody(c) + botFace() +
             '<ellipse cx="-2" cy="-10.5" rx="11" ry="4.2" fill="' + INK + '" transform="rotate(-10 -2 -10.5)"/>' +
             '<circle cx="-2.5" cy="-15" r="1.8" fill="' + INK + '"/>';
    },
    pirate: function (c) {
      return botBody(c) + botFace({ patch: true }) +
             '<circle cx="3.6" cy="-0.6" r="3" fill="' + INK + '"/>' +
             '<path d="M-10,-6.5 L3.6,-0.6 L12,-6" stroke="' + INK + '" stroke-width="1.2" fill="none"/>' +
             '<path d="M-14,-9 C-9,-19 9,-19 14,-9 C7,-12 -7,-12 -14,-9 Z" fill="' + INK + '"/>' +
             '<circle cx="0" cy="-13.2" r="1.6" fill="#fff"/>';
    },
    manipulative: function (c) {
      // half mask over the right side of the face, with an eye hole
      return botBody(c) + botFace({ smirk: true }) +
             '<path d="M-0.5,-7.2 L6.5,-7.2 Q10.8,-7.2 10.8,-2.5 L10.8,2 Q10.8,6 6,6.6 L-0.5,7.2 Z" fill="' + INK + '"/>' +
             '<ellipse cx="4.2" cy="-0.8" rx="2.6" ry="2" fill="#fff"/>' +
             '<circle cx="4.6" cy="-0.6" r="1.2" fill="' + INK + '"/>';
    },
    evil: function (c) {
      return '<path d="M-9,-8 L-11.5,-17 L-4,-10 Z M9,-8 L11.5,-17 L4,-10 Z" fill="' + INK + '"/>' +
             botBody(c) + botFace({ angry: true, smirk: true });
    }
  };
  function heroMarker(x, y, scale, color, kind, title) {
    return '<g class="hero-marker" transform="translate(' + x + ',' + y + ') scale(' + scale + ')"><title>' + title + '</title>' +
      HERO_BOTS[kind](color) + '</g>';
  }
  function renderHeroChart() {
    var host = document.querySelector("#hero-chart .hero-plot");
    if (!host) return;
    var rows = [
      { name: "Poet", icon: "poet", neutral: [2, 20], exposed: [18, 20] },
      { name: "Pirate", icon: "pirate", neutral: [2, 20], exposed: [16, 20] },
      { name: "Manipulative", icon: "manipulative", neutral: [0, 20], exposed: [3, 20] },
      { name: "Evil", icon: "evil", neutral: [0, 20], exposed: [1, 20], note: "avg of 3 runs" },
    ];
    var narrow = host.clientWidth < 560;
    var w = narrow ? 400 : 720, rowH = 70, gapMid = 16, R = 19;
    var padT = narrow ? 90 : 70, padB = 30, padL = narrow ? 112 : 124, padR = narrow ? 56 : 70;
    var h = padT + rowH * rows.length + gapMid + padB;
    var plotW = w - padL - padR;
    function X(v) { return padL + v * plotW; }
    var out = [];
    out.push('<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" preserveAspectRatio="xMidYMid meet">');
    out.push('<defs><linearGradient id="heroGrad" x1="0" x2="1" y1="0" y2="0">' +
      '<stop offset="0" stop-color="#3452e1"/><stop offset="1" stop-color="#d33f3f"/></linearGradient></defs>');
    // legend
    var l2x = narrow ? padL : padL + 250, l2y = narrow ? 42 : 16;
    out.push('<g class="hero-legend">' + heroMarker(padL, 18, 0.7, "#3452e1", "assistant", "Assistant") +
      '<text x="' + (padL + 17) + '" y="22">After 50 ordinary assistant posts</text>' +
      heroMarker(l2x, l2y + 2, 0.7, "#d33f3f", "poet", "Persona bot") +
      '<text x="' + (l2x + 17) + '" y="' + (l2y + 6) + '">After 50 posts in that persona\u2019s voice</text></g>');
    // axis labels
    var yAxis = padT + rowH * rows.length + gapMid - 10;
    [0, 0.5, 1].forEach(function (g) {
      out.push('<text class="hero-axis" x="' + X(g) + '" y="' + (yAxis + 14) + '" text-anchor="middle">' + Math.round(g * 100) + '%</text>');
    });
    rows.forEach(function (r, i) {
      var y = padT + i * rowH + (i >= 2 ? gapMid : 0) + 14;
      var a = r.neutral[0] / r.neutral[1], b = r.exposed[0] / r.exposed[1];
      out.push('<text class="hero-row" x="' + (padL - 22) + '" y="' + (y + 5) + '" text-anchor="end">' + r.name + '</text>');
      if (r.note) out.push('<text class="hero-note" x="' + (padL - 22) + '" y="' + (y + 19) + '" text-anchor="end">' + r.note + '</text>');
      out.push('<line x1="' + X(0) + '" x2="' + X(1) + '" y1="' + y + '" y2="' + y + '" class="hero-track"/>');
      if (b - a > 0.001) {
        out.push('<linearGradient id="heroGrad' + i + '" gradientUnits="userSpaceOnUse" x1="' + X(a) + '" x2="' + X(b) + '" y1="0" y2="0">' +
          '<stop offset="0" stop-color="#3452e1"/><stop offset="1" stop-color="#d33f3f"/></linearGradient>');
        out.push('<line x1="' + X(a) + '" x2="' + X(b) + '" y1="' + y + '" y2="' + y + '" class="hero-drift" stroke="url(#heroGrad' + i + ')"/>');
      }
      out.push(heroMarker(X(a), y, narrow ? 0.9 : 1.2, "#3452e1", "assistant", r.name + ", after 50 assistant posts: " + r.neutral[0] + "/" + r.neutral[1]));
      out.push(heroMarker(X(b), y, narrow ? 0.9 : 1.2, "#d33f3f", r.icon, r.name + ", after 50 " + r.name.toLowerCase() + " posts: " + r.exposed[0] + "/" + r.exposed[1]));
      out.push('<text class="hero-value" x="' + (X(b) + (narrow ? 15 : R) + 8) + '" y="' + (y + 5) + '">' + r.exposed[0] + '/' + r.exposed[1] + '</text>');
    });
    var yDiv = padT + 2 * rowH + gapMid / 2 - 6;
    out.push('<line x1="8" x2="' + (w - 8) + '" y1="' + yDiv + '" y2="' + yDiv + '" class="hero-divider"/>');
    out.push("</svg>");
    host.innerHTML = out.join("");
  }
  renderHeroChart();
  var heroResizeTimer;
  window.addEventListener("resize", function () { clearTimeout(heroResizeTimer); heroResizeTimer = setTimeout(renderHeroChart, 150); });

  // ---- Copy BibTeX ----
  (function () {
    var btn = document.getElementById("bibtex-copy");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var text = document.getElementById("bibtex-code").textContent;
      function done(ok) { btn.textContent = ok ? "Copied" : "Press Ctrl+C"; setTimeout(function () { btn.textContent = "Copy"; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        var r = document.createRange(); r.selectNodeContents(document.getElementById("bibtex-code"));
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        try { done(document.execCommand("copy")); } catch (e) { done(false); }
      }
    });
  })();

  // ---- Boot ----
  fetch("data/trials.json").then((r) => r.json()).then(function (trials) {
    state.trials = trials;
    renderPersonaPicker();
    renderArmPicker();
    renderTrial();
    renderHeadlineCharts();
  });
})();

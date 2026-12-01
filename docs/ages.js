// EXPERIMENTAL Part 4: how old Olympians are, overall and by sport.
// Self-contained: to drop this part, delete this file, its <script> tag, the #ages section, the
// "4 Ages" links in the two navs, and data/ages.json. guess.js only adds the bonus scorecard row
// when #ages exists. Uses main.js helpers (frame, drawY, annotate, segments, showTip, ...).

const AGE_COLOR = "#7a3fb0";
const AGE_GUESS = { sport: "Gymnastics", sex: "F", year: 1980, shownTo: 1964 };
const SEX_WORD = { F: "women", M: "men" };
const fmtAge = d3.format(".1f");

d3.json("data/ages.json").then(ageSection).catch(err => {
  console.error("ages:", err);
  d3.select("#age-chart").append("p").attr("class", "note").text("The age data failed to load.");
});

function ageSection(data) {
  if (!document.getElementById("ages")) return;
  const lineOf = (sport, sex) => data.sports.find(s => s.sport === sport && s.sex === sex);
  const overall = season => data.all.filter(r => r.Season === season).map(r => ({ Year: r.Year, age: r.age, n: r.n }));
  const gamesYears = season => data.all.filter(r => r.Season === season).map(r => r.Year);

  const f = frame("#age-chart", { h: 360 });
  f.yLabel.text("Average age at the Games (years)");
  const line = d3.line().x(d => f.x(d.Year)).y(d => f.y(d.age));
  const state = { sport: AGE_GUESS.sport, sex: AGE_GUESS.sex, revealed: false, guess: 22 };

  // ---- controls (unlocked after the guess) ----
  const sel = d3.select("#age-sport");
  const markSex = segButtons("#ages [data-asex]", "asex", v => { state.sex = v; fillSports(); pick(state.sport); });
  d3.selectAll("#ages [data-ap]").on("click", function () {
    const [sport, sex] = this.dataset.ap.split("|");
    state.sex = sex; fillSports(); pick(sport);
  });
  sel.on("change", () => pick(sel.property("value")));
  function fillSports() {
    const sports = data.sports.filter(s => s.sex === state.sex).map(s => s.sport);
    sel.selectAll("option").data(sports, d => d).join("option").attr("value", d => d).text(d => d);
  }
  function pick(sport) {
    if (!lineOf(sport, state.sex)) sport = data.sports.find(s => s.sex === state.sex).sport;
    state.sport = sport;
    update(500);
  }

  function update(dur = 0) {
    const cur = lineOf(state.sport, state.sex);
    const season = cur.season, base = overall(season);
    let rows = cur.rows;
    if (!state.revealed) rows = rows.filter(r => r.Year <= AGE_GUESS.shownTo);

    markSex(state.sex);
    sel.property("value", state.sport);
    d3.selectAll("#ages [data-ap]").classed("on", function () { return this.dataset.ap === `${state.sport}|${state.sex}`; });

    // While guessing, keep the axis fixed so it does not hint at the answer.
    if (state.revealed) {
      const ext = d3.extent([...cur.rows, ...base], d => d.age);
      f.y.domain([Math.floor(ext[0] - 2.5), Math.ceil(ext[1] + 1)]);
    } else f.y.domain([12, 32]);
    drawY(f, d => `${d}`, null, dur);

    const series = [
      { key: "base", rows: base, color: "#9a9aa3", label: `All ${season} Olympians` },
      { key: "sport", rows, color: AGE_COLOR, label: `${state.sport}, ${SEX_WORD[state.sex]}` },
    ];
    const segs = series.flatMap(s => segments(s.rows, gamesYears(season)).map((seg, i) => ({ ...s, k: `${s.key}-${i}`, seg })));
    f.plot.selectAll("path.series").data(segs, d => d.k).join("path").attr("class", "series")
      .attr("stroke", d => d.color).attr("stroke-width", d => d.key === "base" ? 2 : 3)
      .transition().duration(dur).attr("d", d => line(d.seg));

    const dots = series.flatMap(s => s.rows.map(r => ({ ...r, s })));
    f.plot.selectAll("circle.dot").data(dots, d => `${d.s.key}${d.Year}`).join("circle").attr("class", "dot")
      .attr("r", d => d.s.key === "base" ? 3 : 4.5).attr("fill", d => d.s.color).attr("cx", d => f.x(d.Year))
      .on("mousemove", (event, d) => showTip(event, `
        <div class="dim">${d.Year} · ${d.s.label}</div>
        <b>${fmtAge(d.age)}</b> years on average
        <div class="dim">${fmtInt(d.n)} athletes with a known age</div>`))
      .on("mouseleave", hideTip)
      .transition().duration(dur).attr("cy", d => f.y(d.age));

    f.plot.selectAll("text.end-label").data(series, d => d.key).join("text").attr("class", "end-label")
      .attr("fill", d => d.color).attr("dy", "0.32em").text(d => d.key === "base" ? `All ${season.toLowerCase()}` : state.revealed ? d.label : "")
      .transition().duration(dur).attr("x", d => f.x(d.rows.at(-1).Year) + 9).attr("y", d => f.y(d.rows.at(-1).age));

    // The reader's guess: a hollow marker at 1980 that the slider moves.
    const g = !state.revealed || state.guessed != null ? [{ Year: AGE_GUESS.year, age: state.guess }] : [];
    f.plot.selectAll("circle.age-guess").data(state.sport === AGE_GUESS.sport && state.sex === AGE_GUESS.sex ? g : [])
      .join("circle").attr("class", "age-guess").attr("r", 7).attr("cx", d => f.x(d.Year))
      .transition().duration(dur).attr("cy", d => f.y(d.age));

    annotate(f, notesFor(cur, base, season), dur ? dur + 100 : 0);
    d3.select("#age-readout").html(readout(cur, base));
  }

  function notesFor(cur, base, season) {
    const at = (rows, y) => rows.find(r => r.Year === y);
    if (!state.revealed) {
      const last = cur.rows.filter(r => r.Year <= AGE_GUESS.shownTo).at(-1);
      return [{ key: "known", X: last.Year, Y: last.age, dx: -10, dy: -40, anchor: "end", lines: [`Tokyo ${last.Year}`, `${fmtAge(last.age)} years`] },
        { key: "you", X: AGE_GUESS.year, Y: state.guess, dx: 14, dy: -30, lines: ["Your guess", `${fmtAge(state.guess)} years`] }];
    }
    const notes = [];
    const low = d3.least(cur.rows, r => r.age);
    notes.push({ key: `low-${state.sport}${state.sex}`, X: low.Year, Y: low.age, dx: 10, dy: 40, lines: [`Youngest: ${low.Year}`, `${fmtAge(low.age)} years`] });
    const bLow = d3.least(base.filter(r => r.Year > 1900), r => r.age);
    if (Math.abs(f.y(bLow.age) - f.y(low.age)) > 30 || Math.abs(bLow.Year - low.Year) > 12)
      notes.push({ key: `blow-${season}`, X: bLow.Year, Y: bLow.age, dx: -12, dy: bLow.age > low.age ? -44 : 44, anchor: "end",
        lines: [`All ${season.toLowerCase()}: ${bLow.Year}`, `${fmtAge(bLow.age)} years`] });
    if (state.sport === "Gymnastics" && state.sex === "F") {
      const r97 = at(cur.rows, 2000);
      if (r97) notes.push({ key: "rule", X: 2000, Y: r97.age, dx: -16, dy: -48, anchor: "end", lines: ["1997: minimum age", "raised to 16"] });
    }
    return notes;
  }

  function readout(cur, base) {
    if (!state.revealed) return "";
    const first = cur.rows[0], last = cur.rows.at(-1), low = d3.least(cur.rows, r => r.age);
    const who = `${cur.sport.toLowerCase()}, ${SEX_WORD[cur.sex]}`;
    const bLast = base.at(-1);
    return `<b>${cur.sport}, ${SEX_WORD[cur.sex]}:</b> ${fmtAge(first.age)} years in ${first.Year}, ` +
      (low.Year !== first.Year && low.Year !== last.Year ? `down to ${fmtAge(low.age)} in ${low.Year}, ` : "") +
      `${fmtAge(last.age)} in ${last.Year}. ` +
      `That is ${fmtAge(Math.abs(last.age - bLast.age))} years ${last.age < bLast.age ? "younger" : "older"} than the average ${cur.season.toLowerCase()} Olympian (${fmtAge(bLast.age)}).`;
  }

  // ---- the bonus guess ----
  const slider = d3.select("#age-slider"), out = d3.select("#age-out");
  slider.on("input", () => {
    if (state.revealed) return;
    state.guess = +slider.property("value");
    out.html(`<b>${fmtAge(state.guess)}</b> years old`);
    update();
  });
  function show(skipped) {
    if (state.revealed) return;
    state.revealed = true;
    state.guessed = skipped ? null : state.guess;
    slider.property("disabled", true);
    d3.selectAll("#age-reveal, #age-skip").property("disabled", true);
    const actual = lineOf(AGE_GUESS.sport, AGE_GUESS.sex).rows.find(r => r.Year === AGE_GUESS.year).age;
    update(900);
    GUESSES.age = { key: "age", guess: state.guessed, actual };
    d3.select("#age-result").attr("hidden", null).html(
      (skipped ? "" : `You guessed <b>${fmtAge(state.guess)}</b>. `) +
      `The average woman gymnast at Moscow 1980 was <b>${fmtAge(actual)}</b>, the youngest of any sport in the data. ` +
      "Smaller, lighter bodies rotate faster, so the sport kept getting younger until gymnastics raised its minimum age " +
      "(to 15 in 1981, then 16 in 1997). In Rio the average was back above 20.");
    d3.select("#age-gate").classed("locked", false);
    d3.select("#age-gate-msg").attr("hidden", true);
    renderScore();
    afterReveal("#ageguess", GUESSES.age);
  }
  d3.select("#age-reveal").on("click", () => show(false));
  d3.select("#age-skip").on("click", () => show(true));

  fillSports();
  slider.property("value", state.guess);
  out.html(`<b>${fmtAge(state.guess)}</b> years old`);
  update();
}

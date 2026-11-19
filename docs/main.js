// Visualizing Historic Olympic Trends: initial prototype (D3 v7)

const SEASON_COLOR = { Summer: "#d9822b", Winter: "#2b7bb9" };
const PALETTE = ["#1f77b4", "#d62728", "#2ca02c", "#9467bd", "#ff7f0e", "#17becf", "#8c564b", "#e377c2"];
// Years with no Games, drawn as shaded bands so lines don't pretend there was data there.
const NO_GAMES = [
  { from: 1914, to: 1918, label: "WWI: no 1916 Games" },
  { from: 1938, to: 1946, label: "WWII: no 1940 or 1944 Games" },
];
const CITY = { Athina: "Athens", Moskva: "Moscow", Roma: "Rome", "Sankt Moritz": "St. Moritz",
  Antwerpen: "Antwerp", "Garmisch-Partenkirchen": "Garmisch-Partenkirchen", Torino: "Turin", "Mexico City": "Mexico City" };
const MEASURES = {
  athletes: { label: "Athletes", axis: "Athletes per Games", fmt: d3.format(",") },
  womenShare: { label: "Women's share", axis: "Share of athletes who are women", fmt: d3.format(".0%") },
  countries: { label: "Countries", axis: "Countries sending athletes", fmt: d3.format(",") },
};

const W = 940, H = 380, M = { t: 24, r: 130, b: 34, l: 56 };
const tooltip = d3.select("#tooltip");

function showTip(event, html) {
  tooltip.attr("hidden", null).html(html);
  const node = tooltip.node(), pad = 14;
  let x = event.clientX + pad, y = event.clientY + pad;
  // Keep the tooltip on screen near the right and bottom edges.
  if (x + node.offsetWidth > window.innerWidth - 8) x = event.clientX - node.offsetWidth - pad;
  if (y + node.offsetHeight > window.innerHeight - 8) y = event.clientY - node.offsetHeight - pad;
  tooltip.style("left", `${x}px`).style("top", `${y}px`);
}
const hideTip = () => tooltip.attr("hidden", true);

// Split a year-sorted series into runs, so a line never bridges a war gap or a skipped Games
// (e.g. a boycott). `allYears` is every Games year for that season.
function segments(rows, allYears) {
  const out = [];
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    const skipped = prev && allYears.some(y => y > prev.Year && y < r.Year);
    const war = prev && NO_GAMES.some(g => g.from > prev.Year && g.to < r.Year);
    if (!prev || skipped || war) out.push([]);
    out.at(-1).push(r);
  });
  return out;
}

function frame(selector) {
  const svg = d3.select(selector).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  const x = d3.scaleLinear().domain([1894, 2018]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().range([H - M.b, M.t]);
  const bands = svg.append("g");
  NO_GAMES.forEach(g => {
    bands.append("rect").attr("class", "gap-band").attr("x", x(g.from)).attr("width", x(g.to) - x(g.from))
      .attr("y", M.t).attr("height", H - M.b - M.t);
    bands.append("text").attr("class", "gap-label").attr("x", (x(g.from) + x(g.to)) / 2).attr("y", M.t + 12)
      .attr("text-anchor", "middle").text(g.label.split(":")[0]);
  });
  const grid = svg.append("g").attr("class", "grid").attr("transform", `translate(${M.l},0)`);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - M.b})`)
    .call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(12));
  const yAxis = svg.append("g").attr("class", "axis").attr("transform", `translate(${M.l},0)`);
  const yLabel = svg.append("text").attr("class", "axis-label").attr("x", M.l).attr("y", M.t - 10);
  const plot = svg.append("g");
  return { svg, x, y, grid, yAxis, yLabel, plot };
}

function drawY(f, fmt) {
  f.yAxis.transition().duration(400).call(d3.axisLeft(f.y).ticks(6).tickFormat(fmt));
  f.grid.transition().duration(400).call(d3.axisLeft(f.y).ticks(6).tickSize(-(W - M.l - M.r)).tickFormat(""));
}

Promise.all([d3.json("data/games.json"), d3.json("data/medals.json")]).then(([games, medals]) => {
  growthChart(games);
  medalChart(medals, games);
}).catch(err => {
  console.error(err);
  d3.selectAll(".chart").append("p").attr("class", "note").text("The data failed to load. Try reloading the page.");
});

// ---------------- 1. Who goes to the Games ----------------
function growthChart(games) {
  const f = frame("#growth-chart");
  const state = { measure: "athletes", seasons: new Set(["Summer", "Winter"]) };
  const line = d3.line().x(d => f.x(d.Year)).y(d => f.y(d[state.measure]));

  d3.selectAll("#growth [data-m]").on("click", function () {
    state.measure = this.dataset.m;
    d3.selectAll("#growth [data-m]").classed("on", false);
    d3.select(this).classed("on", true);
    update();
  });
  d3.selectAll("#growth [data-season]").on("change", function () {
    this.checked ? state.seasons.add(this.dataset.season) : state.seasons.delete(this.dataset.season);
    update();
  });

  function update() {
    const m = MEASURES[state.measure];
    const shown = games.filter(g => state.seasons.has(g.Season));
    f.y.domain([0, d3.max(shown, d => d[state.measure]) || 1]).nice();
    if (state.measure === "womenShare") f.y.domain([0, 0.5]);
    drawY(f, m.fmt);
    f.yLabel.text(m.axis);
    f.plot.selectAll(".empty").remove();
    if (!shown.length) {
      f.plot.append("text").attr("class", "empty").attr("x", (M.l + W - M.r) / 2).attr("y", H / 2)
        .attr("text-anchor", "middle").text("Pick Summer, Winter, or both.");
    }

    const bySeason = d3.groups(shown, d => d.Season);
    const segs = bySeason.flatMap(([s, rows]) => segments(rows, rows.map(r => r.Year)).map((seg, i) => ({ key: `${s}-${i}`, s, seg })));
    f.plot.selectAll("path.series").data(segs, d => d.key).join("path").attr("class", "series")
      .attr("stroke", d => SEASON_COLOR[d.s]).transition().duration(400).attr("d", d => line(d.seg));

    f.plot.selectAll("circle.dot").data(shown, d => `${d.Season}${d.Year}`).join("circle").attr("class", "dot")
      .attr("r", 4.5).attr("fill", d => SEASON_COLOR[d.Season]).attr("cx", d => f.x(d.Year))
      .on("mousemove", (event, d) => showTip(event, `
        <div class="dim">${CITY[d.city] ?? d.city} ${d.Year} · ${d.Season}</div>
        <b>${m.fmt(d[state.measure])}</b> ${state.measure === "womenShare" ? "women" : m.label.toLowerCase()}
        <div class="dim">${[
          state.measure !== "athletes" && `${d3.format(",")(d.athletes)} athletes`,
          state.measure !== "countries" && `${d.countries} countries`,
          state.measure !== "womenShare" && `${d3.format(".0%")(d.womenShare)} women`,
        ].filter(Boolean).join(" · ")}</div>`))
      .on("mouseleave", hideTip)
      .transition().duration(400).attr("cy", d => f.y(d[state.measure]));

    const ends = bySeason.map(([s, rows]) => ({ s, d: rows.at(-1) }));
    f.plot.selectAll("text.end-label").data(ends, d => d.s).join("text").attr("class", "end-label")
      .attr("fill", d => SEASON_COLOR[d.s]).attr("x", d => f.x(d.d.Year) + 9).attr("dy", "0.32em").text(d => d.s)
      .transition().duration(400).attr("y", d => f.y(d.d[state.measure]));
  }
  update();
}

// ---------------- 2. Who wins the medals ----------------
function medalChart(medals, games) {
  const f = frame("#medal-chart");
  const byNoc = new Map(medals.countries.map(c => [c.noc, c]));
  const nameToNoc = new Map(medals.countries.map(c => [`${c.name} (${c.noc})`, c.noc]));
  const rows = d3.group(medals.rows, d => d.Season, d => d.NOC);
  const state = { season: "Summer", selected: ["USA", "URS", "CHN", "GBR"] };
  const colorOf = new Map();
  const pickColor = noc => {
    if (!colorOf.has(noc)) colorOf.set(noc, PALETTE.find(c => ![...colorOf.values()].includes(c)) ?? "#555");
    return colorOf.get(noc);
  };
  state.selected.forEach(pickColor);

  d3.select("#country-list").selectAll("option").data(medals.countries).join("option")
    .attr("value", d => `${d.name} (${d.noc})`);

  d3.select("#add-country").on("submit", event => {
    event.preventDefault();
    const input = d3.select("#country-input");
    const q = input.property("value").trim().toLowerCase();
    if (!q) return;
    const noc = nameToNoc.get(input.property("value").trim())
      ?? medals.countries.find(c => c.noc.toLowerCase() === q || c.name.toLowerCase() === q)?.noc
      ?? medals.countries.find(c => c.name.toLowerCase().startsWith(q))?.noc;
    if (noc && !state.selected.includes(noc)) {
      if (state.selected.length >= PALETTE.length) { colorOf.delete(state.selected.shift()); }
      state.selected.push(noc); pickColor(noc);
    }
    input.property("value", "");
    update();
  });
  d3.selectAll("#medals [data-ms]").on("click", function () {
    state.season = this.dataset.ms;
    d3.selectAll("#medals [data-ms]").classed("on", false);
    d3.select(this).classed("on", true);
    update();
  });

  const seasonYears = s => games.filter(g => g.Season === s).map(g => g.Year);
  // One point per Games the country competed in (0 if it won nothing). Games it skipped,
  // such as boycotts or years it competed under another code, are gaps, not zeros.
  function series(noc) {
    const won = new Map((rows.get(state.season)?.get(noc) ?? []).map(r => [r.Year, r]));
    if (!won.size) return [];
    return (medals.competed[state.season][noc] ?? [])
      .map(y => won.get(y) ?? { Year: y, NOC: noc, Gold: 0, Silver: 0, Bronze: 0, total: 0 });
  }
  const competedIn = (noc, year) => (medals.competed[state.season][noc] ?? []).includes(year);

  const line = d3.line().x(d => f.x(d.Year)).y(d => f.y(d.total));
  const hover = f.svg.append("line").attr("class", "hover-line").attr("y1", M.t).attr("y2", H - M.b).attr("opacity", 0);
  f.svg.append("rect").attr("x", M.l).attr("y", M.t).attr("width", W - M.l - M.r).attr("height", H - M.t - M.b)
    .attr("fill", "transparent")
    .on("mousemove", function (event) { hoverAt(event); })
    .on("mouseleave", () => { hover.attr("opacity", 0); hideTip(); });

  let current = [];
  function hoverAt(event) {
    const years = seasonYears(state.season);
    const [mx] = d3.pointer(event, f.svg.node());
    const year = years.reduce((a, b) => Math.abs(f.x(b) - mx) < Math.abs(f.x(a) - mx) ? b : a);
    hover.attr("x1", f.x(year)).attr("x2", f.x(year)).attr("opacity", 1);
    const g = games.find(d => d.Year === year && d.Season === state.season);
    const rowsAt = current.map(c => ({ c, r: c.values.find(v => v.Year === year) }));
    const lines = rowsAt.filter(d => d.r).sort((a, b) => b.r.total - a.r.total)
      .map(({ c, r }) => `<div><span style="color:${c.color}">●</span> ${c.name}: <b>${r.total}</b>
        <span class="dim">(${r.Gold} G · ${r.Silver} S · ${r.Bronze} B)</span></div>`)
      .concat(rowsAt.filter(d => !d.r && !competedIn(d.c.noc, year) && d.c.values.length)
        .map(({ c }) => `<div class="dim"><span style="color:${c.color}">●</span> ${c.name}: did not compete</div>`))
      .join("");
    showTip(event, `<div class="dim">${CITY[g.city] ?? g.city} ${year}</div>${lines || '<div class="dim">None of these countries competed.</div>'}`);
  }

  function update() {
    current = state.selected.map(noc => ({ noc, name: byNoc.get(noc).name, color: pickColor(noc), values: series(noc) }));
    const all = current.flatMap(c => c.values);
    f.y.domain([0, d3.max(all, d => d.total) || 10]).nice();
    drawY(f, d3.format("d"));
    f.yLabel.text(`${state.season} medals per Games (gold + silver + bronze)`);

    const years = seasonYears(state.season);
    const segs = current.flatMap(c => segments(c.values, years).map((seg, i) => ({ key: `${c.noc}-${i}`, c, seg })));
    f.plot.selectAll("path.series").data(segs, d => d.key).join("path").attr("class", "series")
      .attr("stroke", d => d.c.color).transition().duration(400).attr("d", d => line(d.seg));
    f.plot.selectAll("circle.dot").data(all, d => `${d.NOC}${d.Year}`).join("circle").attr("class", "dot")
      .attr("r", 3.5).attr("fill", d => colorOf.get(d.NOC)).attr("cx", d => f.x(d.Year))
      .attr("pointer-events", "none")
      .transition().duration(400).attr("cy", d => f.y(d.total));

    // End labels, nudged apart so they don't overlap.
    const ends = current.filter(c => c.values.length).map(c => ({ c, d: c.values.at(-1), y: f.y(c.values.at(-1).total) }))
      .sort((a, b) => a.y - b.y);
    ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 14) e.y = ends[i - 1].y + 14; });
    f.plot.selectAll("text.end-label").data(ends, d => d.c.noc).join("text").attr("class", "end-label")
      .attr("fill", d => d.c.color).attr("x", d => f.x(d.d.Year) + 8).attr("dy", "0.32em").text(d => d.c.noc)
      .transition().duration(400).attr("y", d => d.y);

    f.plot.selectAll(".empty").remove();
    const none = current.every(c => !c.values.length);
    if (none) {
      f.plot.append("text").attr("class", "empty").attr("x", (M.l + W - M.r) / 2).attr("y", H / 2).attr("text-anchor", "middle")
        .text(state.selected.length ? `None of these countries won a ${state.season} medal.` : "Add a country to start.");
    }

    d3.select("#chips").selectAll("button.chip").data(current, d => d.noc).join(enter => {
      const b = enter.append("button").attr("class", "chip");
      b.append("i"); b.append("span");
      return b;
    }).attr("title", "Remove").attr("aria-label", d => `Remove ${d.name}`)
      .on("click", (event, d) => { state.selected = state.selected.filter(n => n !== d.noc); colorOf.delete(d.noc); update(); })
      .call(b => b.select("i").style("background", d => d.color))
      .call(b => b.select("span").text(d => d.values.length ? d.name : `${d.name} (none)`));
  }
  update();
}

"""Aggregate the 120-years-of-Olympic-history data into small JSON files for the D3 page.

Input:  raw/athlete_events.csv, raw/noc_regions.csv
        (Kaggle "120 years of Olympic history: athletes and results", mirrored at
        github.com/rgriff23/Olympic_history by the dataset's author)
Output: docs/data/games.json    one row per Games: athletes, women's share
        docs/data/medals.json   medals per country per Games (team medals counted once)
"""
import json
import pandas as pd

ev = pd.read_csv("raw/athlete_events.csv")
noc = pd.read_csv("raw/noc_regions.csv", lineterminator="\r")

# Countries that no longer exist keep their own code (as in the data); give them readable names.
names = {r.NOC: (r.notes if isinstance(r.notes, str) else r.region) for r in noc.itertuples()}
names.update({"URS": "Soviet Union", "GDR": "East Germany", "FRG": "West Germany",
              "EUN": "Unified Team (1992)", "TCH": "Czechoslovakia", "GER": "Germany",
              "RUS": "Russia", "GBR": "Great Britain", "USA": "United States", "KOR": "South Korea",
              "CHN": "China"})

# The 1906 Intercalated Games are not recognised by the IOC; drop them like most medal tables do.
ev = ev[ev.Games != "1906 Summer"]

# ---- one row per Games ----
# An athlete can enter several events at one Games, so count each person once per Games.
people = ev.drop_duplicates(["ID", "Games"])
games = (people.groupby(["Year", "Season"])
         .agg(athletes=("ID", "size"), women=("Sex", lambda s: int((s == "F").sum())),
              countries=("NOC", "nunique"), city=("City", "first"))
         .reset_index())
games["womenShare"] = (games.women / games.athletes).round(4)

# ---- medals per country per Games ----
# A team gold is one row per player; count it once per (Games, event, country, medal).
medal_rows = ev.dropna(subset=["Medal"]).drop_duplicates(["Games", "Event", "NOC", "Medal"])
medals = (medal_rows.groupby(["Year", "Season", "NOC", "Medal"]).size()
          .unstack("Medal", fill_value=0).reset_index())
for m in ["Gold", "Silver", "Bronze"]:
    medals[m] = medals.get(m, 0)
medals["total"] = medals.Gold + medals.Silver + medals.Bronze
totals = medals.groupby("NOC").total.sum().sort_values(ascending=False)

# Which Games each country sent athletes to, so the page can tell "won 0" from "did not compete".
competed = {season: {n: sorted(int(y) for y in g.Year.unique()) for n, g in grp.groupby("NOC")}
            for season, grp in people.groupby("Season")}

out = "docs/data/"
json.dump(games.to_dict("records"), open(out + "games.json", "w"))
json.dump({
    "countries": [{"noc": n, "name": names.get(n, n), "total": int(t)} for n, t in totals.items()],
    "competed": competed,
    "rows": medals[["Year", "Season", "NOC", "Gold", "Silver", "Bronze", "total"]].to_dict("records"),
}, open(out + "medals.json", "w"))

print(games.tail(3).to_string())
print("top 10:", [(n, int(t)) for n, t in totals.head(10).items()])
print("rows: games", len(games), "medal rows", len(medals))

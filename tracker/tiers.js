// Apply after matching the guide's form. Keep the level and rank together
// on the selected copy, even when a regular copy is further along.
function tierCopyOrder(a, b) {
  return Number(b.s) - Number(a.s) || b.r - a.r || b.l - a.l;
}
function tierProgress(m, numerals) {
  return 'Lv ' + m.l + ' · ' + (m.r ? 'Rank ' + numerals[m.r] : 'Unranked');
}

// destryyy's Rare & Uncommon chart, game v0.6.41. Only the top eights and
// their cross-ranks were published in the supplied image. Each row gives
// the form, eligible gem types, Underground rank and Elite V rank.
function gemTops(rarity, pool, rows) {
  return ['Underground', 'Elite V'].map((activity, i, activities) => {
    const top = rows.filter(row => row[2 + i] <= 8).sort((a, b) => a[2 + i] - b[2 + i]);
    const details = top.map(row => ({
      types: row[1], other: activities[1 - i], rank: row[3 - i], both: row[3 - i] <= 8
    }));
    return [rarity + ' · ' + activity, top.map(row => row[0]), { rarity, pool, details }];
  });
}

// The other three guides are from destryyy's Dec 25, 2026 Discord posts
// (game v0.6.33), checked against his images on Dec 26. TIER_ALIAS maps
// guide labels to game forms. An array means any listed form qualifies.
const TIERS = [
  {"id":"legend","chip":"Legendaries","title":"Legendaries to Max","what":"Elite V + Underground","setup":"Lv 100 · Rank V · Shiny +20% · Best Taste","by":"destryyy","date":"Dec 25, 2026","game":"v0.6.33","link":"https://discord.com/channels/1558172928649207899/1572678629161443501/1586270079816048741","tiers":[["S","First",["White Kyurem","Ho-Oh","Black Kyurem"]],["A","Great",["Reshiram","Dialga","Zekrom","Palkia","Groudon","Kyogre","Yveltal","Entei"]],["B","Good",["Landorus Therian","Giratina Origin","Hoopa Unbound","Rayquaza","Keldeo","Giratina","Xerneas","Regigigas","Arceus (Pixie Plate)","Heatran","Volcanion","Terrakion","Genesect (Douse or Chill Drive)","Moltres","Landorus","Kyurem","Zapdos"]],["C","Some Fights",["Regice","Latios","Lugia","Meloetta Pirouette","Thundurus Therian","Jirachi","Articuno","Mewtwo","Hoopa","Victini","Regirock"]],["D","Low Value",["Virizion","Diancie","Celebi","Suicune","Zygarde","Latias","Meloetta","Cobalion","Shaymin Sky","Tornadus","Darkrai","Deoxys","Raikou","Deoxys Attack","Shaymin","Thundurus","Tornadus Therian"]],["F","Skip",["Manaphy","Mew","Registeel","Deoxys Defense","Cresselia","Azelf","Deoxys Speed","Uxie","Mesprit","Phione"]]],"notes":[["Inside a Tier","Best First"],["Arceus","Pixie Plate (Fairy) Overall"],["Arceus in Underground","Icicle Plate (Ice)"],["Elite Team","One Legendary"],["Underground","All 3 Can Be Legendary"],["Never Together","White Kyurem + Black Kyurem or Reshiram"],["Never Together","Black Kyurem + Zekrom"]]},
  {"id":"mega","chip":"Megas","title":"Best Megas: Top 20","what":"Elite V + Underground","setup":"Lv 100 · Rank V · Shiny +20% · Best Taste","by":"destryyy","date":"Dec 25, 2026","game":"v0.6.33","link":"https://discord.com/channels/1558172928649207899/1572678629161443501/1586270218039332975","tiers":[["S","Best",["Mega Garchomp","Mega Heracross","Mega Gallade","Mega Tyranitar"]],["A","Great",["Mega Metagross","Mega Lopunny","Mega Gyarados","Mega Scizor","Mega Steelix","Mega Venusaur","Primal Groudon"]],["B","Good",["Mega Charizard X","Mega Swampert","Mega Salamence","Mega Lucario","Mega Medicham","Primal Kyogre","Mega Blaziken","Mega Slowbro","Mega Mawile"]]],"tops":[["Best in the Underground",["Primal Groudon","Mega Mewtwo X","Mega Garchomp","Primal Kyogre","Mega Gallade"]],["Best in Elite Fights (Tier V)",["Mega Heracross","Mega Tyranitar","Mega Blaziken","Mega Garchomp","Mega Banette"]]],"both":"Best for Both Together","legend":["Primal Groudon","Primal Kyogre","Mega Mewtwo X"],"notes":[["Inside a Tier","Best First"],["★","Legendary, Takes Your One Elite Spot"],["★ Mega Stone","Not Needed"],["★ Where","Tuesday Legendary Mega Raid"],["Mega Mewtwo X, Mega Banette","Great in Only One of the Two"],["Each Team","One Mega, Primals Included"]]},
  {
    id: 'rare', chip: 'Rare & Uncommon', seg: 'Rare', title: 'Rare & Uncommon to Rank Up',
    what: 'Underground + Elite V', setup: 'Lv 100 · Rank V · Shiny +20% · Best Taste',
    by: 'destryyy', game: 'v0.6.41',
    // The new chart has no date or URL. Keep the superseded guide for provenance.
    previous: { game: 'v0.6.33', date: 'Dec 25, 2026', link: 'https://discord.com/channels/1558172928649207899/1572678629161443501/1586270377892511784' },
    tops: [
      ...gemTops('Rare', 113, [
        ['Metagross', 'Steel / Psychic', 1, 51],
        ['Garchomp', 'Dragon / Ground', 2, 13],
        ['Tyranitar', 'Rock / Dark', 3, 3],
        ['Snorlax', 'Normal', 4, 54],
        ['Braviary', 'Normal / Flying', 5, 36],
        ['Scizor', 'Bug / Steel', 6, 32],
        ['Volcarona', 'Bug / Fire', 7, 24],
        ['Gyarados', 'Water / Flying', 8, 34],
        ['Rampardos', 'Rock', 37, 1],
        ['Tyrantrum', 'Rock / Dragon', 18, 2],
        ['Emboar', 'Fire / Fighting', 21, 4],
        ['Aggron', 'Steel / Rock', 47, 5],
        ['Archeops', 'Rock / Flying', 51, 6],
        ['Heracross', 'Bug / Fighting', 20, 7],
        ['Blaziken', 'Fire / Fighting', 24, 8]
      ]),
      ...gemTops('Uncommon', 140, [
        ['Escavalier', 'Bug / Steel', 1, 24],
        ['Darmanitan Zen Mode', 'Fire / Psychic', 2, 41],
        ['Ferrothorn', 'Grass / Steel', 3, 106],
        ['Conkeldurr', 'Fighting', 4, 12],
        ['Chandelure', 'Ghost / Fire', 5, 16],
        ['Walrein', 'Ice / Water', 6, 55],
        ['Magnezone', 'Electric / Steel', 7, 90],
        ['Rhyperior', 'Ground / Rock', 8, 1],
        ['Breloom', 'Grass / Fighting', 78, 2],
        ['Weavile', 'Dark / Ice', 50, 3],
        ['Golem', 'Rock / Ground', 43, 4],
        ['Honchkrow', 'Dark / Flying', 71, 5],
        ['Toxicroak', 'Poison / Fighting', 27, 6],
        ['Golurk', 'Ground / Ghost', 14, 7],
        ['Sudowoodo', 'Rock', 59, 8]
      ])
    ],
    notes: [
      ['Gold', 'Top 8 in Both'],
      ['Rank V', '15 Gems Total of the Same Rarity'],
      ['Gem Types', 'Either Type or a Mix of Both'],
      ['Elite Team', 'Up to 1 Legendary and 1 Mega']
    ]
  },
  {"id":"ug","chip":"Underground","title":"Underground Teams","what":"Best Teams by Floor","setup":"Lv 100 · Rank V · Shiny +20% · Best Taste","by":"destryyy","date":"Dec 25, 2026","game":"v0.6.33","link":"https://discord.com/channels/1558172928649207899/1572678629161443501/1586270585351307335","tops":[["Max Out First",["Ho-Oh","White Kyurem","Primal Groudon","Mega Garchomp","Mega Mewtwo X","Black Kyurem"]]],"areas":[{"area":"Flooded","foes":"Water, Grass, Electric","teams":[{"label":"No Mega","floor":375,"best":true,"mons":[["Dialga","spa"],["Zekrom","atk"],["White Kyurem","spa"]]},{"label":"With Mega","floor":370,"best":false,"mons":[["Dialga","spa"],["Mega Mewtwo X","atk"],["White Kyurem","spa"]]}]},{"area":"Volcanic","foes":"Fire, Rock, Ground","teams":[{"label":"With Mega","floor":370,"best":true,"mons":[["Primal Kyogre","spa"],["Kyogre","spa"],["White Kyurem","spa"]]},{"label":"No Mega","floor":367,"best":false,"mons":[["Keldeo","spa"],["Kyogre","spa"],["White Kyurem","spa"]]}]},{"area":"Crystal","foes":"Ice, Psychic, Steel","teams":[{"label":"With Mega","floor":371,"best":false,"mons":[["Primal Groudon","atk"],["Reshiram","spa"],["Ho-Oh","atk"]]},{"label":"No Mega","floor":370,"best":false,"mons":[["Arceus (Spooky Plate)","spa"],["Reshiram","spa"],["Ho-Oh","atk"]]}]},{"area":"Shadowy","foes":"Ghost, Dark, Poison","teams":[{"label":"With Mega","floor":352,"best":false,"mons":[["White Kyurem","spa"],["Heatran","spa"],["Mega Metagross","atk"]]},{"label":"No Mega","floor":351,"best":false,"mons":[["Ho-Oh","atk"],["Arceus (Toxic Plate)","spa"],["White Kyurem","spa"]]}]},{"area":"Ancient","foes":"Dragon, Fighting, Fairy","teams":[{"label":"With Mega","floor":360,"best":true,"mons":[["Ho-Oh","atk"],["Mega Metagross","atk"],["Arceus (Icicle Plate)","spa"]]},{"label":"No Mega","floor":355,"best":false,"mons":[["Arceus (Icicle Plate)","spa"],["Ho-Oh","atk"],["Jirachi","spa"]]}]},{"area":"Tunnels","foes":"Normal, Bug, Flying","teams":[{"label":"With Mega","floor":375,"best":false,"mons":[["White Kyurem","spa"],["Mega Mewtwo X","atk"],["Dialga","spa"]]},{"label":"No Mega","floor":373,"best":false,"mons":[["White Kyurem","spa"],["Zekrom","atk"],["Dialga","spa"]]}]}],"notes":[["No Best Tag","Both Teams About Equal"],["Start Floor","150 Once Reached"],["Each Pokémon","Once a Day"],["Each Team","One Mega, Primals Included"],["Kyogre + Primal Kyogre","Allowed Together"],["Primals","Tuesday Legendary Mega Raid"],["Arceus","Keeps Its Plate for Good"],["Only One Arceus","Icicle Plate (Ice)"],["Shiny +20%","Needs the Region's Shiny Pokédex"]]}
];
const TIER_ALIAS = {"Arceus (Pixie Plate)": "Arceus (Fairy)", "Genesect (Douse or Chill Drive)": ["Genesect (Douse Drive)", "Genesect (Chill Drive)"], "Arceus (Icicle Plate)": "Arceus (Ice)", "Arceus (Spooky Plate)": "Arceus (Ghost)", "Arceus (Toxic Plate)": "Arceus (Poison)", "Giratina Origin": "Giratina (Origin Forme)", "Landorus Therian": "Landorus (Therian Forme)", "Thundurus Therian": "Thundurus (Therian Forme)", "Tornadus Therian": "Tornadus (Therian Forme)", "Meloetta Pirouette": "Meloetta (Pirouette Forme)", "Shaymin Sky": "Shaymin (Sky Forme)", "Deoxys Attack": "Deoxys (Attack Forme)", "Deoxys Defense": "Deoxys (Defense Forme)", "Deoxys Speed": "Deoxys (Speed Forme)", "Darmanitan Zen Mode": "Darmanitan (Zen Mode)"};

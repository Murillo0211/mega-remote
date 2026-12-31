// ==UserScript==
// @name         Mega Dock for PokeCatch Tools
// @namespace    Murillo0211.mega-remote
// @version      0.2.6
// @description  Dock SeaL773’s panel and show training arrows, candy, tier and shiny recommendations.
// @match        https://pokecatch-online.app/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  // Keep the original controls, listeners, state and open/close behavior.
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

const NAMES = new Map("1:Bulbasaur|2:Ivysaur|3:Venusaur|4:Charmander|5:Charmeleon|6:Charizard|7:Squirtle|8:Wartortle|9:Blastoise|10:Caterpie|11:Metapod|12:Butterfree|13:Weedle|14:Kakuna|15:Beedrill|16:Pidgey|17:Pidgeotto|18:Pidgeot|19:Rattata|20:Raticate|21:Spearow|22:Fearow|23:Ekans|24:Arbok|25:Pikachu|26:Raichu|27:Sandshrew|28:Sandslash|29:Nidoran♀|30:Nidorina|31:Nidoqueen|32:Nidoran♂|33:Nidorino|34:Nidoking|35:Clefairy|36:Clefable|37:Vulpix|38:Ninetales|39:Jigglypuff|40:Wigglytuff|41:Zubat|42:Golbat|43:Oddish|44:Gloom|45:Vileplume|46:Paras|47:Parasect|48:Venonat|49:Venomoth|50:Diglett|51:Dugtrio|52:Meowth|53:Persian|54:Psyduck|55:Golduck|56:Mankey|57:Primeape|58:Growlithe|59:Arcanine|60:Poliwag|61:Poliwhirl|62:Poliwrath|63:Abra|64:Kadabra|65:Alakazam|66:Machop|67:Machoke|68:Machamp|69:Bellsprout|70:Weepinbell|71:Victreebel|72:Tentacool|73:Tentacruel|74:Geodude|75:Graveler|76:Golem|77:Ponyta|78:Rapidash|79:Slowpoke|80:Slowbro|81:Magnemite|82:Magneton|83:Farfetch’d|84:Doduo|85:Dodrio|86:Seel|87:Dewgong|88:Grimer|89:Muk|90:Shellder|91:Cloyster|92:Gastly|93:Haunter|94:Gengar|95:Onix|96:Drowzee|97:Hypno|98:Krabby|99:Kingler|100:Voltorb|101:Electrode|102:Exeggcute|103:Exeggutor|104:Cubone|105:Marowak|106:Hitmonlee|107:Hitmonchan|108:Lickitung|109:Koffing|110:Weezing|111:Rhyhorn|112:Rhydon|113:Chansey|114:Tangela|115:Kangaskhan|116:Horsea|117:Seadra|118:Goldeen|119:Seaking|120:Staryu|121:Starmie|122:Mr. Mime|123:Scyther|124:Jynx|125:Electabuzz|126:Magmar|127:Pinsir|128:Tauros|129:Magikarp|130:Gyarados|131:Lapras|132:Ditto|133:Eevee|134:Vaporeon|135:Jolteon|136:Flareon|137:Porygon|138:Omanyte|139:Omastar|140:Kabuto|141:Kabutops|142:Aerodactyl|143:Snorlax|144:Articuno|145:Zapdos|146:Moltres|147:Dratini|148:Dragonair|149:Dragonite|150:Mewtwo|151:Mew|152:Chikorita|153:Bayleef|154:Meganium|155:Cyndaquil|156:Quilava|157:Typhlosion|158:Totodile|159:Croconaw|160:Feraligatr|161:Sentret|162:Furret|163:Hoothoot|164:Noctowl|165:Ledyba|166:Ledian|167:Spinarak|168:Ariados|169:Crobat|170:Chinchou|171:Lanturn|172:Pichu|173:Cleffa|174:Igglybuff|175:Togepi|176:Togetic|177:Natu|178:Xatu|179:Mareep|180:Flaaffy|181:Ampharos|182:Bellossom|183:Marill|184:Azumarill|185:Sudowoodo|186:Politoed|187:Hoppip|188:Skiploom|189:Jumpluff|190:Aipom|191:Sunkern|192:Sunflora|193:Yanma|194:Wooper|195:Quagsire|196:Espeon|197:Umbreon|198:Murkrow|199:Slowking|200:Misdreavus|201:Unown A|202:Wobbuffet|203:Girafarig|204:Pineco|205:Forretress|206:Dunsparce|207:Gligar|208:Steelix|209:Snubbull|210:Granbull|211:Qwilfish|212:Scizor|213:Shuckle|214:Heracross|215:Sneasel|216:Teddiursa|217:Ursaring|218:Slugma|219:Magcargo|220:Swinub|221:Piloswine|222:Corsola|223:Remoraid|224:Octillery|225:Delibird|226:Mantine|227:Skarmory|228:Houndour|229:Houndoom|230:Kingdra|231:Phanpy|232:Donphan|233:Porygon2|234:Stantler|235:Smeargle|236:Tyrogue|237:Hitmontop|238:Smoochum|239:Elekid|240:Magby|241:Miltank|242:Blissey|243:Raikou|244:Entei|245:Suicune|246:Larvitar|247:Pupitar|248:Tyranitar|249:Lugia|250:Ho-Oh|251:Celebi|252:Treecko|253:Grovyle|254:Sceptile|255:Torchic|256:Combusken|257:Blaziken|258:Mudkip|259:Marshtomp|260:Swampert|261:Poochyena|262:Mightyena|263:Zigzagoon|264:Linoone|265:Wurmple|266:Silcoon|267:Beautifly|268:Cascoon|269:Dustox|270:Lotad|271:Lombre|272:Ludicolo|273:Seedot|274:Nuzleaf|275:Shiftry|276:Taillow|277:Swellow|278:Wingull|279:Pelipper|280:Ralts|281:Kirlia|282:Gardevoir|283:Surskit|284:Masquerain|285:Shroomish|286:Breloom|287:Slakoth|288:Vigoroth|289:Slaking|290:Nincada|291:Ninjask|292:Shedinja|293:Whismur|294:Loudred|295:Exploud|296:Makuhita|297:Hariyama|298:Azurill|299:Nosepass|300:Skitty|301:Delcatty|302:Sableye|303:Mawile|304:Aron|305:Lairon|306:Aggron|307:Meditite|308:Medicham|309:Electrike|310:Manectric|311:Plusle|312:Minun|313:Volbeat|314:Illumise|315:Roselia|316:Gulpin|317:Swalot|318:Carvanha|319:Sharpedo|320:Wailmer|321:Wailord|322:Numel|323:Camerupt|324:Torkoal|325:Spoink|326:Grumpig|327:Spinda|328:Trapinch|329:Vibrava|330:Flygon|331:Cacnea|332:Cacturne|333:Swablu|334:Altaria|335:Zangoose|336:Seviper|337:Lunatone|338:Solrock|339:Barboach|340:Whiscash|341:Corphish|342:Crawdaunt|343:Baltoy|344:Claydol|345:Lileep|346:Cradily|347:Anorith|348:Armaldo|349:Feebas|350:Milotic|351:Castform|352:Kecleon|353:Shuppet|354:Banette|355:Duskull|356:Dusclops|357:Tropius|358:Chimecho|359:Absol|360:Wynaut|361:Snorunt|362:Glalie|363:Spheal|364:Sealeo|365:Walrein|366:Clamperl|367:Huntail|368:Gorebyss|369:Relicanth|370:Luvdisc|371:Bagon|372:Shelgon|373:Salamence|374:Beldum|375:Metang|376:Metagross|377:Regirock|378:Regice|379:Registeel|380:Latias|381:Latios|382:Kyogre|383:Groudon|384:Rayquaza|385:Jirachi|386:Deoxys|387:Turtwig|388:Grotle|389:Torterra|390:Chimchar|391:Monferno|392:Infernape|393:Piplup|394:Prinplup|395:Empoleon|396:Starly|397:Staravia|398:Staraptor|399:Bidoof|400:Bibarel|401:Kricketot|402:Kricketune|403:Shinx|404:Luxio|405:Luxray|406:Budew|407:Roserade|408:Cranidos|409:Rampardos|410:Shieldon|411:Bastiodon|412:Burmy|413:Wormadam|414:Mothim|415:Combee|416:Vespiquen|417:Pachirisu|418:Buizel|419:Floatzel|420:Cherubi|421:Cherrim|422:Shellos|423:Gastrodon|424:Ambipom|425:Drifloon|426:Drifblim|427:Buneary|428:Lopunny|429:Mismagius|430:Honchkrow|431:Glameow|432:Purugly|433:Chingling|434:Stunky|435:Skuntank|436:Bronzor|437:Bronzong|438:Bonsly|439:Mime Jr.|440:Happiny|441:Chatot|442:Spiritomb|443:Gible|444:Gabite|445:Garchomp|446:Munchlax|447:Riolu|448:Lucario|449:Hippopotas|450:Hippowdon|451:Skorupi|452:Drapion|453:Croagunk|454:Toxicroak|455:Carnivine|456:Finneon|457:Lumineon|458:Mantyke|459:Snover|460:Abomasnow|461:Weavile|462:Magnezone|463:Lickilicky|464:Rhyperior|465:Tangrowth|466:Electivire|467:Magmortar|468:Togekiss|469:Yanmega|470:Leafeon|471:Glaceon|472:Gliscor|473:Mamoswine|474:Porygon-Z|475:Gallade|476:Probopass|477:Dusknoir|478:Froslass|479:Rotom|480:Uxie|481:Mesprit|482:Azelf|483:Dialga|484:Palkia|485:Heatran|486:Regigigas|487:Giratina|488:Cresselia|489:Phione|490:Manaphy|491:Darkrai|492:Shaymin|493:Arceus|494:Victini|495:Snivy|496:Servine|497:Serperior|498:Tepig|499:Pignite|500:Emboar|501:Oshawott|502:Dewott|503:Samurott|504:Patrat|505:Watchog|506:Lillipup|507:Herdier|508:Stoutland|509:Purrloin|510:Liepard|511:Pansage|512:Simisage|513:Pansear|514:Simisear|515:Panpour|516:Simipour|517:Munna|518:Musharna|519:Pidove|520:Tranquill|521:Unfezant|522:Blitzle|523:Zebstrika|524:Roggenrola|525:Boldore|526:Gigalith|527:Woobat|528:Swoobat|529:Drilbur|530:Excadrill|531:Audino|532:Timburr|533:Gurdurr|534:Conkeldurr|535:Tympole|536:Palpitoad|537:Seismitoad|538:Throh|539:Sawk|540:Sewaddle|541:Swadloon|542:Leavanny|543:Venipede|544:Whirlipede|545:Scolipede|546:Cottonee|547:Whimsicott|548:Petilil|549:Lilligant|550:Basculin|551:Sandile|552:Krokorok|553:Krookodile|554:Darumaka|555:Darmanitan|556:Maractus|557:Dwebble|558:Crustle|559:Scraggy|560:Scrafty|561:Sigilyph|562:Yamask|563:Cofagrigus|564:Tirtouga|565:Carracosta|566:Archen|567:Archeops|568:Trubbish|569:Garbodor|570:Zorua|571:Zoroark|572:Minccino|573:Cinccino|574:Gothita|575:Gothorita|576:Gothitelle|577:Solosis|578:Duosion|579:Reuniclus|580:Ducklett|581:Swanna|582:Vanillite|583:Vanillish|584:Vanilluxe|585:Deerling|586:Sawsbuck|587:Emolga|588:Karrablast|589:Escavalier|590:Foongus|591:Amoonguss|592:Frillish|593:Jellicent|594:Alomomola|595:Joltik|596:Galvantula|597:Ferroseed|598:Ferrothorn|599:Klink|600:Klang|601:Klinklang|602:Tynamo|603:Eelektrik|604:Eelektross|605:Elgyem|606:Beheeyem|607:Litwick|608:Lampent|609:Chandelure|610:Axew|611:Fraxure|612:Haxorus|613:Cubchoo|614:Beartic|615:Cryogonal|616:Shelmet|617:Accelgor|618:Stunfisk|619:Mienfoo|620:Mienshao|621:Druddigon|622:Golett|623:Golurk|624:Pawniard|625:Bisharp|626:Bouffalant|627:Rufflet|628:Braviary|629:Vullaby|630:Mandibuzz|631:Heatmor|632:Durant|633:Deino|634:Zweilous|635:Hydreigon|636:Larvesta|637:Volcarona|638:Cobalion|639:Terrakion|640:Virizion|641:Tornadus|642:Thundurus|643:Reshiram|644:Zekrom|645:Landorus|646:Kyurem|647:Keldeo|648:Meloetta|649:Genesect|650:Chespin|651:Quilladin|652:Chesnaught|653:Fennekin|654:Braixen|655:Delphox|656:Froakie|657:Frogadier|658:Greninja|659:Bunnelby|660:Diggersby|661:Fletchling|662:Fletchinder|663:Talonflame|664:Scatterbug|665:Spewpa|666:Vivillon|667:Litleo|668:Pyroar|669:Flabébé|670:Floette|671:Florges|672:Skiddo|673:Gogoat|674:Pancham|675:Pangoro|676:Furfrou|677:Espurr|678:Meowstic|679:Honedge|680:Doublade|681:Aegislash|682:Spritzee|683:Aromatisse|684:Swirlix|685:Slurpuff|686:Inkay|687:Malamar|688:Binacle|689:Barbaracle|690:Skrelp|691:Dragalge|692:Clauncher|693:Clawitzer|694:Helioptile|695:Heliolisk|696:Tyrunt|697:Tyrantrum|698:Amaura|699:Aurorus|700:Sylveon|701:Hawlucha|702:Dedenne|703:Carbink|704:Goomy|705:Sliggoo|706:Goodra|707:Klefki|708:Phantump|709:Trevenant|710:Pumpkaboo|711:Gourgeist|712:Bergmite|713:Avalugg|714:Noibat|715:Noivern|716:Xerneas|717:Yveltal|718:Zygarde|719:Diancie|720:Hoopa|721:Volcanion|17201:Pichu (Spiky-eared)|20101:Unown B|20102:Unown C|20103:Unown D|20104:Unown E|20105:Unown F|20106:Unown G|20107:Unown H|20108:Unown I|20109:Unown J|20110:Unown K|20111:Unown L|20112:Unown M|20113:Unown N|20114:Unown O|20115:Unown P|20116:Unown Q|20117:Unown R|20118:Unown S|20119:Unown T|20120:Unown U|20121:Unown V|20122:Unown W|20123:Unown X|20124:Unown Y|20125:Unown Z|20126:Unown !|20127:Unown ?|35101:Castform (Sunny Form)|35102:Castform (Rainy Form)|35103:Castform (Snowy Form)|38601:Deoxys (Attack Forme)|38602:Deoxys (Defense Forme)|38603:Deoxys (Speed Forme)|41201:Burmy (Sandy Cloak)|41202:Burmy (Trash Cloak)|41301:Wormadam (Sandy Cloak)|41302:Wormadam (Trash Cloak)|42101:Cherrim (Sunshine Form)|42201:Shellos (East Sea)|42301:Gastrodon (East Sea)|47901:Rotom (Heat Form)|47902:Rotom (Wash Form)|47903:Rotom (Frost Form)|47904:Rotom (Fan Form)|47905:Rotom (Mow Form)|48701:Giratina (Origin Forme)|49201:Shaymin (Sky Forme)|49301:Arceus (Fire)|49302:Arceus (Water)|49303:Arceus (Grass)|49304:Arceus (Electric)|49305:Arceus (Ice)|49306:Arceus (Fighting)|49307:Arceus (Poison)|49308:Arceus (Ground)|49309:Arceus (Flying)|49310:Arceus (Psychic)|49311:Arceus (Bug)|49312:Arceus (Rock)|49313:Arceus (Ghost)|49314:Arceus (Dragon)|49315:Arceus (Dark)|49316:Arceus (Steel)|49317:Arceus (Fairy)|52101:Unfezant (Female)|55001:Basculin (Blue-Striped Form)|55501:Darmanitan (Zen Mode)|58501:Deerling (Summer Form)|58502:Deerling (Autumn Form)|58503:Deerling (Winter Form)|58601:Sawsbuck (Summer Form)|58602:Sawsbuck (Autumn Form)|58603:Sawsbuck (Winter Form)|59201:Frillish (Female)|59301:Jellicent (Female)|64101:Tornadus (Therian Forme)|64201:Thundurus (Therian Forme)|64501:Landorus (Therian Forme)|64601:Black Kyurem|64602:White Kyurem|64801:Meloetta (Pirouette Forme)|64901:Genesect (Douse Drive)|64902:Genesect (Shock Drive)|64903:Genesect (Burn Drive)|64904:Genesect (Chill Drive)|66601:Vivillon (Archipelago Pattern)|66602:Vivillon (Continental Pattern)|66603:Vivillon (Elegant Pattern)|66604:Vivillon (Fancy Pattern)|66605:Vivillon (Garden Pattern)|66606:Vivillon (High Plains Pattern)|66607:Vivillon (Icy Snow Pattern)|66608:Vivillon (Jungle Pattern)|66609:Vivillon (Marine Pattern)|66610:Vivillon (Modern Pattern)|66611:Vivillon (Monsoon Pattern)|66612:Vivillon (Ocean Pattern)|66613:Vivillon (Poké Ball Pattern)|66614:Vivillon (Polar Pattern)|66615:Vivillon (River Pattern)|66616:Vivillon (Sandstorm Pattern)|66617:Vivillon (Savanna Pattern)|66618:Vivillon (Sun Pattern)|66619:Vivillon (Tundra Pattern)|66801:Pyroar (Female)|66901:Flabébé (Yellow Flower)|66902:Flabébé (Orange Flower)|66903:Flabébé (Blue Flower)|66904:Flabébé (White Flower)|67001:Floette (Yellow Flower)|67002:Floette (Orange Flower)|67003:Floette (Blue Flower)|67004:Floette (White Flower)|67101:Florges (Yellow Flower)|67102:Florges (Orange Flower)|67103:Florges (Blue Flower)|67104:Florges (White Flower)|67601:Furfrou (Heart Trim)|67602:Furfrou (Star Trim)|67603:Furfrou (Diamond Trim)|67604:Furfrou (Debutante Trim)|67605:Furfrou (Matron Trim)|67606:Furfrou (Dandy Trim)|67607:Furfrou (La Reine Trim)|67608:Furfrou (Kabuki Trim)|67609:Furfrou (Pharaoh Trim)|67801:Meowstic (Female)|68101:Aegislash (Blade Forme)|70031:Mega Venusaur|70061:Mega Charizard X|70062:Mega Charizard Y|70091:Mega Blastoise|70151:Mega Beedrill|70181:Mega Pidgeot|70651:Mega Alakazam|70801:Mega Slowbro|70941:Mega Gengar|71001:Pumpkaboo (Small Size)|71002:Pumpkaboo (Large Size)|71003:Pumpkaboo (Super Size)|71101:Gourgeist (Small Size)|71102:Gourgeist (Large Size)|71103:Gourgeist (Super Size)|71151:Mega Kangaskhan|71271:Mega Pinsir|71301:Mega Gyarados|71421:Mega Aerodactyl|71501:Mega Mewtwo X|71502:Mega Mewtwo Y|71811:Mega Ampharos|72001:Hoopa Unbound|72081:Mega Steelix|72121:Mega Scizor|72141:Mega Heracross|72291:Mega Houndoom|72481:Mega Tyranitar|72541:Mega Sceptile|72571:Mega Blaziken|72601:Mega Swampert|72821:Mega Gardevoir|73021:Mega Sableye|73031:Mega Mawile|73061:Mega Aggron|73081:Mega Medicham|73101:Mega Manectric|73191:Mega Sharpedo|73231:Mega Camerupt|73341:Mega Altaria|73541:Mega Banette|73591:Mega Absol|73621:Mega Glalie|73731:Mega Salamence|73761:Mega Metagross|73801:Mega Latias|73811:Mega Latios|73821:Primal Kyogre|73831:Primal Groudon|73841:Mega Rayquaza|74281:Mega Lopunny|74451:Mega Garchomp|74481:Mega Lucario|74601:Mega Abomasnow|74751:Mega Gallade|75311:Mega Audino|77191:Mega Diancie|90025:Pikachu|90125:Holiday Pikachu|90225:Pikachu Illustrator".split('|').map((x) => {
    const i = x.indexOf(':');
    return [x.slice(0, i), x.slice(i + 1)];
  }));
const CANDY_AT = [97, 90, 84, 78, 72, 66];
// XP to finish each level at rank 0, from Lv 1 (game v0.6.331). Each rank costs 1.5 times the one before.
const LEVEL_XP = [40, 56, 85, 129, 194, 275, 384, 514, 672, 850, 1099, 1395, 1743, 2146, 2616, 3156, 3779, 4480, 5277, 6178, 7191, 8324, 9588, 10993, 12555, 14287, 16202, 18313, 20635, 23183, 25982, 29041, 32388, 36053, 40038, 44376, 49092, 54221, 59781, 65825, 72349, 79422, 87068, 95312, 104219, 113834, 124173, 135314, 147306, 160206, 174071, 188943, 204905, 222043, 240411, 260086, 281168, 303722, 327861, 353681, 381260, 410753, 442224, 475844, 511687, 549940, 590716, 634196, 680538, 729841, 782382, 838277, 897793, 961063, 1028342, 1099899, 1175893, 1256664, 1342437, 1433541, 1530228, 1632862, 1741721, 1857207, 1979688, 2109553, 2247210, 2393088, 2547639, 2711337, 2884752, 3068270, 3262663, 3468290, 3685916, 3916189, 4159794];
const BIG_XP = 810000; // one Exp. Candy Big, same version
// Rare Candy: one level each. Big: the most it can take, since the XP already earned in this level isn't read.
const rareFor = (m) => 100 - Math.max(m.l, CANDY_AT[m.r]);
const bigFor = (m) => Math.ceil(LEVEL_XP.slice(m.l - 1, CANDY_AT[m.r] - 1).reduce((a, b) => a + b, 0) * 1.5 ** m.r / BIG_XP);
// Project the local list onto only what the planner needs. A copy key stays
// in memory for prep selection and is never displayed or persisted.
const ranks=['Unranked','I','II','III','IV','V'];
const array=v=>Array.isArray(v)?v:[];
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
function collection(save){
  const list=Array.isArray(save?.mons)?save.mons:save?.fmt===2?save.mz?.m:null;
  if(!Array.isArray(list))throw Error('Unknown collection format');
  const team=new Set(array(save.team)),seen=new Set(),mons=[];
  let skipped=0;
  function add(item,place){
    if(!item)return;
    const m=Array.isArray(item)?{...item[7],uid:item[0],id:item[1],level:item[2]}:item;
    if(m.lent||m.uid!=null&&seen.has(m.uid))return;
    const n=NAMES.get(String(m.id)),r=m.rank??0,l=m.level;
    if(!n||count(r)==null||r>5||count(l)==null||l<1||l>100||
        (m.shiny!=null&&typeof m.shiny!=='boolean')){skipped++;return}
    if(m.uid!=null)seen.add(m.uid);
    const at=place||(team.has(m.uid)?'Team':'PC');
    mons.push({n,r,l,s:!!m.shiny,at,key:m.uid,home:at==='Team'||at==='PC'});
  }
  for(const x of [save.tradeOut,...array(save.worldOuts),...array(save.mktOut)])add(x?.mon,'Trade');
  for(const x of array(save.pension?.mons))add(x?.mon,'Day Care');
  for(const slot of array(save.under?.slots))for(const x of array(slot?.mons))add(x,'Underground');
  for(const x of list)add(x);
  const bag=save.items;
  const inventory=k=>bag&&typeof bag==='object'&&!Array.isArray(bag)?count(Object.hasOwn(bag,k)?bag[k]:0):null;
  return {mons,skipped,rare:inventory('rare-candy'),big:inventory('exp-candy-big')};
}
function candyPlan(snapshot,prep){
  const left={big:snapshot.big,rare:snapshot.rare};
  const rows=snapshot.mons.filter(m=>m.home&&m.l<100).map(m=>{
    const threshold=CANDY_AT[m.r],kind=m.l<threshold?'big':'rare';
    return {m,kind,threshold,need:kind==='big'?bigFor(m):rareFor(m),
      priority:prep.has(m.key)?0:m.at==='Team'?1:2};
  }).sort((a,b)=>a.priority-b.priority||a.need-b.need||a.m.n.localeCompare(b.m.n));
  for(const row of rows){
    const k=row.kind;
    row.ready=left[k]===null?null:left[k]>=row.need;
    // Only allocate whole steps. Keep a shortage visible for the next refresh.
    if(row.ready)left[k]-=row.need;
  }
  return rows;
}
const lists=TIERS.flatMap(t=>{
  const groups=[];
  if(t.tiers)groups.push({t,title:t.chip,entries:t.tiers.flatMap(([tier,label,names])=>
    names.map(n=>({n,tier,label})))});
  for(const [label,names,gems] of t.tops||[])groups.push({t,title:gems?label:t.chip+' · '+label,pool:gems?.pool,
    entries:names.map((n,i)=>({n,tier:'#'+(i+1),label,gem:gems?.details[i]}))});
  return groups;
});
const guideCredit=t=>[t.by,t.date,t.game].filter(Boolean).join(' · ');
const gemDetail=g=>g.types+' · '+g.other+' #'+g.rank;
const gemNotes=g=>'Top 8 of '+g.pool+' Pokémon. '+g.t.setup+'. '+g.t.notes.map(([k,v])=>k+' · '+v).join('. ')+'.';
const qualifies=n=>[TIER_ALIAS[n]||n].flat();
const tierCopyNote='Matching shinies come first, then higher rank, then higher level. Rank Up waits for a shiny if you own one.';
const tierDoneNote='Complete means you own a matching shiny at Lv 100 and Rank V.';
function compareList(group,mons){
  return group.entries.map(entry=>{
    const names=qualifies(entry.n);
    const copies=mons.filter(m=>names.includes(m.n)).sort(tierCopyOrder);
    const family=names[0].split(' (')[0];
    const best=copies[0];
    const alternate=!best&&names[0].includes(' (')&&mons.filter(m=>
      m.n===family||m.n.startsWith(family+' (')).sort(tierCopyOrder)[0];
    // An unavailable or still-training shiny should not direct gems to a regular copy.
    const shiny=!!best?.s;
    const ready=copies.find(m=>m.s===shiny&&m.home&&m.l===100&&m.r<5);
    // Sorting puts a maxed matching shiny first. Check one copy for both stats.
    const max=best?.r===5&&best.l===100;
    return {...entry,best,alternate,ready,max,owned:!!best,shiny,done:shiny&&max};
  });
}
function recommendations(rows,tab){
  if(tab==='tiers')return rows;
  return rows.filter(x=>!['D','F'].includes(x.tier)&&
    (tab==='shiny'?!x.shiny:x.ready&&!x.max));
}
function installPlanner(panel,arrows){
  const head=panel.querySelector('.cc-head');
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.id='mega-view';
  toggle.textContent='Mega';
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-controls','mega-planner');
  head.insertBefore(toggle,head.querySelector('[data-set],[data-x]'));
  const host=document.createElement('div');
  host.id='mega-planner';
  head.after(host);
  const outer=document.createElement('style');
  outer.textContent=`
    #mega-dock #cc-panel #mega-view {flex:none;padding:0 10px;height:34px;cursor:pointer;border:1px solid #556381;border-radius:6px;background:#23314a;color:#b5dcff;font:600 14px system-ui}
    #mega-dock #cc-panel #mega-view[aria-expanded=true] {background:#f6c445;color:#171307}
    #mega-dock #cc-panel #mega-planner {display:none}
    #mega-dock #cc-panel[data-planning] > :is(.cc-status,.cc-tabs,.cc-qtop,.cc-dextop,.cc-body,.cc-pop,.cc-tip) {display:none!important}
    #mega-dock #cc-panel[data-planning] > #mega-planner {display:flex;min-height:180px;flex:1;flex-direction:column}
    #mega-dock #cc-panel[data-planning] > .cc-risk:not([hidden]) {order:-1}
  `;
  document.head.append(outer);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    :host{font:14px/1.35 system-ui;color:#eef1f8;background:#0e121c;text-align:left}
    *{box-sizing:border-box}
    nav,.bar,.row{display:flex;align-items:center;gap:6px}
    nav{padding:6px;gap:3px;background:#121726}
    button,select{min-width:0;font:600 13px system-ui;background:#222b40;color:#cddaf1;border:1px solid #34405b;border-radius:6px;padding:6px;min-height:34px;cursor:pointer}
    nav button{flex:auto;padding:4px}
    button[aria-pressed=true]{background:#43371c;color:#ffda70;border-color:#bb943d}
    select{flex:1;font-size:16px;width:100%}
    .bar{padding:4px 8px;justify-content:space-between}
    main{min-height:0;flex:1;overflow:auto;padding:0 9px 9px;touch-action:pan-y}
    .row{padding:8px 0;border-bottom:1px solid #262e44;justify-content:space-between;overflow-wrap:anywhere}
    .row>div{min-width:0}.row button{flex:none}
    small,details,p{display:block;font:12px/1.45 system-ui;color:#b1bfd6;margin:3px 0}
    .value{max-width:46%;text-align:right;color:#97d6ff}
    i{font:700 14px system-ui;color:#f6c445;min-width:26px}
    .ok{color:#81dfaa}.warn{color:#ffd375}summary{padding:7px 0;cursor:pointer}
    a{color:#98d6ff}b{font-weight:650}.grow{flex:1}
    #gap{display:none}
    @media(max-width:1199px){#gap{display:block;font-size:14px;max-width:98px}}
    .checks{display:grid;grid-template-columns:repeat(2,46px);text-align:center;flex:none}
    .checks span{font:700 18px/24px system-ui;color:#8592a8}
    .checks .owned{color:#81dfaa}.checks .shiny{color:#ffda70}
    .bothRanks{color:#ffda70;font-weight:600}
    .copyStats{color:#a8ddff;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
    .copyStar{color:#ffda70}
    .row.tierDone{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:3px 6px}
    .row.tierDone>:not(.completion){opacity:.76}
    .completion{grid-column:1/-1;display:flex;justify-content:center;background:linear-gradient(90deg,transparent,#357858,transparent) center/100% 1px no-repeat}
    .completion strong{border:1px solid #47cc8d;border-radius:5px;background:#103629;color:#8affc1;padding:2px 12px;font:750 11px/15px system-ui;letter-spacing:1.25px}
    .tierDetails{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:1px 7px;justify-content:space-between}
    .tierDetails small{font-size:12px;margin:0}
    i.singleRank{color:#b1bfd6}
    .gemChoice{position:relative;display:block;background:#222b40;border:1px solid #34405b;border-radius:6px;padding:2px 17px 2px 7px;color:#cddaf1;font:600 13px/15px system-ui}
    .gemChoice:after{content:'⌄';position:absolute;right:6px;top:7px;pointer-events:none}
    .gemChoice:focus-within{outline:2px solid #98d6ff}
    .gemChoice select{position:absolute;inset:0;height:100%;opacity:0}
    .tierHead{display:flex;justify-content:space-between;position:sticky;top:0;background:#171f30;color:#cddaf1;font:600 12px/26px system-ui}
    #more{margin-top:6px;width:100%}
    .guide,.guide label,.guide span{display:flex;align-items:center;gap:3px}
    .guide{justify-content:space-between;font:12px system-ui;color:#cddaf1;flex-wrap:wrap;margin:0 9px}
    .guide[hidden]{display:none}
    .guide label{min-height:34px;cursor:pointer;font-weight:600}
    .guide input{width:17px;height:17px;accent-color:#86ceff;margin:0 2px 0 0}
    @media(max-width:355px){nav button{font-size:12px;padding:2px}.row{font-size:13px}}
  </style>
  <nav aria-label="Mega"><button data-tab="candy">Leveling</button><button data-tab="rank">Rank Up</button><button data-tab="shiny">Shiny</button><button data-tab="tiers">Tiers</button></nav>
  <div class="bar"><div class="grow" id="filters"></div><select id="gap" aria-label="Gear Toolbar Spacing">
    <option value="off">Gear Off</option><option value="compact">Compact</option>
    <option value="normal">Gear</option><option value="extra">Extra</option>
  </select><button id="refresh">Refresh</button></div>
  <div class="guide" hidden><label><input id="arrows" type="checkbox">Arrows</label></div>
  <main></main>`;
  const get=q=>root.querySelector(q),main=get('main'),filters=get('#filters');
  const guide=get('.guide'),showArrows=get('#arrows');
  showArrows.checked=arrows.enabled;
  showArrows.onchange=()=>arrows.setEnabled(showArrows.checked);
  for(const [kind,text] of [['level','Train'],['candy','Rare Candy'],['rank','Rank Up']]){
    const item=document.createElement('span');
    item.append(arrows.icon(kind),text);guide.append(item);
  }
  // A manual override also works when Gear requests a desktop user agent.
  const gap=get('#gap'),key='mega-dock-toolbar-v1';
  const ios=/iPhone|iPod|iPad/i.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  gap.value=ios?'normal':'off';
  try{
    const saved=localStorage.getItem(key);
    if(Array.from(gap.options).some(o=>o.value===saved))gap.value=saved;
  }catch{}
  function applyGap(){
    if(gap.value==='off')delete document.body.dataset.gearGap;
    else document.body.dataset.gearGap=gap.value;
  }
  applyGap();
  gap.onchange=()=>{
    applyGap();
    try{localStorage.setItem(key,gap.value)}catch{}
  };
  const prep=new Set();
  let tab='candy',group=0,filter='all',snapshot,limit=25,rows=[];
  const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const who=m=>esc(m.n)+(m.s?' ✦':'');
  const info=m=>'Lv '+m.l+' · '+ranks[m.r]+' · '+m.at;
  const select=(label,options,active)=>'<select aria-label="'+label+'">'+options.map(([v,n])=>
    '<option value="'+v+'" '+(v===active?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';
  function candyRow({m,need,kind,ready,threshold},index){
    const pinned=prep.has(m.key);
    const action=kind==='big'?'≤ '+need+' Big':'Use '+need+' Rare';
    const result=kind==='big'?(ready?'Lv '+threshold+' → Rare':'Train to Lv '+threshold):'Lv 100';
    const status=ready===null?'Check Bag':ready?'Ready':'Short';
    return `<div class="row"><div class="grow"><b>${who(m)}</b><small>${info(m)}</small></div>
      <div class="value"><b>${!ready&&kind==='rare'?need+' Rare':action}</b>
      <small class="${ready?'ok':'warn'}">${status} · ${result}</small></div>
      ${m.key==null?'':`<button data-prep="${index}" aria-label="Prep ${who(m)}" aria-pressed="${pinned}">Prep</button>`}</div>`;
  }
  function check(label,has){
    const status=has?'Yes':snapshot.skipped?'Unknown':'No';
    const mark=has?'✓':snapshot.skipped?'?':'–';
    return `<span role="img" aria-label="${label} · ${status}" class="${has?label.toLowerCase():''}">${mark}</span>`;
  }
  function tierRow(x){
    const m=tab==='rank'?x.ready:x.best;
    const done=tab==='tiers'&&x.done;
    const label=esc(m?m.n:qualifies(x.n).join(' / '));
    const name=label+(m?.s?' <span class="copyStar" role="img" aria-label="Shiny">✦</span>':'');
    const extra=m?`<span class="copyStats">${tierProgress(m,ranks)}</span> · ${esc(m.at)}`:
      x.alternate?'Other Form · '+who(x.alternate):'Missing';
    const action=tab==='rank'?'Next Rank '+ranks[m.r+1]:tab==='shiny'?'Shiny Target':esc(x.label);
    const checks=tab==='tiers'&&snapshot;
    const gameNames=qualifies(x.n);
    const alias=!x.gem&&(gameNames.length>1||gameNames[0]!==x.n);
    const cross=x.gem?'<small class="'+(x.gem.both?'bothRanks':'')+'">'+esc(gemDetail(x.gem))+'</small>':'';
    const details=`<small>${extra}${checks&&!x.tier.startsWith('#')?' · '+action:''}</small>
      ${cross}${alias?'<small>Guide · '+esc(x.n)+'</small>':''}`;
    return `<div class="row${done?' tierDone':''}"><i class="${x.gem&&!x.gem.both?'singleRank':''}">${x.tier}</i>
      <div class="grow"><b>${name}</b>${done?'':details}</div>
      ${checks?'<div class="checks">'+check('Owned',x.owned)+check('Shiny',x.shiny)+'</div>':'<div class="value">'+action+'</div>'}
      ${done?'<div class="completion"><strong>COMPLETE</strong></div><div class="tierDetails">'+details+'</div>':''}</div>`;
  }
  function draw(reset=true){
    if(reset){main.scrollTop=0;limit=25}
    for(const b of root.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
    const candy=tab==='candy',g=lists[group],t=g.t;
    guide.hidden=!candy;
    filters.innerHTML=candy?select('Leveling Filter',[['all','All Pokémon'],['active','Prep & Team'],['rare','Rare Candy'],['big','Exp. Candy Big']],filter):
      select('Tier List',lists.map((v,i)=>[i,v.title]),group);
    if(!candy&&g.pool){
      const label=document.createElement('label');
      label.className='gemChoice';
      const [rarity,activity]=g.title.split(' · ');
      label.append(rarity,document.createElement('br'),activity,filters.firstElementChild);
      filters.append(label);
    }
    if(!snapshot&&tab!=='tiers'){
      main.innerHTML='<p class="warn">List unavailable. Open your game and tap Refresh.</p>';return;
    }
    let top='',notes='';
    if(candy){
      const plan=candyPlan(snapshot,prep);
      rows=plan.filter(x=>filter==='all'||(filter==='active'?x.priority<2:x.kind===filter));
      top=`<small>Rare Candy <b>${snapshot.rare??'?'}</b> · Exp. Candy Big <b>${snapshot.big??'?'}</b> · ${rows.length} to Level</small>`;
      notes='Tap Prep to prioritize a copy for this session. Prep first, then Team, then PC. Each group uses the fewest candies first. Ready reserves a full step in the estimate across all filters. Short means train or collect more. For leveling at Giant Chasm, Unova Chapter 18, destryyy’s Dec 9 plan uses Lv 100 Rank V Dialga with five trainees and Auto Switch Off. No items are spent. Big is an upper estimate to the switch level, ignoring partial XP. Recheck after leveling. Destryyy · Dec 18 · Tracker XP v0.6.331 · 810,000 XP per Big.';
    }else{
      rows=recommendations(compareList(g,snapshot?.mons||[]),tab);
      const credit=esc(guideCredit(t));
      const source=t.link?`<a href="${esc(t.link)}" target="_blank" rel="noreferrer">${credit}</a>`:credit;
      top=`<small>${source} · ${rows.length} listed</small>`;
      notes=g.pool?esc(gemNotes(g)):esc(t.what)+' · '+esc(t.setup)+'. Guide order preserved.';
      notes+=' '+tierCopyNote;
      notes+=' Rank Up shows available Lv 100 copies below V. Check materials in game. Shiny targets are missing recommended forms. Some require evolution or special events. Check availability in game. D and F appear only under Tiers.';
      if(!snapshot)top+='<p>Guide only · Collection unavailable</p>';
    }
    if(snapshot?.skipped)top+='<p class="warn">'+snapshot.skipped+' unreadable. Check missing forms in game.</p>';
    if(tab==='tiers'&&snapshot){
      top+='<div class="tierHead"><span>Tier · Pokémon</span><div class="checks"><b>Owned</b><b>Shiny</b></div></div>';
      notes=tierDoneNote+' Owned includes any matching copy, including shiny. Shiny requires a matching shiny copy. '+notes;
    }
    const empty=candy?'No Pokémon to level in this filter.':tab==='rank'?'No matching Lv 100 Pokémon to rank up.':'No missing shiny targets in this list.';
    main.innerHTML=top+(rows.slice(0,limit).map(candy?candyRow:tierRow).join('')||'<p>'+empty+'</p>')+
      (limit<rows.length?'<button id="more">Show More · '+limit+' of '+rows.length+'</button>':'')+
      '<details><summary>How It Works</summary>'+notes+'</details>';
    if(!snapshot)for(const el of main.querySelectorAll('.row .grow small:first-of-type'))el.remove();
  }
  function refresh(){
    snapshot=null;
    try{snapshot=collection(JSON.parse(localStorage.getItem('gachamon-save-v1')))}catch{}
    draw();
  }
  function close(){
    panel.removeAttribute('data-planning');
    toggle.textContent='Mega';toggle.setAttribute('aria-expanded','false');
    snapshot=null;rows=[];main.replaceChildren();
  }
  toggle.onclick=e=>{
    e.stopPropagation();
    if(panel.hasAttribute('data-planning'))return close();
    panel.setAttribute('data-planning','');
    toggle.textContent='SeaL';toggle.setAttribute('aria-expanded','true');
    refresh();
  };
  head.querySelector('[data-set]')?.addEventListener('click',close);
  root.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.tab){tab=b.dataset.tab;refresh()}
    else if(b.id==='refresh')refresh();
    else if(b.id==='more'){limit+=25;draw(false)}
    else if(b.dataset.prep!=null){
      const key=rows[+b.dataset.prep].m.key;
      if(prep.has(key))prep.delete(key);else prep.add(key);
      draw(false);
    }
  });
  filters.onchange=e=>{
    if(tab==='candy')filter=e.target.value;else group=+e.target.value;
    refresh();
  };
  return close;
}
const stepOf = (m) => (m.l >= 100 ? (m.r < 5 ? 'rank' : '') : m.l >= CANDY_AT[m.r] ? 'candy' : 'level');
const NS = 'http://www.w3.org/2000/svg';
    const UP = 'M4 0h3v1h1v1h1v1h1v1h1v3H8v4H3V7H0V4h1V3h1V2h1V1h1z';
    const UP_IN = 'M5 1h1v1h1v1h1v1h1v1h1v1H7v4H4V6H1V5h1V4h1V3h1V2h1z';
    const TWO = 'M4 0h3v1h1v1h1v1h1v1h1v7H7v-1H4v1H0V4h1V3h1V2h1V1h1z';
    const TWO_IN = 'M5 1h1v1h1v1h1v1h1v1h1v1H8V5H7V4H4v1H3v1H1V5h1V4h1V3h1V2h1zM5 5h1v1h1v1h1v1h1v1h1v1H8V9H7V8H4v1H3v1H1V9h1V8h1V7h1V6h1z';
    const ARROWS = {
      level: ['Keep Leveling', [[UP, '#0b1a12'], [UP_IN, '#ffffff'], ['M5 3h1v1h1v1H6v4H5V5H4V4h1z', '#0b1a12']]],
      candy: ['Ready for Candy', [[UP, '#0b1a12'], [UP_IN, '#5df08f']]],
      rank: ['Ready to Rank Up', [[TWO, '#241a02'], [TWO_IN, '#ffd23e']]],
    };
const draw = (kind, place, size = 14) => {
      const [label, parts] = ARROWS[kind];
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 11 11');
      s.setAttribute('role', 'img');
      s.setAttribute('aria-label', label);
      for (const [d, fill] of parts) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('fill', fill);
        s.append(p);
      }
      Object.assign(s.style, { position: 'absolute', ...place, width: `${size}px`, height: `${size}px`, shapeRendering: 'crispEdges' });
      return s;
    };
// Use each portrait's live level and rank. This also works between saves,
// without matching by species or reading any Pokémon from the PC.
function installArrows(app){
  const key='mega-dock-arrows-v1';
  let enabled=true,frame=0;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  const groups=[
    {id:'team-rail',selector:'.tr-row:not(.tr-left)',lv:'.tr-lv',rail:true},
    {id:'team-slots',selector:'.slot.filled',lv:'.lv',rail:false}
  ];
  function read(box,lv){
    if(box.classList.contains('lv-capped')||!box.querySelector('.sprbox img'))return '';
    const text=box.querySelector(lv)?.textContent.trim()||'';
    const l=Number(/^(?:Lv|Nv)\.?\s*(\d{1,3})(?=\s|$)/i.exec(text)?.[1]);
    const badge=box.querySelector('.rk-n');
    const r=badge?ranks.indexOf(badge.textContent.trim()):0;
    return l>=1&&l<=100&&r>=0?stepOf({l,r}):'';
  }
  function paint({root,selector,lv,rail}){
    if(!root)return;
    // Tracker owns its separate marks layer. Skip the positions already drawn.
    const covered=new Set(Array.from(root.querySelectorAll(':scope > .mega-rail.mega-mark > svg'),
      s=>s.style.top+':'+s.style.left));
    const marks=[];
    for(const box of root.children){
      if(!box.matches(selector))continue;
      const kind=read(box,lv);
      if(!kind||!box.offsetWidth||!box.offsetHeight)continue;
      const top=box.offsetTop+Math.round(box.offsetHeight*(rail ? 0.5 : 0.64))-(rail?3:0);
      const right=box.offsetLeft+box.offsetWidth;
      if(covered.has(top+'px:'+(right-(rail?7:11))+'px'))continue;
      const size=rail?14:box.offsetWidth<130?16:22;
      marks.push([kind,top,right-size/2,size]);
    }
    const old=root.querySelector(':scope > .md-arrows');
    if(!marks.length){old?.remove();return}
    const stamp=marks.join();
    if(old?.dataset.marks===stamp)return;
    const layer=document.createElement('span');
    layer.className='md-arrows';
    layer.dataset.marks=stamp;
    for(const [kind,t,l,size] of marks){
      const icon=draw(kind,{top:t+'px',left:l+'px'},size);
      icon.dataset.arrow=kind;
      layer.append(icon);
    }
    if(old)old.replaceWith(layer);else root.append(layer);
  }
  function schedule(){
    if(enabled&&!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      groups.forEach(paint);
    });
  }
  const resize=new ResizeObserver(schedule);
  const portraits=new MutationObserver(schedule);
  function bind(){
    const roots=groups.map(g=>document.getElementById(g.id));
    if(groups.every((g,i)=>g.root===roots[i]))return;
    portraits.disconnect();resize.disconnect();
    groups.forEach((g,i)=>{
      if(g.root!==roots[i])g.root?.querySelector(':scope > .md-arrows')?.remove();
      g.root=roots[i];
      if(!g.root)return;
      resize.observe(g.root);
      portraits.observe(g.root,{subtree:true,childList:true,characterData:true,attributeFilter:['class']});
    });
    schedule();
  }
  const structure=new MutationObserver(bind);
  function stop(){
    structure.disconnect();portraits.disconnect();resize.disconnect();
    cancelAnimationFrame(frame);frame=0;
    for(const g of groups){
      g.root?.querySelector(':scope > .md-arrows')?.remove();
      g.root=null;
    }
  }
  function start(){
    structure.observe(app,{subtree:true,childList:true});
    bind();
  }
  if(enabled)start();
  return {
    get enabled(){return enabled},
    icon:kind=>draw(kind,{position:'static'}),
    setEnabled(value){
      enabled=value;
      if(enabled)start();else stop();
      try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    },
    destroy:stop
  };
}

  function mount() {
    if (document.getElementById('mega-dock')) return true;
    const app = document.getElementById('app');
    const button = document.getElementById('cc-btn');
    const panel = document.getElementById('cc-panel');
    if (!app || button?.parentElement !== app || panel?.parentElement !== app ||
        !panel.querySelector('.cc-head') || !panel.querySelector('.cc-body')) return false;

    const style = document.createElement('style');
    style.textContent = `
      :where(#team-slots) { position:relative; }
      .md-arrows { position:absolute; inset:0 auto auto 0; width:0; height:0; z-index:6; }
      .md-arrows, .md-arrows * { pointer-events:none !important; user-select:none; }
      #mega-dock {
        grid-column: 1 / -1;
        box-sizing: border-box;
        min-width: 0;
        width: 100%;
        max-width: 640px;
        margin: 0 auto;
        padding: 8px 0;
        isolation: isolate;
      }
      /* Override saved floating coordinates, including the phone sheet's !important insets. */
      #mega-dock > :is(#cc-panel,#cc-btn) {
        position: relative !important;
        inset: auto !important;
        box-sizing: border-box;
        width: 100% !important;
        max-width: 100%;
        z-index: auto !important;
        translate: none !important;
        transition: none !important;
      }
      #mega-dock > #cc-btn {
        display: flex;
        gap: 8px;
        justify-content: center;
        align-items: center;
        height: 44px;
        color: var(--text,#eef1f8);
        font: 600 15px system-ui,sans-serif;
        touch-action: manipulation;
        cursor: pointer;
      }
      #mega-dock > #cc-btn.cc-on::after { top: 8px; right: 10px; }
      #mega-dock[data-open] > #cc-btn { display: none; }
      #mega-dock > #cc-panel {
        height: clamp(360px,58vh,620px) !important;
        height: clamp(360px,58dvh,620px) !important;
        max-height: none !important;
        overflow-y: auto;
        box-shadow: 0 0 0 2px var(--line2);
      }
      #mega-dock #cc-panel :is(.cc-grab,.cc-resize) { display: none; }
      #mega-dock #cc-panel .cc-head { cursor: default; touch-action: pan-y; }
      #mega-dock #cc-panel .cc-body { overscroll-behavior-y: auto; min-height: 120px; }
      #mega-dock #cc-panel .cc-tabs { overflow-x: auto; flex-shrink: 0; }
      @media (max-width:640px) {
        #mega-dock #cc-panel .cc-tabs button { min-width: 36px; }
        #mega-dock #cc-panel .cc-pop { max-width: calc(100% - 16px); }
      }
      /* Gear can paint over the viewport without reporting a smaller height.
         Include the system inset once, keeping the menu, flyouts and content aligned. */
      @media (max-width:1199px) {
        body[data-gear-gap="compact"] { --md-bottom:72px; --md-land:60px; }
        body[data-gear-gap="normal"] { --md-bottom:104px; --md-land:88px; }
        body[data-gear-gap="extra"] { --md-bottom:128px; --md-land:112px; }
        body[data-gear-gap] { --md-top:max(24px,env(safe-area-inset-top,0px)); }
        body[data-gear-gap] #mega-dock { padding-top:calc(8px + var(--md-top)); }
        body[data-gear-gap] #app > .topbar { top:var(--md-top); }
        body[data-gear-gap] #app { scroll-margin-top:var(--md-top); }
      }
      @media (max-width:1199px) and (orientation:landscape) {
        body[data-gear-gap] { --md-top:max(var(--md-land),env(safe-area-inset-top,0px)); }
      }
      @media (max-width:640px) {
        body[data-gear-gap] { --md-safe:max(var(--md-bottom),env(safe-area-inset-bottom,0px)); }
        body[data-gear-gap] #app .side-nav { padding-bottom:calc(4px + var(--md-safe)); }
        body[data-gear-gap] #app .nav-grp-in { bottom:calc(var(--nav-h,66px) + 6px + var(--md-safe)); }
        body[data-gear-gap] #app > main { padding-bottom:calc(var(--nav-h,66px) + var(--s4,16px) + var(--md-safe)); }
      }
      @media (min-width:1200px) {
        body[data-mega-space] {
          --mega-column: clamp(384px,30vw,456px);
          margin-right: var(--mega-column) !important;
        }
        body[data-mega-space="closed"] { --mega-column: 68px; }
        body[data-mega-space] #mega-dock {
          position: fixed;
          inset: 0 0 auto auto;
          width: var(--mega-column);
          padding: 10px;
          margin: 0;
          z-index: 39;
        }
        #mega-dock > #cc-panel {
          height: calc(100vh - 20px) !important;
          height: calc(100dvh - 20px) !important;
        }
        #mega-dock > #cc-btn span { display: none; }
      }
    `;
    document.head.append(style);
    // Fail closed if styles are unavailable. Leave SeaL in its original place.
    if (!style.sheet) { style.remove(); return true; }
    const dock = document.createElement('div');
    dock.id = 'mega-dock';
    dock.setAttribute('role','region');
    dock.setAttribute('aria-label','PokeCatch Tools');
    const label = document.createElement('span');
    label.textContent = 'PokeCatch Tools';
    button.append(label);
    app.prepend(dock);
    dock.append(button, panel);
    const arrows = installArrows(app);
    const closeMega = installPlanner(panel,arrows);
    const update = () => {
      const open = panel.classList.contains('cc-open');
      if (!open) closeMega();
      dock.toggleAttribute('data-open', open);
      document.body.dataset.megaSpace = open ? 'open' : 'closed';
    };
    update();
    const state = new MutationObserver(update);
    state.observe(panel, { attributes: true, attributeFilter: ['class'] });
    // Ignore drag starts without interfering with click, keyboard or panel controls.
    dock.addEventListener('pointerdown', e => {
      if (button.contains(e.target) ||
          (e.target.closest('.cc-head') && !e.target.closest('button'))) e.stopPropagation();
    }, true);
    const cleanup = new MutationObserver(() => {
      if (dock.isConnected && dock.contains(button) && dock.contains(panel)) return;
      closeMega();
      arrows.destroy();
      cleanup.disconnect();
      state.disconnect();
      delete document.body.dataset.megaSpace;
      delete document.body.dataset.gearGap;
      label.remove();
      style.remove();
      if (dock.isConnected) dock.replaceWith(...dock.children);
    });
    for (const node of [dock,app,app.parentElement]) cleanup.observe(node,{childList:true});
    return true;
  }
  if (!mount()) {
    const pending = new MutationObserver(() => { if (mount()) pending.disconnect(); });
    pending.observe(document.body,{childList:true,subtree:true});
    setTimeout(() => pending.disconnect(),60000);
  }
})();

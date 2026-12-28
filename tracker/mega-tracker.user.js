// ==UserScript==
// @name         Mega Tracker
// @description  Reads your own Pokemon list (name, shiny, level, rank, place), the Auto switch setting and two candy counts from this phone's saved game, notes who went to the Underground today and the floor a finished run reached, and draws borders and arrows on portraits for the plan you picked. It never plays. Nothing leaves the phone.
// @version      1.3.2
// @updateURL    https://murillo0211.github.io/mega-remote/tracker/mega-tracker.user.js
// @downloadURL  https://murillo0211.github.io/mega-remote/tracker/mega-tracker.user.js
// @match        https://pokecatch-online.app/*
// @match        https://murillo0211.github.io/mega-remote/tracker/*
// @inject-into  content
// @run-at       document-idle
// @noframes
// @grant        GM.setValue
// @grant        GM.getValue
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

// What this script never does: press anything, write to the game's save, send anything over the
// network, run code inside the game page, read any other stored key, or look at a result ahead of time.
// The only thing it adds to the game page is drawing: borders and arrows that taps go straight through.
(async () => {
  'use strict';
  if (window.top !== window.self) return;
  const trackerPage = location.hostname === 'murillo0211.github.io' && location.pathname.startsWith('/mega-remote/tracker/');
  if (!trackerPage && location.hostname !== 'pokecatch-online.app') return;
  if (document.readyState === 'loading') {
    await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  // Some iOS managers only expose the original Tampermonkey functions.
  // Keep reads and writes on one backend, even when both APIs are present.
  const modern = typeof GM !== 'undefined' && typeof GM?.getValue === 'function' && typeof GM?.setValue === 'function';
  const legacy = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  if (!modern && !legacy) {
    if (trackerPage) {
      const warning = document.createElement('div');
      warning.className = 'card need';
      warning.textContent = 'Script Storage Unavailable · Check Userscript Permissions';
      const app = document.querySelector('.app');
      if (app) app.prepend(warning);
    }
    return;
  }
  const getShared = async (key, fallback) => modern ? GM.getValue(key, fallback) : GM_getValue(key, fallback);
  const setShared = async (key, value) => modern ? GM.setValue(key, value) : GM_setValue(key, value);
  const SAVE = 'gachamon-save-v1';
  const LIST = 'pokemon-list';
  const MINE = 'mega-tracker-mine';
  const WENT = 'underground-today';
  const RUNS = 'underground-runs';

  const VERSION = '1.3.2';
  // Some managers ignore the default or return an empty string for a missing key.
  async function stored(key) {
    const value = await getShared(key, '');
    if (value == null || value === '' || value === 'undefined') return null;
    return typeof value === 'string' ? JSON.parse(value) : value;
  }
  async function history() {
    const rows = (await stored(RUNS)) ?? [];
    if (!Array.isArray(rows) || rows.some(row => !Array.isArray(row?.mons) ||
      row.mons.length !== 3 || !row.mons.every(Array.isArray))) throw Error('Invalid run history');
    return rows;
  }

  // Every Pokemon name in the game, by the game's own number.
  const NAMES = new Map("1:Bulbasaur|2:Ivysaur|3:Venusaur|4:Charmander|5:Charmeleon|6:Charizard|7:Squirtle|8:Wartortle|9:Blastoise|10:Caterpie|11:Metapod|12:Butterfree|13:Weedle|14:Kakuna|15:Beedrill|16:Pidgey|17:Pidgeotto|18:Pidgeot|19:Rattata|20:Raticate|21:Spearow|22:Fearow|23:Ekans|24:Arbok|25:Pikachu|26:Raichu|27:Sandshrew|28:Sandslash|29:Nidoran♀|30:Nidorina|31:Nidoqueen|32:Nidoran♂|33:Nidorino|34:Nidoking|35:Clefairy|36:Clefable|37:Vulpix|38:Ninetales|39:Jigglypuff|40:Wigglytuff|41:Zubat|42:Golbat|43:Oddish|44:Gloom|45:Vileplume|46:Paras|47:Parasect|48:Venonat|49:Venomoth|50:Diglett|51:Dugtrio|52:Meowth|53:Persian|54:Psyduck|55:Golduck|56:Mankey|57:Primeape|58:Growlithe|59:Arcanine|60:Poliwag|61:Poliwhirl|62:Poliwrath|63:Abra|64:Kadabra|65:Alakazam|66:Machop|67:Machoke|68:Machamp|69:Bellsprout|70:Weepinbell|71:Victreebel|72:Tentacool|73:Tentacruel|74:Geodude|75:Graveler|76:Golem|77:Ponyta|78:Rapidash|79:Slowpoke|80:Slowbro|81:Magnemite|82:Magneton|83:Farfetch’d|84:Doduo|85:Dodrio|86:Seel|87:Dewgong|88:Grimer|89:Muk|90:Shellder|91:Cloyster|92:Gastly|93:Haunter|94:Gengar|95:Onix|96:Drowzee|97:Hypno|98:Krabby|99:Kingler|100:Voltorb|101:Electrode|102:Exeggcute|103:Exeggutor|104:Cubone|105:Marowak|106:Hitmonlee|107:Hitmonchan|108:Lickitung|109:Koffing|110:Weezing|111:Rhyhorn|112:Rhydon|113:Chansey|114:Tangela|115:Kangaskhan|116:Horsea|117:Seadra|118:Goldeen|119:Seaking|120:Staryu|121:Starmie|122:Mr. Mime|123:Scyther|124:Jynx|125:Electabuzz|126:Magmar|127:Pinsir|128:Tauros|129:Magikarp|130:Gyarados|131:Lapras|132:Ditto|133:Eevee|134:Vaporeon|135:Jolteon|136:Flareon|137:Porygon|138:Omanyte|139:Omastar|140:Kabuto|141:Kabutops|142:Aerodactyl|143:Snorlax|144:Articuno|145:Zapdos|146:Moltres|147:Dratini|148:Dragonair|149:Dragonite|150:Mewtwo|151:Mew|152:Chikorita|153:Bayleef|154:Meganium|155:Cyndaquil|156:Quilava|157:Typhlosion|158:Totodile|159:Croconaw|160:Feraligatr|161:Sentret|162:Furret|163:Hoothoot|164:Noctowl|165:Ledyba|166:Ledian|167:Spinarak|168:Ariados|169:Crobat|170:Chinchou|171:Lanturn|172:Pichu|173:Cleffa|174:Igglybuff|175:Togepi|176:Togetic|177:Natu|178:Xatu|179:Mareep|180:Flaaffy|181:Ampharos|182:Bellossom|183:Marill|184:Azumarill|185:Sudowoodo|186:Politoed|187:Hoppip|188:Skiploom|189:Jumpluff|190:Aipom|191:Sunkern|192:Sunflora|193:Yanma|194:Wooper|195:Quagsire|196:Espeon|197:Umbreon|198:Murkrow|199:Slowking|200:Misdreavus|201:Unown A|202:Wobbuffet|203:Girafarig|204:Pineco|205:Forretress|206:Dunsparce|207:Gligar|208:Steelix|209:Snubbull|210:Granbull|211:Qwilfish|212:Scizor|213:Shuckle|214:Heracross|215:Sneasel|216:Teddiursa|217:Ursaring|218:Slugma|219:Magcargo|220:Swinub|221:Piloswine|222:Corsola|223:Remoraid|224:Octillery|225:Delibird|226:Mantine|227:Skarmory|228:Houndour|229:Houndoom|230:Kingdra|231:Phanpy|232:Donphan|233:Porygon2|234:Stantler|235:Smeargle|236:Tyrogue|237:Hitmontop|238:Smoochum|239:Elekid|240:Magby|241:Miltank|242:Blissey|243:Raikou|244:Entei|245:Suicune|246:Larvitar|247:Pupitar|248:Tyranitar|249:Lugia|250:Ho-Oh|251:Celebi|252:Treecko|253:Grovyle|254:Sceptile|255:Torchic|256:Combusken|257:Blaziken|258:Mudkip|259:Marshtomp|260:Swampert|261:Poochyena|262:Mightyena|263:Zigzagoon|264:Linoone|265:Wurmple|266:Silcoon|267:Beautifly|268:Cascoon|269:Dustox|270:Lotad|271:Lombre|272:Ludicolo|273:Seedot|274:Nuzleaf|275:Shiftry|276:Taillow|277:Swellow|278:Wingull|279:Pelipper|280:Ralts|281:Kirlia|282:Gardevoir|283:Surskit|284:Masquerain|285:Shroomish|286:Breloom|287:Slakoth|288:Vigoroth|289:Slaking|290:Nincada|291:Ninjask|292:Shedinja|293:Whismur|294:Loudred|295:Exploud|296:Makuhita|297:Hariyama|298:Azurill|299:Nosepass|300:Skitty|301:Delcatty|302:Sableye|303:Mawile|304:Aron|305:Lairon|306:Aggron|307:Meditite|308:Medicham|309:Electrike|310:Manectric|311:Plusle|312:Minun|313:Volbeat|314:Illumise|315:Roselia|316:Gulpin|317:Swalot|318:Carvanha|319:Sharpedo|320:Wailmer|321:Wailord|322:Numel|323:Camerupt|324:Torkoal|325:Spoink|326:Grumpig|327:Spinda|328:Trapinch|329:Vibrava|330:Flygon|331:Cacnea|332:Cacturne|333:Swablu|334:Altaria|335:Zangoose|336:Seviper|337:Lunatone|338:Solrock|339:Barboach|340:Whiscash|341:Corphish|342:Crawdaunt|343:Baltoy|344:Claydol|345:Lileep|346:Cradily|347:Anorith|348:Armaldo|349:Feebas|350:Milotic|351:Castform|352:Kecleon|353:Shuppet|354:Banette|355:Duskull|356:Dusclops|357:Tropius|358:Chimecho|359:Absol|360:Wynaut|361:Snorunt|362:Glalie|363:Spheal|364:Sealeo|365:Walrein|366:Clamperl|367:Huntail|368:Gorebyss|369:Relicanth|370:Luvdisc|371:Bagon|372:Shelgon|373:Salamence|374:Beldum|375:Metang|376:Metagross|377:Regirock|378:Regice|379:Registeel|380:Latias|381:Latios|382:Kyogre|383:Groudon|384:Rayquaza|385:Jirachi|386:Deoxys|387:Turtwig|388:Grotle|389:Torterra|390:Chimchar|391:Monferno|392:Infernape|393:Piplup|394:Prinplup|395:Empoleon|396:Starly|397:Staravia|398:Staraptor|399:Bidoof|400:Bibarel|401:Kricketot|402:Kricketune|403:Shinx|404:Luxio|405:Luxray|406:Budew|407:Roserade|408:Cranidos|409:Rampardos|410:Shieldon|411:Bastiodon|412:Burmy|413:Wormadam|414:Mothim|415:Combee|416:Vespiquen|417:Pachirisu|418:Buizel|419:Floatzel|420:Cherubi|421:Cherrim|422:Shellos|423:Gastrodon|424:Ambipom|425:Drifloon|426:Drifblim|427:Buneary|428:Lopunny|429:Mismagius|430:Honchkrow|431:Glameow|432:Purugly|433:Chingling|434:Stunky|435:Skuntank|436:Bronzor|437:Bronzong|438:Bonsly|439:Mime Jr.|440:Happiny|441:Chatot|442:Spiritomb|443:Gible|444:Gabite|445:Garchomp|446:Munchlax|447:Riolu|448:Lucario|449:Hippopotas|450:Hippowdon|451:Skorupi|452:Drapion|453:Croagunk|454:Toxicroak|455:Carnivine|456:Finneon|457:Lumineon|458:Mantyke|459:Snover|460:Abomasnow|461:Weavile|462:Magnezone|463:Lickilicky|464:Rhyperior|465:Tangrowth|466:Electivire|467:Magmortar|468:Togekiss|469:Yanmega|470:Leafeon|471:Glaceon|472:Gliscor|473:Mamoswine|474:Porygon-Z|475:Gallade|476:Probopass|477:Dusknoir|478:Froslass|479:Rotom|480:Uxie|481:Mesprit|482:Azelf|483:Dialga|484:Palkia|485:Heatran|486:Regigigas|487:Giratina|488:Cresselia|489:Phione|490:Manaphy|491:Darkrai|492:Shaymin|493:Arceus|494:Victini|495:Snivy|496:Servine|497:Serperior|498:Tepig|499:Pignite|500:Emboar|501:Oshawott|502:Dewott|503:Samurott|504:Patrat|505:Watchog|506:Lillipup|507:Herdier|508:Stoutland|509:Purrloin|510:Liepard|511:Pansage|512:Simisage|513:Pansear|514:Simisear|515:Panpour|516:Simipour|517:Munna|518:Musharna|519:Pidove|520:Tranquill|521:Unfezant|522:Blitzle|523:Zebstrika|524:Roggenrola|525:Boldore|526:Gigalith|527:Woobat|528:Swoobat|529:Drilbur|530:Excadrill|531:Audino|532:Timburr|533:Gurdurr|534:Conkeldurr|535:Tympole|536:Palpitoad|537:Seismitoad|538:Throh|539:Sawk|540:Sewaddle|541:Swadloon|542:Leavanny|543:Venipede|544:Whirlipede|545:Scolipede|546:Cottonee|547:Whimsicott|548:Petilil|549:Lilligant|550:Basculin|551:Sandile|552:Krokorok|553:Krookodile|554:Darumaka|555:Darmanitan|556:Maractus|557:Dwebble|558:Crustle|559:Scraggy|560:Scrafty|561:Sigilyph|562:Yamask|563:Cofagrigus|564:Tirtouga|565:Carracosta|566:Archen|567:Archeops|568:Trubbish|569:Garbodor|570:Zorua|571:Zoroark|572:Minccino|573:Cinccino|574:Gothita|575:Gothorita|576:Gothitelle|577:Solosis|578:Duosion|579:Reuniclus|580:Ducklett|581:Swanna|582:Vanillite|583:Vanillish|584:Vanilluxe|585:Deerling|586:Sawsbuck|587:Emolga|588:Karrablast|589:Escavalier|590:Foongus|591:Amoonguss|592:Frillish|593:Jellicent|594:Alomomola|595:Joltik|596:Galvantula|597:Ferroseed|598:Ferrothorn|599:Klink|600:Klang|601:Klinklang|602:Tynamo|603:Eelektrik|604:Eelektross|605:Elgyem|606:Beheeyem|607:Litwick|608:Lampent|609:Chandelure|610:Axew|611:Fraxure|612:Haxorus|613:Cubchoo|614:Beartic|615:Cryogonal|616:Shelmet|617:Accelgor|618:Stunfisk|619:Mienfoo|620:Mienshao|621:Druddigon|622:Golett|623:Golurk|624:Pawniard|625:Bisharp|626:Bouffalant|627:Rufflet|628:Braviary|629:Vullaby|630:Mandibuzz|631:Heatmor|632:Durant|633:Deino|634:Zweilous|635:Hydreigon|636:Larvesta|637:Volcarona|638:Cobalion|639:Terrakion|640:Virizion|641:Tornadus|642:Thundurus|643:Reshiram|644:Zekrom|645:Landorus|646:Kyurem|647:Keldeo|648:Meloetta|649:Genesect|650:Chespin|651:Quilladin|652:Chesnaught|653:Fennekin|654:Braixen|655:Delphox|656:Froakie|657:Frogadier|658:Greninja|659:Bunnelby|660:Diggersby|661:Fletchling|662:Fletchinder|663:Talonflame|664:Scatterbug|665:Spewpa|666:Vivillon|667:Litleo|668:Pyroar|669:Flabébé|670:Floette|671:Florges|672:Skiddo|673:Gogoat|674:Pancham|675:Pangoro|676:Furfrou|677:Espurr|678:Meowstic|679:Honedge|680:Doublade|681:Aegislash|682:Spritzee|683:Aromatisse|684:Swirlix|685:Slurpuff|686:Inkay|687:Malamar|688:Binacle|689:Barbaracle|690:Skrelp|691:Dragalge|692:Clauncher|693:Clawitzer|694:Helioptile|695:Heliolisk|696:Tyrunt|697:Tyrantrum|698:Amaura|699:Aurorus|700:Sylveon|701:Hawlucha|702:Dedenne|703:Carbink|704:Goomy|705:Sliggoo|706:Goodra|707:Klefki|708:Phantump|709:Trevenant|710:Pumpkaboo|711:Gourgeist|712:Bergmite|713:Avalugg|714:Noibat|715:Noivern|716:Xerneas|717:Yveltal|718:Zygarde|719:Diancie|720:Hoopa|721:Volcanion|17201:Pichu (Spiky-eared)|20101:Unown B|20102:Unown C|20103:Unown D|20104:Unown E|20105:Unown F|20106:Unown G|20107:Unown H|20108:Unown I|20109:Unown J|20110:Unown K|20111:Unown L|20112:Unown M|20113:Unown N|20114:Unown O|20115:Unown P|20116:Unown Q|20117:Unown R|20118:Unown S|20119:Unown T|20120:Unown U|20121:Unown V|20122:Unown W|20123:Unown X|20124:Unown Y|20125:Unown Z|20126:Unown !|20127:Unown ?|35101:Castform (Sunny Form)|35102:Castform (Rainy Form)|35103:Castform (Snowy Form)|38601:Deoxys (Attack Forme)|38602:Deoxys (Defense Forme)|38603:Deoxys (Speed Forme)|41201:Burmy (Sandy Cloak)|41202:Burmy (Trash Cloak)|41301:Wormadam (Sandy Cloak)|41302:Wormadam (Trash Cloak)|42101:Cherrim (Sunshine Form)|42201:Shellos (East Sea)|42301:Gastrodon (East Sea)|47901:Rotom (Heat Form)|47902:Rotom (Wash Form)|47903:Rotom (Frost Form)|47904:Rotom (Fan Form)|47905:Rotom (Mow Form)|48701:Giratina (Origin Forme)|49201:Shaymin (Sky Forme)|49301:Arceus (Fire)|49302:Arceus (Water)|49303:Arceus (Grass)|49304:Arceus (Electric)|49305:Arceus (Ice)|49306:Arceus (Fighting)|49307:Arceus (Poison)|49308:Arceus (Ground)|49309:Arceus (Flying)|49310:Arceus (Psychic)|49311:Arceus (Bug)|49312:Arceus (Rock)|49313:Arceus (Ghost)|49314:Arceus (Dragon)|49315:Arceus (Dark)|49316:Arceus (Steel)|49317:Arceus (Fairy)|52101:Unfezant (Female)|55001:Basculin (Blue-Striped Form)|55501:Darmanitan (Zen Mode)|58501:Deerling (Summer Form)|58502:Deerling (Autumn Form)|58503:Deerling (Winter Form)|58601:Sawsbuck (Summer Form)|58602:Sawsbuck (Autumn Form)|58603:Sawsbuck (Winter Form)|59201:Frillish (Female)|59301:Jellicent (Female)|64101:Tornadus (Therian Forme)|64201:Thundurus (Therian Forme)|64501:Landorus (Therian Forme)|64601:Black Kyurem|64602:White Kyurem|64801:Meloetta (Pirouette Forme)|64901:Genesect (Douse Drive)|64902:Genesect (Shock Drive)|64903:Genesect (Burn Drive)|64904:Genesect (Chill Drive)|66601:Vivillon (Archipelago Pattern)|66602:Vivillon (Continental Pattern)|66603:Vivillon (Elegant Pattern)|66604:Vivillon (Fancy Pattern)|66605:Vivillon (Garden Pattern)|66606:Vivillon (High Plains Pattern)|66607:Vivillon (Icy Snow Pattern)|66608:Vivillon (Jungle Pattern)|66609:Vivillon (Marine Pattern)|66610:Vivillon (Modern Pattern)|66611:Vivillon (Monsoon Pattern)|66612:Vivillon (Ocean Pattern)|66613:Vivillon (Poké Ball Pattern)|66614:Vivillon (Polar Pattern)|66615:Vivillon (River Pattern)|66616:Vivillon (Sandstorm Pattern)|66617:Vivillon (Savanna Pattern)|66618:Vivillon (Sun Pattern)|66619:Vivillon (Tundra Pattern)|66801:Pyroar (Female)|66901:Flabébé (Yellow Flower)|66902:Flabébé (Orange Flower)|66903:Flabébé (Blue Flower)|66904:Flabébé (White Flower)|67001:Floette (Yellow Flower)|67002:Floette (Orange Flower)|67003:Floette (Blue Flower)|67004:Floette (White Flower)|67101:Florges (Yellow Flower)|67102:Florges (Orange Flower)|67103:Florges (Blue Flower)|67104:Florges (White Flower)|67601:Furfrou (Heart Trim)|67602:Furfrou (Star Trim)|67603:Furfrou (Diamond Trim)|67604:Furfrou (Debutante Trim)|67605:Furfrou (Matron Trim)|67606:Furfrou (Dandy Trim)|67607:Furfrou (La Reine Trim)|67608:Furfrou (Kabuki Trim)|67609:Furfrou (Pharaoh Trim)|67801:Meowstic (Female)|68101:Aegislash (Blade Forme)|70031:Mega Venusaur|70061:Mega Charizard X|70062:Mega Charizard Y|70091:Mega Blastoise|70151:Mega Beedrill|70181:Mega Pidgeot|70651:Mega Alakazam|70801:Mega Slowbro|70941:Mega Gengar|71001:Pumpkaboo (Small Size)|71002:Pumpkaboo (Large Size)|71003:Pumpkaboo (Super Size)|71101:Gourgeist (Small Size)|71102:Gourgeist (Large Size)|71103:Gourgeist (Super Size)|71151:Mega Kangaskhan|71271:Mega Pinsir|71301:Mega Gyarados|71421:Mega Aerodactyl|71501:Mega Mewtwo X|71502:Mega Mewtwo Y|71811:Mega Ampharos|72001:Hoopa Unbound|72081:Mega Steelix|72121:Mega Scizor|72141:Mega Heracross|72291:Mega Houndoom|72481:Mega Tyranitar|72541:Mega Sceptile|72571:Mega Blaziken|72601:Mega Swampert|72821:Mega Gardevoir|73021:Mega Sableye|73031:Mega Mawile|73061:Mega Aggron|73081:Mega Medicham|73101:Mega Manectric|73191:Mega Sharpedo|73231:Mega Camerupt|73341:Mega Altaria|73541:Mega Banette|73591:Mega Absol|73621:Mega Glalie|73731:Mega Salamence|73761:Mega Metagross|73801:Mega Latias|73811:Mega Latios|73821:Primal Kyogre|73831:Primal Groudon|73841:Mega Rayquaza|74281:Mega Lopunny|74451:Mega Garchomp|74481:Mega Lucario|74601:Mega Abomasnow|74751:Mega Gallade|75311:Mega Audino|77191:Mega Diancie|90025:Pikachu|90125:Holiday Pikachu|90225:Pikachu Illustrator".split('|').map((x) => {
    const i = x.indexOf(':');
    return [x.slice(0, i), x.slice(i + 1)];
  }));

  if (trackerPage) page();
  else game();

  // ---------- Game tab: reads the list, draws the marks ----------

  // The game stores its save as plain JSON, or in its own short form (fmt 2) when space is tight.
  // In the short form a Pokemon is [uid, number, level, xp, region, caught at, time, {the rest}].
  function monsOf(save) {
    if (Array.isArray(save.mons)) return save.mons;
    if (save.fmt === 2 && Array.isArray(save.mz?.m)) {
      return save.mz.m.map((m) => (Array.isArray(m) ? { uid: m[0], id: m[1], level: m[2], ...m[7] } : m));
    }
    return null;
  }

  // Keeps five fields only: name, shiny, level, rank, place. Plus one setting (is Auto switch on)
  // and two bag counts: Rare Candy and Exp. Candy Big.
  function readList(save) {
    const mons = save && monsOf(save);
    if (!mons) return { error: 'format' };
    const team = new Set(save.team || []);
    const list = [];
    const seen = new Set();
    const add = (m, place) => {
      if (!m || !m.id || m.lent || seen.has(m.uid)) return; // lent = borrowed from a friend
      if (m.uid) seen.add(m.uid);
      list.push([NAMES.get(String(m.id)) || 'No. ' + m.id, !!m.shiny, m.level || 0, m.rank || 0, place]);
    };
    for (const o of [save.tradeOut, ...(save.worldOuts || []), ...(save.mktOut || [])]) add(o?.mon, 'Out on Trade');
    for (const o of save.pension?.mons || []) add(o?.mon, 'Day Care');
    for (const s of save.under?.slots || []) for (const m of s?.mons || []) add(m, 'Underground');
    for (const m of mons) add(m, team.has(m?.uid) ? 'Team' : 'PC');
    return {
      list,
      auto: save.autoSwitch !== false, // the game counts a missing setting as on
      candy: { rare: save.items?.['rare-candy'] || 0, big: save.items?.['exp-candy-big'] || 0 },
    };
  }

  // Who went to the Underground today. A Pokemon counts when its place turns to Underground, and stays
  // counted after it comes back, until the game's day ends (midnight in Paris).
  // { day, n: { "name|shiny": how many went }, out: the same for those away at the last read }
  const dayNow = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  function wentNow(old, list) {
    const day = dayNow();
    const out = {};
    for (const [n, s, , , place] of list) if (place === 'Underground') out[n + (s ? '|shiny' : '')] = (out[n + (s ? '|shiny' : '')] || 0) + 1;
    const n = old?.day === day ? { ...old.n } : {};
    for (const k of Object.keys(out)) {
      const left = out[k] - (old?.out[k] || 0);
      if (left > 0) n[k] = (n[k] || 0) + left;
    }
    return { day, n, out };
  }

  function game() {
    let last = null;
    let went = null;
    let runs = null; // [{ at, area, floor, from, mons: [[name, shiny, rank]] }], newest last
    // The game keeps showing a finished run until its loot is taken, so the same one is kept once.
    const finished = async (run) => {
      try {
        runs ||= await history();
        const same = (r) => JSON.stringify([r.area, r.floor, r.from, r.mons]) === JSON.stringify([run.area, run.floor, run.from, run.mons]);
        if (runs.some((r) => run.at - r.at < 1728e5 && same(r))) return;
        const next = [...runs, run].slice(-400);
        await setShared(RUNS, JSON.stringify(next));
        runs = next;
        last = null;
        read();
      } catch { /* it is still on screen for the next try */ }
    };
    // The game's own clock mark in the Underground picker, for anyone who left before the script saw it.
    const clocked = (seen) => {
      if (went?.day !== dayNow()) return;
      let more = false;
      for (const [k, home] of Object.entries(seen)) {
        const all = home + (went.out[k] || 0);
        if (all > (went.n[k] || 0)) { went.n[k] = all; more = true; }
      }
      if (more) { last = null; read(); }
    };
    const read = async () => {
      let out, text;
      let stage = 'access';
      try {
        text = localStorage.getItem(SAVE);
        if (text !== null && text === last && went?.day === dayNow()) return;
        stage = 'parse';
        const save = text === null ? null : JSON.parse(text);
        stage = 'fields';
        out = text === null ? { error: 'empty', issue: 'empty' } : readList(save);
        if (out.error === 'format') out.issue = 'format';
      } catch {
        out = { error: 'unreadable', issue: stage };
      }
      // Never discard a readable collection because optional Underground data failed.
      if (out.list) {
        try {
          const old = went ?? await stored(WENT);
          if (old != null && (typeof old.day !== 'string' || !old.n || !old.out)) throw Error('Invalid daily record');
          went = wentNow(old, out.list);
          out.used = { day: went.day, n: went.n };
          await setShared(WENT, JSON.stringify(went));
        } catch { out.issue = 'daily'; }
        try {
          runs ||= await history();
          out.runs = runs;
        } catch { out.issue ||= 'history'; }
      }
      try {
        await setShared(LIST, JSON.stringify({ at: Date.now(), version: VERSION, ...out }));
        last = out.issue ? null : text;
      } catch {
        last = null; // storage was not ready, so try again next time
      }
    };
    // Draws the plan picked on the tracker page, once there is one.
    let marks = null;
    let drawn = null;
    const mark = async () => {
      try {
        const [mine, list] = await Promise.all([stored(MINE), stored(LIST)]);
        const plan = mine?.marks || null;
        const mons = list?.list || [];
        const key = JSON.stringify([plan, mons]);
        if (key === drawn || (!plan && !marks)) return;
        marks ||= showMarks(NAMES, clocked, finished);
        marks(plan, mons);
        drawn = key;
      } catch { /* the list still works without the marks */ }
    };
    const round = () => read().then(mark);
    round();
    addEventListener('pageshow', (event) => { if (event.persisted) round(); });
    setInterval(round, 30000);
    setInterval(() => { if (!document.hidden) mark(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) read(); else round(); });
  }

  // ---------- Marks on the portraits ----------

  // Marks on the game's portraits: a border for the plan picked in the tracker, and an arrow that says
  // what a Pokemon is ready for. It reads only what the portrait already shows (which Pokemon, level,
  // rank). It presses nothing and changes no game data, and taps go straight through to the game.
  function showMarks(names, clocked, finished) {
    const CANDY_AT = [97, 90, 84, 78, 72, 66]; // destryyy's guide, Dec 18; index = rank
    const RANKS = ['', 'I', 'II', 'III', 'IV', 'V'];
    const BORDER = { prep: '#4cc3ff', carrier: '#4be38a', trainee: '#ff4d5e' };
    // Portraits that can get a border, and where each one writes its level.
    const SPOTS = [
      ['.tr-row', '.tr-lv'],               // the team beside the battle, with arrows
      ['.team-mini .slot.filled', '.lv'],  // the small team row above the PC
      ['.team-slots .slot.filled', '.lv'], // the Team screen, with arrows
      ['.pc-cell', '.lvl'],                // the PC, and the window where you pick a team
    ];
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
    let plan = null; // { mons: [{ n, s, as }], rest: border for everyone else on the team, ug: { area: mons } }
    let best = new Map(); // your strongest copy of each Pokemon: "name|shiny" -> [level, rank]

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

    const read = (box, lv) => {
      const img = box.querySelector('.sprbox img');
      const text = box.querySelector(lv)?.textContent || '';
      return {
        n: names.get(img?.dataset.id || ''),
        s: /\/shiny\//.test(img?.getAttribute('src') || ''),
        l: Number(/Lv\.?\s*(\d+)/.exec(text.trim())?.[1] || 0), // 0 when the game shows something else there
        r: Math.max(0, RANKS.indexOf((box.querySelector('.rk-n')?.textContent || '').trim())),
      };
    };

    // Everyone else on the team, unless already maxed.
    const rest = (m) => (m.l >= 100 && m.r >= 5 ? '' : plan?.rest || '');

    // What a Pokemon is ready for. The carrier gets no arrow.
    const ready = (as, m) => {
      if (as === 'carrier' || !m.l) return '';
      if (m.l < 100) return m.l >= CANDY_AT[m.r] ? 'candy' : as === 'prep' ? 'level' : '';
      return m.r < 5 ? 'rank' : '';
    };

    const markAll = ([sel, lv]) => {
      const boxes = [...document.querySelectorAll(sel)].map((b) => ({ b, m: read(b, lv) }));
      const team = sel !== '.pc-cell';
      const role = new Map();
      // Picking an Underground team: the area is the name the game writes on that window.
      const area = team ? '' : document.querySelector('#evt-pick-head .ug-theme')?.textContent.trim();
      // Picking a raid team: the boss is the name in that window's title. The longest match wins (Latias, Mega Latias).
      if (area) {
        const seen = {};
        for (const { b, m } of boxes) {
          // Other locks there say something else ("Factory", "Team 2"); the clock always starts with a number.
          if (m.n && b.classList.contains('evt-lock') && /^\d/.test(b.querySelector('.evt-cd')?.textContent.trim() || '')) {
            const k = m.n + (m.s ? '|shiny' : '');
            seen[k] = (seen[k] || 0) + 1;
          }
        }
        clocked(seen);
      }
      const title = team ? '' : document.querySelector('#evt-pick.open #evt-pick-head h2')?.textContent.trim() || '';
      const boss = Object.keys(plan?.raid || {}).filter((n) => title.endsWith(` ${n}`)).sort((a, b) => b.length - a.length)[0];
      for (const p of (area ? plan?.ug?.[area] : boss ? plan.raid[boss] : title ? [] : plan?.mons) || []) {
        // The game draws only part of the PC at a time, so a copy there must be your strongest one.
        const [l, r] = best.get(`${p.n}|${p.s ? 1 : 0}`) || [];
        const hit = boxes.filter(({ b, m }) => m.n === p.n && m.s === !!p.s && !b.classList.contains('evt-lock')
          && (team || (m.r === r && (!m.l || m.l >= l)))).sort((x, y) => y.m.r - x.m.r || y.m.l - x.m.l)[0];
        if (hit) role.set(hit.b, p.as);
      }
      if (sel === '.tr-row') return markRail(boxes, role);
      for (const { b, m } of boxes) {
        const as = role.get(b) || (team && rest(m)) || '';
        const old = b.querySelector(':scope > .mega-mark');
        if ((old?.dataset.mark || '') === as) continue;
        old?.remove();
        if (!as) continue;
        const el = document.createElement('div');
        el.className = 'mega-mark';
        el.dataset.mark = as;
        Object.assign(el.style, { position: 'absolute', inset: '0', zIndex: '5', pointerEvents: 'none', borderRadius: 'inherit', boxSizing: 'border-box', border: `3px solid ${BORDER[as]}`, boxShadow: `inset 0 0 8px ${BORDER[as]}88` });
        b.append(el);
      }
      return sel.startsWith('.team-slots') ? markSlots(boxes, role) : undefined;
    };

    // A layer over a group of portraits, redrawn only when something in it changed.
    const layer = (box, key, fill) => {
      const old = box.querySelector(':scope > .mega-rail');
      if ((old?.dataset.mark || '') === key) return;
      old?.remove();
      if (!key) return;
      const el = document.createElement('div');
      el.className = 'mega-rail mega-mark';
      el.dataset.mark = key;
      Object.assign(el.style, { position: 'absolute', top: '0', left: '0', width: '0', height: '0', zIndex: '6', pointerEvents: 'none' });
      fill(el);
      box.append(el);
    };

    // The Team screen: arrows hang over the right edge beside the name, clear of the types, rank, star,
    // level and any button on the card. They need a layer because a card cuts off what leaves it.
    const markSlots = (boxes, role) => {
      const box = boxes[0]?.b.parentElement;
      if (!box) return;
      box.style.position = 'relative'; // moves nothing; it lets the layer keep its place while the screen slides in
      const want = boxes.map(({ b, m }) => [ready(role.get(b) || rest(m), m), b.offsetTop + Math.round(b.offsetHeight * 0.64), b.offsetLeft + b.offsetWidth - 11]);
      layer(box, want.some(([kind]) => kind) ? want.join() : '', (el) => {
        for (const [kind, t, l] of want) if (kind) el.append(draw(kind, { top: `${t}px`, left: `${l}px` }, 22));
      });
    };

    // Beside the battle there is little room, so marks go around the portrait, in a layer on the column.
    // The border stays outside the game's own (which turns gold for the one fighting), and the arrow hangs
    // over the right edge beside the level: clear of the rank, star, level and bars.
    const markRail = (boxes, role) => {
      const rail = boxes[0]?.b.parentElement;
      if (!rail) return;
      const want = boxes.map(({ b, m }) => {
        const as = role.get(b) || rest(m);
        return [as, ready(as, m), b.offsetTop, b.offsetLeft, b.offsetWidth, b.offsetHeight];
      });
      const key = want.some(([as, kind]) => as || kind) ? want.join() : '';
      layer(rail, key, (el) => want.forEach(([as, kind, t, l, w, h], i) => {
        if (as) {
          const ring = document.createElement('div');
          ring.className = 'mega-ring';
          ring.dataset.mark = as;
          const corner = getComputedStyle(boxes[i].b).borderRadius;
          Object.assign(ring.style, { position: 'absolute', top: `${t - 2}px`, left: `${l - 2}px`, width: `${w + 4}px`, height: `${h + 4}px`, boxSizing: 'border-box', border: `3px solid ${BORDER[as]}`, borderRadius: corner });
          el.append(ring);
        }
        if (kind) el.append(draw(kind, { top: `${t + Math.round(h / 2) - 3}px`, left: `${l + w - 7}px` }));
      }));
    };

    // A run that is over: the game marks its box "ko" and writes the floor. A run still going is never
    // looked at, and neither is one you called back, since its floor says nothing about the team.
    const BONUS = { 1.05: 50, 1.1: 75, 1.15: 100, 1.3: 150 }; // the loot bonus shown for each start floor
    const markRuns = () => {
      for (const bay of document.querySelectorAll('.ug-bay.ko')) {
        const area = bay.querySelector('[data-p="theme"] .ug-th-n')?.textContent.trim();
        const floor = Number(/\d+/.exec(bay.querySelector('[data-p="log"]')?.textContent || '')?.[0] || 0);
        const bonus = /[\d.,]+/.exec(bay.querySelector('[data-p="from"] .ug-bonus')?.textContent || '')?.[0].replace(',', '.');
        const mons = [...bay.querySelectorAll('.ug-slot.full')].map((b) => read(b, '.none')).map((m) => [m.n, m.s ? 1 : 0, m.r]);
        if (area && floor && mons.length === 3 && mons.every(([n]) => n)) finished({ at: Date.now(), area, floor, from: BONUS[Number(bonus)] || 1, mons });
      }
    };

    // Runs before the phone paints, and only for the kind of portrait the game just redrew.
    new MutationObserver((list) => {
      const touched = new Set();
      let bays = false;
      for (const r of list) {
        if (r.target.nodeType === 1 && r.target.closest('.mega-mark')) continue;
        const at = r.target.nodeType === 1 ? r.target : r.target.parentElement;
        bays ||= !!at?.closest('[data-ug-bays]');
        for (const spot of SPOTS) {
          if (!touched.has(spot) && (at?.closest(spot[0]) || [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches(spot[0]) || n.querySelector(spot[0]))))) touched.add(spot);
        }
      }
      touched.forEach(markAll);
      if (bays) markRuns();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    addEventListener('resize', () => SPOTS.forEach(markAll));
    SPOTS.forEach(markAll);
    markRuns();
    return (next, list) => {
      plan = next;
      best = new Map();
      for (const [n, s, l, r] of list) {
        const k = `${n}|${s ? 1 : 0}`;
        const b = best.get(k);
        if (!b || r > b[1] || (r === b[1] && l > b[0])) best.set(k, [l, r]);
      }
      SPOTS.forEach(markAll);
    };
  }

  // ---------- Tracker page: hands the list over, and backs up what you track ----------

  function page() {
    document.documentElement.dataset.trackerScript = VERSION;
    const labels = {
      access: 'Game Storage Unavailable',
      empty: 'No Local Save in This Browser',
      parse: 'Save Format Unreadable',
      fields: 'Pokémon Fields Unreadable',
      format: 'Unknown Save Format',
      daily: 'Underground Usage Unavailable · Check Before Sending',
      history: 'Underground History Unavailable',
      bridge: 'Script Storage Unavailable',
      old: 'Reload the Game Tab',
    };
    let notice;
    const report = (issue) => {
      if (!issue) { notice?.remove(); notice = null; return; }
      if (!notice) {
        notice = document.createElement('div');
        notice.className = 'card need';
        document.querySelector('.app')?.prepend(notice);
      }
      notice.textContent = 'Tracker ' + VERSION + ' · ' + (labels[issue] || 'Check Game Tab');
    };
    let shown = null;
    const hand = async () => {
      try {
        const snapshot = await stored(LIST);
        if (!snapshot) return;
        const text = JSON.stringify(snapshot);
        const issue = snapshot.issue || (snapshot.error && !snapshot.version && 'old');
        if (text === shown) { report(issue); return; }
        if (!Array.isArray(snapshot.list) && !snapshot.error) throw Error('Invalid list');
        localStorage.setItem('mega-tracker-list', text);
        shown = text;
        dispatchEvent(new Event('mega-tracker-list'));
        report(issue);
      } catch { report('bridge'); }
    };
    // Safari can clear a page's own storage after a week away, so your picks are kept here too.
    const restore = async () => {
      try {
        const kept = await stored(MINE);
        if (kept && !localStorage.getItem(MINE)) {
          localStorage.setItem(MINE, JSON.stringify(kept));
          dispatchEvent(new Event('mega-tracker-mine'));
        }
      } catch { /* the page still works without the backup */ }
    };
    addEventListener('mega-tracker-save', () => {
      const text = localStorage.getItem(MINE);
      if (text) setShared(MINE, text).catch(() => {});
    });
    dispatchEvent(new Event('mega-tracker-script'));
    restore().then(hand);
    addEventListener('pageshow', (event) => { if (event.persisted) hand(); });
    setInterval(hand, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) hand(); });
  }
})();

// ===== TinyWeb - Fake Browser =====

(function () {
  var content = document.getElementById('browser-content');
  var urlInput = document.getElementById('browser-url');
  var backBtn = document.getElementById('browser-back');
  var fwdBtn = document.getElementById('browser-forward');
  var goBtn = document.getElementById('browser-go');
  var loadingBar = document.getElementById('browser-loading');

  var historyStack = [];
  var historyIdx = -1;
  var isNavigating = false;

  // ----- Theme detection -----
  function getTheme() {
    var scr = document.getElementById('screen');
    if (scr.classList.contains('theme-japanese')) return 'japanese';
    if (scr.classList.contains('theme-wood')) return 'wood';
    if (scr.classList.contains('theme-mac')) return 'mac';
    if (scr.classList.contains('theme-osx')) return 'osx';
    return 'vapor';
  }

  function getAccentColor() {
    var t = getTheme();
    if (t === 'japanese') return '#c8372d';
    if (t === 'wood') return '#c8a050';
    if (t === 'mac') return '#333';
    if (t === 'osx') return '#3478f6';
    return '#b967ff';
  }

  function getLinkColor() {
    var t = getTheme();
    if (t === 'japanese') return '#c8a84e';
    if (t === 'wood') return '#e0d0a0';
    if (t === 'mac') return '#0000cc';
    if (t === 'osx') return '#3478f6';
    return '#00fff0';
  }

  // ----- Pixel Art Helper -----
  // rows: array of strings (each char = 1 pixel), pal: char->color map, s: scale
  function pxArt(rows, pal, s) {
    s = s || 2;
    var sh = [], w = 0;
    for (var y = 0; y < rows.length; y++) {
      if (rows[y].length > w) w = rows[y].length;
      for (var x = 0; x < rows[y].length; x++) {
        var c = pal[rows[y][x]];
        if (c) sh.push((x * s) + 'px ' + (y * s) + 'px 0 0 ' + c);
      }
    }
    if (!sh.length) return '';
    return '<div style="display:inline-block;width:' + (w * s) + 'px;height:' + (rows.length * s) + 'px;' +
      'position:relative;overflow:hidden;vertical-align:middle;">' +
      '<div style="position:absolute;top:0;left:0;width:' + s + 'px;height:' + s + 'px;' +
      'box-shadow:' + sh.join(',') + ';"></div></div>';
  }

  // ----- Pixel Art Data -----

  // Computer monitor for home page
  var artMonitor = [
    '..MMMMMMMMMM..',
    '..MMMMMMMMMM..',
    '..MCSSSSSSCM..',
    '..MCSSSSSSCM..',
    '..MCSSSGSSCM..',
    '..MCSSGGSSCM..',
    '..MCSSSSSSCM..',
    '..MCSSSSSSCM..',
    '..MMMMMMMMMM..',
    '..MMMMMMMMMM..',
    '.....DDDD.....',
    '....DDDDDD....',
    '...DDDDDDDD...'
  ];
  var palMonitor = { M: '#888', C: '#666', S: '#3a78b0', G: '#48c848', D: '#777' };

  // Magnifying glass for search
  var artSearch = [
    '...GGGG...',
    '..G....G..',
    '.G......G.',
    'G........G',
    'G........G',
    '.G......G.',
    '..G....G..',
    '...GGGG...',
    '........HH',
    '.........HH'
  ];
  var palSearch = { G: '#88aacc', H: '#aaa' };

  // Clownfish
  var artClown = [
    '....OOO.......',
    '...OWWOO......',
    '..OOOWWOOO....',
    '.OOBWWWOOOOTT.',
    '..OOOWWOOO....',
    '...OWWOO......',
    '....OOO.......'
  ];
  var palClown = { O: '#ff6020', W: '#fff', B: '#222', T: '#ff8848' };

  // Neon tetra
  var artTetra = [
    '....BBB......',
    '...BBBBS.....',
    '..BBEBBSSS...',
    '..BBRRRSSSTT.',
    '...BBBBS.....',
    '....BBB......'
  ];
  var palTetra = { B: '#30c8e0', R: '#e03030', S: '#c0c0c0', E: '#222', T: '#c8c8c8' };

  // Angelfish (tall)
  var artAngel = [
    '....F....',
    '...FF....',
    '...FFF...',
    '..FFFF...',
    '..FEFFF..',
    '.FFFFFF..',
    '..FFFFF..',
    '...FFF...',
    '....FFTT.',
    '....F....'
  ];
  var palAngel = { F: '#ffc820', E: '#222', T: '#ffa000' };

  // Blue tang
  var artTang = [
    '....BBBB......',
    '...BBBBBB.....',
    '..BBEBBBBYY...',
    '.BBBBBBBBYYY..',
    '..BBBBBBYY....',
    '...BBBBBY.....',
    '....BBBB......'
  ];
  var palTang = { B: '#3888ff', Y: '#ffd830', E: '#222' };

  // Sun (large for current weather)
  var artSunBig = [
    '.R...R...R.',
    '..R..R..R..',
    '...YYYYY...',
    '..YYYYYYY..',
    'R.YYOOOYY.R',
    '..YYYYYYY..',
    'R.YYOOOYY.R',
    '..YYYYYYY..',
    '...YYYYY...',
    '..R..R..R..',
    '.R...R...R.'
  ];
  var palSunBig = { Y: '#ffd700', O: '#ffaa00', R: '#ffcc00' };

  // Sun (small for forecast)
  var artSunSm = [
    '.R.R.R.',
    '..YYY..',
    'R.YOY.R',
    '..YYY..',
    '.R.R.R.'
  ];
  var palSunSm = { Y: '#ffd700', O: '#ffaa00', R: '#ffcc00' };

  // Cloud (small)
  var artCloud = [
    '..CCC....',
    '.CCCCC...',
    'CCCCCCCC.',
    'CCCCCCCCC',
    '.CCCCCCC.'
  ];
  var palCloud = { C: '#aabbcc' };

  // Rain
  var artRain = [
    '..CCC....',
    '.CCCCC...',
    'CCCCCCCC.',
    'CCCCCCCCC',
    '.CCCCCCC.',
    '..D.D.D..',
    '.D.D.D...'
  ];
  var palRain = { C: '#8899aa', D: '#5588cc' };

  // Partly cloudy
  var artPartly = [
    '.R.R.....',
    '..YY.CC..',
    'R.YYCCCCC',
    '..YYCCCCC',
    '..CCCCCC.',
    '.CCCCCCC.'
  ];
  var palPartly = { Y: '#ffd700', R: '#ffcc00', C: '#aabbcc' };

  // Cat (for news)
  var artCat = [
    '.E...E.',
    'EE.E.EE',
    'EEEEEEE',
    'EEBEBEE',
    'EEENEE.',
    '.EEEEE.',
    '.E...E.',
    '.EE.EE.'
  ];
  var palCat = { E: '#b08860', B: '#222', N: '#e07080' };

  // Fish (small, for news)
  var artFishSm = [
    '..OOO...',
    '.OOOOO..',
    'OOBOOOTT',
    '.OOOOO..',
    '..OOO...'
  ];
  var palFishSm = { O: '#ff8040', B: '#222', T: '#ff6020' };

  // Maze (small, for news)
  var artMazeSm = [
    'WWWWWWWW',
    'W..W...W',
    'W.WW.W.W',
    'W....W.W',
    'W.WW.W.W',
    'W.W..W.W',
    'W.W.WW.W',
    'WWWWWWWW'
  ];
  var palMazeSm = { W: '#6688aa' };

  // Paint/theme (small, for news)
  var artPaint = [
    '..RRGBB.',
    '.RRRGGBB',
    'RRRGGBBB',
    'RRRGBBBB',
    '.RRRBBB.',
    '...HH...',
    '...HH...',
    '....H...'
  ];
  var palPaint = { R: '#e04040', G: '#40c040', B: '#4080e0', H: '#aa8844' };

  // Castle at night (small, for news) — every window dark but the top one
  var artCastleSm = [
    '...RR...',
    '..RRRR..',
    '...WL...',
    '.RRRRRR.',
    '..WDWD..',
    'RRRRRRRR',
    '.WDWDWD.',
    'SSSSSSSS'
  ];
  var palCastleSm = { R: '#5a6478', W: '#c8c4b8', D: '#2a2a34', L: '#ffd060', S: '#6a6a70' };

  // Guestbook user avatars
  var artAvatar1 = [
    '.HHH.',
    'HHHHH',
    'HBHBH',
    'HHMHH',
    '.SSS.',
    'SSSSS'
  ];
  var palAvatar1 = { H: '#ffcc88', B: '#333', M: '#dd6666', S: '#5588cc' };

  var artAvatar2 = [
    '.HHH.',
    'HHHHH',
    'HBHBH',
    'HHMHH',
    '.SSS.',
    'SSSSS'
  ];
  var palAvatar2 = { H: '#ffcc88', B: '#333', M: '#dd6666', S: '#cc5555' };

  var artAvatar3 = [
    '.HHH.',
    'HHHHH',
    'HBHBH',
    'HHMHH',
    '.SSS.',
    'SSSSS'
  ];
  var palAvatar3 = { H: '#ffcc88', B: '#333', M: '#dd6666', S: '#44aa44' };

  var artAvatar4 = [
    '.HHH.',
    'HHHHH',
    'HBHBH',
    'HHMHH',
    '.SSS.',
    'SSSSS'
  ];
  var palAvatar4 = { H: '#ffcc88', B: '#333', M: '#dd6666', S: '#cc8844' };

  var artAvatar5 = [
    '.HHH.',
    'HHHHH',
    'HBHBH',
    'HHMHH',
    '.SSS.',
    'SSSSS'
  ];
  var palAvatar5 = { H: '#ffcc88', B: '#333', M: '#dd6666', S: '#8855cc' };

  // 404 broken page
  var art404 = [
    '.PPPPPPPP.',
    '.PPPPPPPP.',
    '.PP....PP.',
    '.PP....PP.',
    '.PP.XX.PP.',
    '.PP.XX.PP.',
    '.PP....PP.',
    '.PP....PP.',
    '.PPPPPPPP.',
    '.PPPPPPPP.'
  ];
  var pal404 = { P: '#555', X: '#cc4444' };

  // Error disconnect
  var artErr = [
    '..LLLL....',
    '.LLLLLL...',
    'LLLLLLLL..',
    '.LLLLLL...',
    '..LLLL.XX.',
    '......XXXX',
    '.....XX...',
    '..RRRR.XX.',
    '.RRRRRR...',
    'RRRRRRRR..',
    '.RRRRRR...',
    '..RRRR....'
  ];
  var palErr = { L: '#44aa44', R: '#cc4444', X: '#ffcc00' };

  // ----- Browser extras: injected styles, seeds, storage, favicons -----
  var statusBar = document.getElementById('browser-status');
  var faviconEl = document.getElementById('browser-favicon');
  var _bwCss = document.createElement('style');
  _bwCss.textContent =
    '@keyframes bwBlink{0%,49%{opacity:1}50%,100%{opacity:0}}' +
    '@keyframes bwSpin{0%{transform:rotate(0)}100%{transform:rotate(359deg)}}' +
    '@keyframes bwMarq{0%{transform:translateX(100%)}100%{transform:translateX(-100%)}}' +
    '@keyframes bwRainbow{0%{color:#ff7ab8}25%{color:#ffd866}50%{color:#7affc8}75%{color:#7ab8ff}100%{color:#ff7ab8}}' +
    '.bw-blink{animation:bwBlink 0.9s steps(1) infinite}' +
    '.bw-spin{display:inline-block;animation:bwSpin 2.2s linear infinite}' +
    '.bw-rainbow{animation:bwRainbow 3s linear infinite}' +
    '.bw-marq-box{overflow:hidden;white-space:nowrap;position:relative}' +
    '.bw-marq-box>span{display:inline-block;animation:bwMarq 9s linear infinite}' +
    '.bw-counter{display:inline-block;background:#000;border:1px solid #555;padding:1px 2px;letter-spacing:1px;' +
      'color:#5dff5d;font-size:6px;font-family:"Press Start 2P",monospace}' +
    '.bw-construction{background:repeating-linear-gradient(45deg,#e6c84a 0,#e6c84a 6px,#222 6px,#222 12px);' +
      'color:#ffec9e;text-align:center;font-size:5px;padding:3px 0;text-shadow:1px 1px 0 #000;border:1px solid #555}';
  document.head.appendChild(_bwCss);

  function setStatus(msg) {
    if (statusBar) statusBar.textContent = msg;
  }
  // deterministic per-day randomness (news rotation, weather)
  function daySeed() {
    var d = new Date();
    return d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
  }
  function seededRng(seed) {
    return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  }
  function lsGet(key, fallback) {
    try { var v = localStorage.getItem('tinyweb_' + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem('tinyweb_' + key, JSON.stringify(val)); } catch (e) {}
  }

  // ----- Favicons (5x5 pixel marks per site) -----
  var favArts = {
    'tiny://home':      [' GGG ', 'GGGGG', 'G G G', 'GGGGG', ' GGG '],
    'tiny://search':    ['BBB  ', 'B B  ', 'BBB  ', '   W ', '    W'],
    'tiny://news':      ['PPPPP', 'P W P', 'PWWWP', 'P W P', 'PPPPP'],
    'tiny://fish':      ['  O O', ' OOO ', 'OOOOO', ' OOO ', '  O O'],
    'tiny://weather':   ['  Y  ', ' YYY ', 'YYYYY', ' YYY ', '  Y  '],
    'tiny://guestbook': ['WWWWW', 'W   W', 'W W W', 'W   W', 'WWWWW'],
    'tiny://videos':    ['RRRRR', 'R W R', 'R WWR', 'R W R', 'RRRRR'],
    'tiny://mail':      ['BBBBB', 'BW WB', 'B W B', 'B   B', 'BBBBB'],
    'tiny://mart':      [' Y Y ', 'YYYYY', 'Y Y Y', 'YYYYY', ' YYY '],
    'tiny://kevin':     ['C C C', ' CCC ', 'CCCCC', ' CCC ', 'C C C'],
    'tiny://prize':     ['Y Y Y', ' YYY ', 'YYYYY', ' YYY ', '  Y  ']
  };
  var favPal = { G: '#7ab8ff', B: '#9aa6ff', P: '#ff9ad0', O: '#ffb066', Y: '#ffe066', W: '#e8e8f0', R: '#ff7a7a', C: '#7affc8' };
  function setFavicon(url) {
    if (!faviconEl) return;
    var art = favArts[url];
    if (art) faviconEl.innerHTML = pxArt(art, favPal, 2);
    else if (url && url.indexOf('tiny://') !== 0) faviconEl.innerHTML = pxArt(['  W  ', ' WW  ', ' W   ', '     ', ' W   '], favPal, 2);
    else faviconEl.innerHTML = pxArt(['WWWWW', 'W   W', 'W   W', 'W   W', 'WWWWW'], { W: '#666' }, 2);
  }

  // ----- Tiny Webring (shared footer across member sites) -----
  var webring = ['tiny://news', 'tiny://fish', 'tiny://weather', 'tiny://guestbook', 'tiny://mart', 'tiny://kevin'];
  function webringBar(url) {
    var idx = webring.indexOf(url);
    if (idx === -1) return '';
    var prev = webring[(idx + webring.length - 1) % webring.length];
    var next = webring[(idx + 1) % webring.length];
    var rnd = webring[Math.floor(Math.random() * webring.length)];
    var link = getLinkColor();
    return '<div style="margin:8px 4px 4px;border:1px dashed #555;padding:3px 4px;text-align:center;font-size:3px;color:#777;">' +
      '<div style="font-size:4px;color:#999;margin-bottom:2px;">~ Tiny Webring ~</div>' +
      '<a class="blink" data-href="' + prev + '" style="color:' + link + ';">&#9664; prev</a>' +
      '<span style="margin:0 3px;color:#555;">|</span>' +
      '<a class="blink" data-href="' + rnd + '" style="color:' + link + ';">random</a>' +
      '<span style="margin:0 3px;color:#555;">|</span>' +
      '<a class="blink" data-href="' + next + '" style="color:' + link + ';">next &#9654;</a>' +
      '<div style="margin-top:2px;color:#555;">member ' + (idx + 1) + ' of ' + webring.length + '</div>' +
    '</div>';
  }

  // ----- Pages -----
  var pages = {};

  // rotating joke banner ads (all roads lead to tiny://prize)
  var bannerAds = [
    { text: 'CONGRATULATIONS! You are the 1,000,000th tiny visitor!!', bg: '#7a1fa0', fg: '#ffe066' },
    { text: 'HOT DEAL: invisible pixels 50% OFF at TinyMart >>>', bg: '#19401e', fg: '#7dff8a' },
    { text: 'DOCTORS HATE HIM: local cat discovers one weird trick', bg: '#5a1620', fg: '#ff9a9a' },
    { text: 'ENLARGE your desktop icons NOW (100% pixel safe)', bg: '#15355a', fg: '#9ad0ff' }
  ];
  function bannerAdHtml() {
    var ad = bannerAds[Math.floor(Math.random() * bannerAds.length)];
    var target = ad.text.indexOf('TinyMart') !== -1 ? 'tiny://mart' : 'tiny://prize';
    return '<a class="blink" data-href="' + target + '" style="display:block;background:' + ad.bg + ';color:' + ad.fg + ';' +
      'border:1px solid #888;padding:3px 2px;font-size:4px;text-align:center;text-decoration:none;cursor:pointer;">' +
      '<span class="bw-blink">&#9733;</span> ' + ad.text + ' <span class="bw-blink">&#9733;</span></a>';
  }
  function counterHtml(n) {
    var s = String(n);
    while (s.length < 7) s = '0' + s;
    return '<span class="bw-counter">' + s + '</span>';
  }

  pages['tiny://home'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var monitor = pxArt(artMonitor, palMonitor, 2);
    var visits = lsGet('visits', 4051) + 1;
    lsSet('visits', visits);
    return '<div style="text-align:center;padding:6px 4px;">' +
      '<div style="margin-bottom:4px;">' + monitor + '</div>' +
      '<div style="font-size:8px;color:' + accent + ';margin-bottom:2px;">TinyWeb</div>' +
      '<div style="font-size:4px;color:#888;margin-bottom:5px;">Welcome to the Tiny Internet</div>' +
      bannerAdHtml() +
      '<div style="border-top:1px solid #444;margin:5px 0;"></div>' +
      '<div style="font-size:4px;text-align:left;line-height:2.2;">' +
        '<div style="font-size:5px;color:' + accent + ';margin-bottom:3px;">Bookmarks</div>' +
        '<a class="blink" data-href="tiny://search" style="color:' + link + '">TinySearch - Web Search</a><br>' +
        '<a class="blink" data-href="tiny://news" style="color:' + link + '">TinyNews - Daily Headlines</a><br>' +
        '<a class="blink" data-href="tiny://mail" style="color:' + link + '">TinyMail - You\'ve got 7 mails</a><br>' +
        '<a class="blink" data-href="tiny://mart" style="color:' + link + '">TinyMart - Online Shopping</a><br>' +
        '<a class="blink" data-href="tiny://fish" style="color:' + link + '">Fish Wiki - Fish Guide</a><br>' +
        '<a class="blink" data-href="tiny://weather" style="color:' + link + '">TinyWeather - Forecast</a><br>' +
        '<a class="blink" data-href="tiny://videos" style="color:' + link + '">TinyTube - Watch Videos</a><br>' +
        '<a class="blink" data-href="tiny://guestbook" style="color:' + link + '">Guestbook - Say Hello!</a><br>' +
        '<a class="blink" data-href="tiny://kevin" style="color:' + link + '">Kevin\'s Homepage <span class="bw-blink" style="color:#ffe066;">NEW!</span></a>' +
      '</div>' +
      '<div style="border-top:1px solid #444;margin:6px 0 4px;"></div>' +
      '<div style="font-size:4px;color:#888;margin-bottom:3px;">You are visitor ' + counterHtml(visits) + '</div>' +
      '<div style="font-size:3px;color:#666;">TinyWeb Browser v0.2 | 640KB Memory | best viewed at 280x220</div>' +
    '</div>';
  };

  pages['tiny://search'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var glass = pxArt(artSearch, palSearch, 2);
    return '<div style="text-align:center;padding:8px 4px 6px;">' +
      '<div style="margin-bottom:4px;">' + glass + '</div>' +
      '<div style="font-size:9px;color:' + accent + ';margin-bottom:6px;">TinySearch</div>' +
      '<div style="display:flex;gap:2px;margin-bottom:6px;">' +
        '<input id="search-input" type="text" style="flex:1;font-family:\'Press Start 2P\',monospace;font-size:4px;padding:2px 3px;border:1px solid #888;background:#1a1a2a;color:#fff;outline:none;" placeholder="Search the tiny web...">' +
        '<button id="search-btn" style="font-family:\'Press Start 2P\',monospace;font-size:4px;padding:2px 4px;background:' + accent + ';border:1px solid #888;color:#fff;cursor:pointer;">Go</button>' +
      '</div>' +
      '<div id="search-results" style="text-align:left;font-size:4px;line-height:2;"></div>' +
      '<div style="border-top:1px solid #333;margin:6px 0 3px;"></div>' +
      '<div style="font-size:3px;color:#555;">Indexing 11 pages on the tiny web (we counted twice)</div>' +
    '</div>';
  };

  pages['tiny://news'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var d = new Date();
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var dateStr = months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    // headline pool — 4 picked per day so the paper "updates" daily
    var pool = [
      { art: artCat, pal: palCat, t: 'Pixel Cat Seen on Desktop', s: 'Residents report a small cat wandering near windows.', href: '' },
      { art: artFishSm, pal: palFishSm, t: 'Aquarium Fish Stable at 4', s: 'The tiny aquarium ecosystem remains balanced.', href: 'tiny://fish' },
      { art: artMazeSm, pal: palMazeSm, t: '3D Maze Record Broken', s: 'Maze completed in under 30 seconds!', href: '' },
      { art: artPaint, pal: palPaint, t: 'New Theme "Aqua" Available', s: 'A refreshing blue theme for TinyOS.', href: '' },
      { art: artMazeSm, pal: palMazeSm, t: 'GEKKO Arena Rebuilt', s: 'Sky city gets neon skyline. Pilots report "everything is purple now".', href: 'tiny://videos' },
      { art: artCat, pal: palCat, t: 'Cat Still Doing Nothing', s: 'Day 847. Experts baffled. Watch live on TinyTube.', href: 'tiny://videos' },
      { art: artFishSm, pal: palFishSm, t: 'Left Half of Fish Recalled', s: 'TinyMart promises full refund of 4.50px.', href: 'tiny://mart' },
      { art: artPaint, pal: palPaint, t: 'Kevin Updates Homepage', s: 'Visitor counter now displays 7 digits. "Ambitious", say critics.', href: 'tiny://kevin' },
      { art: artMazeSm, pal: palMazeSm, t: 'Tetris Block Shortage', s: 'I-pieces delayed. Players advised to leave a column open anyway.', href: '' },
      { art: artFishSm, pal: palFishSm, t: 'Solitaire Champion Retires', s: '"I have seen every card", says local legend.', href: '' },
      { art: artCastleSm, pal: palCastleSm, t: 'Castle Lights Left On. Lord "just sleeping".', s: 'Top floor window lit all week. Best seen from a tall pagoda, says one wet reader.', href: 'tiny://mart' }
    ];
    var rng = seededRng(daySeed());
    var picks = [];
    var used = {};
    while (picks.length < 4) {
      var pi = Math.floor(rng() * pool.length);
      if (!used[pi]) { used[pi] = true; picks.push(pool[pi]); }
    }
    var tickers = [
      'BREAKING: pixel prices hold steady at 1px = 1px',
      'BREAKING: weather tomorrow expected to be weather',
      'BREAKING: guestbook reaches new message',
      'BREAKING: 404 page found (it was right there)',
      'BREAKING: dragon spotted over sky city, pilots requested'
    ];
    var ticker = tickers[Math.floor(rng() * tickers.length)];
    var html = '<div style="padding:4px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:3px;">' +
        '<span style="font-size:6px;color:' + accent + ';">TinyNews</span>' +
        '<span style="font-size:3px;color:#888;">' + dateStr + '</span>' +
      '</div>' +
      '<div class="bw-marq-box" style="border:1px solid #333;background:#181826;font-size:4px;color:#ffd866;padding:1px 0;margin-bottom:4px;">' +
        '<span>' + ticker + '</span>' +
      '</div>' +
      '<div style="font-size:4px;line-height:2;">';
    for (var n = 0; n < picks.length; n++) {
      var it = picks[n];
      var img = pxArt(it.art, it.pal, 2);
      var title = it.href ?
        '<a class="blink" data-href="' + it.href + '" style="font-size:5px;color:' + link + ';">' + it.t + '</a>' :
        '<div style="font-size:5px;color:' + link + ';">' + it.t + '</div>';
      if (n > 0) html += '<div style="border-top:1px solid #333;margin:3px 0;"></div>';
      html += '<div style="display:flex;gap:4px;margin-bottom:4px;align-items:flex-start;">' +
        '<div style="flex-shrink:0;padding-top:1px;">' + img + '</div>' +
        '<div>' + title +
          '<div style="color:#999;">' + it.s + '</div>' +
        '</div>' +
      '</div>';
    }
    html += '</div>' + webringBar('tiny://news') + '</div>';
    return html;
  };

  pages['tiny://fish'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var clown = pxArt(artClown, palClown, 2);
    var tetra = pxArt(artTetra, palTetra, 2);
    var angel = pxArt(artAngel, palAngel, 2);
    var tang = pxArt(artTang, palTang, 2);
    return '<div style="padding:4px;">' +
      '<div style="font-size:6px;color:' + accent + ';border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">Fish Wiki</div>' +
      '<div style="font-size:4px;line-height:1.8;">' +
        '<div style="display:flex;gap:4px;margin-bottom:4px;align-items:flex-start;">' +
          '<div style="flex-shrink:0;padding-top:1px;">' + clown + '</div>' +
          '<div>' +
            '<span style="color:' + link + ';font-size:5px;">Clownfish</span><br>' +
            '<span style="color:#999;">Orange with white stripes. Lives in coral reefs. Famous from movies.</span>' +
          '</div>' +
        '</div>' +
        '<div style="border-top:1px solid #333;margin:3px 0;"></div>' +
        '<div style="display:flex;gap:4px;margin-bottom:4px;align-items:flex-start;">' +
          '<div style="flex-shrink:0;padding-top:1px;">' + tetra + '</div>' +
          '<div>' +
            '<span style="color:' + link + ';font-size:5px;">Neon Tetra</span><br>' +
            '<span style="color:#999;">Tiny iridescent fish with blue and red stripes. Swims in schools.</span>' +
          '</div>' +
        '</div>' +
        '<div style="border-top:1px solid #333;margin:3px 0;"></div>' +
        '<div style="display:flex;gap:4px;margin-bottom:4px;align-items:flex-start;">' +
          '<div style="flex-shrink:0;padding-top:1px;">' + angel + '</div>' +
          '<div>' +
            '<span style="color:' + link + ';font-size:5px;">Angelfish</span><br>' +
            '<span style="color:#999;">Elegant triangle-shaped fish. Graceful and slow-moving.</span>' +
          '</div>' +
        '</div>' +
        '<div style="border-top:1px solid #333;margin:3px 0;"></div>' +
        '<div style="display:flex;gap:4px;align-items:flex-start;">' +
          '<div style="flex-shrink:0;padding-top:1px;">' + tang + '</div>' +
          '<div>' +
            '<span style="color:' + link + ';font-size:5px;">Blue Tang</span><br>' +
            '<span style="color:#999;">Bright blue body with yellow tail. Loves to explore.</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="border-top:1px solid #333;margin:4px 0 2px;"></div>' +
      '<div style="font-size:3px;color:#666;">Fish Wiki - A project of TinyOS Aquarium - edited 14,302 times (mostly by Kevin)</div>' +
      webringBar('tiny://fish') +
    '</div>';
  };

  pages['tiny://weather'] = function () {
    var accent = getAccentColor();
    var d = new Date();
    var dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // seasonal base temp (F) by month, daily-seeded variation
    var baseTemps = [42, 45, 54, 63, 71, 78, 84, 83, 76, 65, 53, 44];
    var conds = [
      { art: artSunSm, pal: palSunSm, desc: 'Sunny', feel: 'feels like pixel perfect' },
      { art: artCloud, pal: palCloud, desc: 'Cloudy', feel: 'clouds rendered at 2x scale' },
      { art: artRain, pal: palRain, desc: 'Rain', feel: 'each drop is 1px wide' },
      { art: artPartly, pal: palPartly, desc: 'Partly Cloudy', feel: 'partly rendered' }
    ];
    var rng = seededRng(daySeed());
    var todayCond;
    var weird = rng() < 0.12; // rare novelty forecast
    var forecast = [];
    for (var i = 0; i < 5; i++) {
      var ci = Math.floor(rng() * conds.length);
      var t = baseTemps[d.getMonth()] + Math.floor(rng() * 11) - 5;
      var dayLabel = i === 0 ? 'Today' : dayNames[(d.getDay() + i) % 7];
      forecast.push({ day: dayLabel, c: conds[ci], temp: t });
    }
    todayCond = forecast[0].c;
    var sunBig = pxArt(artSunBig, palSunBig, 2);
    var todayDesc = weird ? 'PIXEL RAIN' : todayCond.desc;
    var todayFeel = weird ? 'falling pixels expected. umbrellas useless (too small)' : todayCond.feel;
    var html = '<div style="padding:4px;">' +
      '<div style="font-size:6px;color:' + accent + ';border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">TinyWeather</div>' +
      '<div style="text-align:center;margin-bottom:6px;">' +
        '<div style="margin-bottom:2px;">' + sunBig + '</div>' +
        '<div style="font-size:7px;color:' + accent + ';">' + forecast[0].temp + 'F</div>' +
        '<div style="font-size:4px;color:#999;">Tiny City, TinyOS - ' + dayNames[d.getDay()] + '</div>' +
        '<div style="font-size:4px;color:' + (weird ? '#ffd866' : '#888') + ';">' + todayDesc + ' - ' + todayFeel + '</div>' +
      '</div>' +
      '<div style="display:flex;gap:2px;justify-content:space-around;border-top:1px solid #333;padding-top:4px;">';
    for (var j = 0; j < forecast.length; j++) {
      var f = forecast[j];
      var icon = pxArt(f.c.art, f.c.pal, 2);
      html += '<div style="text-align:center;font-size:4px;">' +
        '<div style="color:#888;">' + f.day + '</div>' +
        '<div style="margin:2px 0;">' + icon + '</div>' +
        '<div style="color:' + accent + ';">' + f.temp + 'F</div>' +
      '</div>';
    }
    html += '</div>' +
      '<div style="font-size:3px;color:#555;text-align:center;margin-top:4px;">forecast accuracy: 100% (weather is whatever we say it is)</div>' +
      webringBar('tiny://weather') + '</div>';
    return html;
  };

  pages['tiny://guestbook'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var avatars = [
      pxArt(artAvatar1, palAvatar1, 2),
      pxArt(artAvatar2, palAvatar2, 2),
      pxArt(artAvatar3, palAvatar3, 2),
      pxArt(artAvatar4, palAvatar4, 2),
      pxArt(artAvatar5, palAvatar5, 2)
    ];
    var entries = [
      { name: 'PixelCat', date: '02/18', msg: 'Meow! Love this desktop :3' },
      { name: 'FishFan99', date: '02/17', msg: 'The aquarium is so calming~' },
      { name: 'MazeMaster', date: '02/16', msg: 'Beat the maze in 20 seconds!' },
      { name: 'DavidFan', date: '02/15', msg: 'David winks at me <3' },
      { name: 'RetroGamer', date: '02/14', msg: 'Minesweeper is addicting' }
    ];
    // saved visitor posts (persisted across sessions)
    var saved = lsGet('guestbook', []);
    for (var s = 0; s < saved.length; s++) {
      entries.unshift({ name: 'You', date: saved[s].date, msg: saved[s].msg, you: true });
    }
    var html = '<div style="padding:4px;">' +
      '<div style="font-size:6px;color:' + accent + ';border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">Guestbook</div>' +
      '<div style="font-size:4px;color:#888;margin-bottom:4px;">Leave a message for everyone! (' + entries.length + ' messages)</div>';
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var av = e.you ? avatars[0] : avatars[i % avatars.length];
      html += '<div style="display:flex;gap:3px;border:1px solid #333;padding:2px 3px;margin-bottom:2px;align-items:center;">' +
        '<div style="flex-shrink:0;">' + av + '</div>' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="display:flex;justify-content:space-between;">' +
            '<span style="color:' + link + ';">' + escapeHtml(e.name) + '</span>' +
            '<span style="color:#666;font-size:3px;">' + e.date + '</span>' +
          '</div>' +
          '<div style="color:#ccc;font-size:4px;">' + escapeHtml(e.msg) + '</div>' +
        '</div>' +
      '</div>';
    }
    html += '<div style="margin-top:4px;display:flex;gap:2px;">' +
      '<input id="gb-input" type="text" maxlength="80" style="flex:1;font-family:\'Press Start 2P\',monospace;font-size:4px;padding:2px 3px;border:1px solid #888;background:#1a1a2a;color:#fff;outline:none;" placeholder="Your message...">' +
      '<button id="gb-send" style="font-family:\'Press Start 2P\',monospace;font-size:3px;padding:2px 4px;background:' + accent + ';border:1px solid #888;color:#fff;cursor:pointer;">Post</button>' +
    '</div>' +
    webringBar('tiny://guestbook') +
    '</div>';
    return html;
  };

  // ----- TinyMail -----
  var mailFolder = 'inbox';
  var mailOpen = -1;
  var mailData = {
    inbox: [
      { from: 'TinyOS Team', subj: 'Welcome to TinyMail!', body: 'Your mailbox quota is 640KB.<br>That should be enough for anybody.<br><br>- The TinyOS Team' },
      { from: 'Kevin', subj: 'check out my homepage!!', body: 'hi its kevin<br><br>i made a website. it has a visitor counter AND music.<br><br><a class="blink" data-href="tiny://kevin" style="color:#7affc8;">tiny://kevin</a><br><br>tell your friends (both of them)' },
      { from: 'GEKKO Arena', subj: 'Combat Report', body: 'Pilot,<br><br>Dragon engagement logged over the sky city.<br>Falling off the map now costs 20 HP.<br>Please stop falling off the map.<br><br>- Arena Control' },
      { from: 'Fish Wiki Digest', subj: 'This week: Blue Tang', body: 'Blue Tang appreciation week continues.<br><br>Fun fact: the Blue Tang is blue.<br><br><a class="blink" data-href="tiny://fish" style="color:#7affc8;">Read more on Fish Wiki</a>' }
    ],
    spam: [
      { from: 'WINNER-DEPT', subj: 'CONGRATULATIONS!!! you won 1,000,000 pixels', body: 'YOU have been selected!!!<br><br>CLICK HERE to claim your pixels:<br><a class="blink" data-href="tiny://prize" style="color:#ffe066;">tiny://prize</a><br><br>(offer expires in 3 pixels)' },
      { from: 'Prince Pixelton III', subj: 'URGENT business proposal', body: 'Greetings dear friend,<br><br>I am prince of a small kingdom (3 pixels wide).<br>I must transfer 1,000,000px out of my kingdom but it does not fit.<br><br>Send me 200px for shipping and I will share 40%.<br><br>Trust me.' },
      { from: 'tiny-singles.web', subj: 'HOT singles in Tiny City', body: 'They are 8 pixels tall.<br>They are near you (everything here is near you).' },
      { from: 'mom', subj: 'RE: RE: RE: FW: FW: funny cat', body: 'you have to see this<br><br><a class="blink" data-href="tiny://videos" style="color:#7affc8;">[VIDEO] cat does nothing for 10 hours</a><br><br>love mom' }
    ]
  };
  pages['tiny://mail'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var read = lsGet('mail_read', {});
    var list = mailData[mailFolder];
    var html = '<div style="padding:4px;">' +
      '<div style="font-size:6px;color:' + accent + ';border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">TinyMail</div>';
    // folder tabs
    html += '<div style="display:flex;gap:2px;margin-bottom:4px;font-size:4px;">';
    ['inbox', 'spam'].forEach(function (f) {
      var active = mailFolder === f;
      var count = mailData[f].length;
      html += '<span data-mail-folder="' + f + '" style="cursor:pointer;padding:2px 5px;border:1px solid ' + (active ? accent : '#444') + ';' +
        'background:' + (active ? 'rgba(255,255,255,0.06)' : 'transparent') + ';color:' + (active ? accent : '#888') + ';">' +
        (f === 'inbox' ? 'Inbox' : 'Spam') + ' (' + count + ')</span>';
    });
    html += '<span style="flex:1;"></span><span style="font-size:3px;color:#555;align-self:center;">631KB of 640KB used</span></div>';
    if (mailOpen >= 0 && list[mailOpen]) {
      var m = list[mailOpen];
      html += '<div style="font-size:4px;">' +
        '<span data-mail-back="1" style="cursor:pointer;color:' + link + ';text-decoration:underline;">&#9664; back to ' + mailFolder + '</span>' +
        '<div style="border:1px solid #333;padding:3px 4px;margin-top:3px;">' +
          '<div style="color:' + accent + ';font-size:5px;margin-bottom:2px;">' + escapeHtml(m.subj) + '</div>' +
          '<div style="color:#888;font-size:3px;margin-bottom:3px;">From: ' + escapeHtml(m.from) + ' &lt;' + m.from.toLowerCase().replace(/[^a-z0-9]/g, '') + '@tiny.mail&gt;</div>' +
          '<div style="border-top:1px solid #333;padding-top:3px;color:#ccc;line-height:1.9;">' + m.body + '</div>' +
        '</div>' +
        (mailFolder === 'spam' ? '<div style="font-size:3px;color:#aa6;margin-top:3px;">&#9888; TinySpamFilter: this mail smells suspicious (confidence: 99.7%)</div>' : '') +
      '</div>';
    } else {
      for (var i = 0; i < list.length; i++) {
        var key = mailFolder + i;
        var isRead = !!read[key];
        html += '<div data-mail-open="' + i + '" style="cursor:pointer;border:1px solid #333;padding:2px 3px;margin-bottom:2px;font-size:4px;' +
          (isRead ? 'opacity:0.6;' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;">' +
            '<span style="color:' + (isRead ? '#999' : link) + ';">' + (isRead ? '' : '<span style="color:' + accent + ';">&#9679;</span> ') + escapeHtml(list[i].from) + '</span>' +
          '</div>' +
          '<div style="color:' + (isRead ? '#777' : '#ddd') + ';">' + escapeHtml(list[i].subj) + '</div>' +
        '</div>';
      }
    }
    html += '<div style="font-size:3px;color:#555;text-align:center;margin-top:4px;">TinyMail - now with 100% more folders (2 total)</div></div>';
    return html;
  };

  // ----- TinyMart -----
  var cart = [];
  var martMsg = '';
  var martItems = [
    { name: 'Invisible Pixel', price: 0.00, desc: 'You cannot see it. Trust us, it is there.', col: '#334' },
    { name: 'Left Half of a Fish', price: 4.50, desc: 'Right half sold separately.', col: '#e8842c' },
    { name: 'Premium Canned Air', price: 9.99, desc: 'Sourced from above the taskbar.', col: '#9ad0ff' },
    { name: '1 (one) Polygon', price: 3.00, desc: 'Slightly used in GEKKO. Some neon residue.', col: '#b967ff' },
    { name: 'Bag of Lorem Ipsum', price: 12.99, desc: 'Dolor sit amet. Open-box item.', col: '#c8a050' },
    { name: 'Gold Jinbaori (pre-owned)', price: 88.00, desc: 'Small tear in the back.', col: '#f2cc59' },
    { name: 'Mystery Box', price: 99.99, desc: 'Contains a smaller mystery box.', col: '#7dff8a' }
  ];
  pages['tiny://mart'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var total = 0;
    for (var c = 0; c < cart.length; c++) total += martItems[cart[c]].price;
    var html = '<div style="padding:4px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">' +
        '<span style="font-size:6px;color:' + accent + ';">TinyMart</span>' +
        '<span style="font-size:4px;color:' + link + ';">&#128722; Cart (' + cart.length + ') ' + total.toFixed(2) + 'px</span>' +
      '</div>' +
      '<div style="font-size:3px;color:#888;margin-bottom:4px;">Everything you need. Nothing you need. Free shipping on orders over 1,000,000px.</div>';
    for (var i = 0; i < martItems.length; i++) {
      var it = martItems[i];
      html += '<div style="display:flex;gap:4px;border:1px solid #333;padding:3px;margin-bottom:2px;align-items:center;font-size:4px;">' +
        '<div style="flex-shrink:0;width:12px;height:12px;background:' + it.col + ';border:1px solid #555;' + (it.name === 'Invisible Pixel' ? 'background:transparent;' : '') + '"></div>' +
        '<div style="flex:1;min-width:0;">' +
          '<span style="color:' + link + ';font-size:4px;">' + it.name + '</span>' +
          '<span style="color:' + accent + ';margin-left:3px;">' + it.price.toFixed(2) + 'px</span><br>' +
          '<span style="color:#888;font-size:3px;">' + it.desc + '</span>' +
        '</div>' +
        '<button data-mart-add="' + i + '" style="font-family:\'Press Start 2P\',monospace;font-size:3px;padding:2px 3px;background:' + accent + ';border:1px solid #888;color:#fff;cursor:pointer;flex-shrink:0;">Add</button>' +
      '</div>';
    }
    html += '<div style="display:flex;gap:3px;align-items:center;margin-top:4px;">' +
      '<button data-mart-checkout="1" style="font-family:\'Press Start 2P\',monospace;font-size:4px;padding:3px 6px;background:#19401e;border:1px solid #7dff8a;color:#7dff8a;cursor:pointer;">Checkout</button>' +
      '<span id="mart-msg" style="font-size:3px;color:#ff8a8a;">' + martMsg + '</span>' +
    '</div>' +
    '<div style="font-size:3px;color:#555;margin-top:4px;">&#9733;&#9733;&#9733;&#9733;&#9734; 4.2/5 - "the invisible pixel never arrived. or did it?" - verified buyer</div>' +
    webringBar('tiny://mart') + '</div>';
    return html;
  };

  // ----- Kevin's Homepage (under construction since forever) -----
  var kevinAudio = null;
  function stopKevinMusic() {
    if (kevinAudio) {
      clearInterval(kevinAudio.timer);
      try { kevinAudio.ctx.close(); } catch (e) {}
      kevinAudio = null;
    }
  }
  function startKevinMusic() {
    stopKevinMusic();
    if (!window._tinyDesktopSound) return;
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var notes = [392, 440, 494, 587, 494, 440, 392, 330, 392, 440, 494, 440, 392, 330, 294, 330];
      var step = 0;
      var timer = setInterval(function () {
        if (!window._tinyDesktopSound) return;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square';
        o.frequency.value = notes[step % notes.length];
        g.gain.setValueAtTime(0.04, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + 0.2);
        step++;
      }, 200);
      kevinAudio = { ctx: ctx, timer: timer };
    } catch (e) {}
  }
  pages['tiny://kevin'] = function () {
    var link = getLinkColor();
    var kVisits = lsGet('kevin_visits', 12) + 1;
    lsSet('kevin_visits', kVisits);
    var playing = !!kevinAudio;
    return '<div style="padding:4px;text-align:center;">' +
      '<div class="bw-rainbow" style="font-size:7px;margin-bottom:3px;">~*~ KEVIN\'S HOMEPAGE ~*~</div>' +
      '<div class="bw-marq-box" style="font-size:4px;color:#aaa;margin-bottom:4px;"><span>welcome to my page!! i made it myself. sign my guestbook... wait i dont have one. sign the town guestbook and write kevin</span></div>' +
      '<div class="bw-construction" style="margin-bottom:5px;">&#9888; UNDER CONSTRUCTION &#9888;</div>' +
      '<div style="font-size:4px;text-align:left;line-height:2;border:1px solid #444;padding:4px;margin-bottom:4px;">' +
        '<div style="color:#ffd866;font-size:5px;margin-bottom:2px;"><span class="bw-spin">&#9733;</span> about me</div>' +
        '<div style="color:#bbb;">i am kevin. i like fish and the number 7.<br>my favorite pixel is the one in the middle.<br>i edit the fish wiki sometimes (14,302 times).</div>' +
      '</div>' +
      '<div style="font-size:4px;text-align:left;line-height:2.2;border:1px solid #444;padding:4px;margin-bottom:4px;">' +
        '<div style="color:#ffd866;font-size:5px;margin-bottom:2px;"><span class="bw-blink">NEW!</span> my favorite links</div>' +
        '<a class="blink" data-href="tiny://fish" style="color:' + link + ';">fish wiki (i helped)</a><br>' +
        '<a class="blink" data-href="tiny://videos" style="color:' + link + ';">cat video (10 hours)</a><br>' +
        '<a class="blink" data-href="tiny://guestbook" style="color:' + link + ';">town guestbook (write kevin)</a>' +
      '</div>' +
      '<div style="font-size:4px;margin-bottom:4px;">' +
        '<button data-kevin-music="1" style="font-family:\'Press Start 2P\',monospace;font-size:3px;padding:2px 4px;background:#222;border:1px solid #888;color:' + (playing ? '#7dff8a' : '#ccc') + ';cursor:pointer;">' +
          (playing ? '&#9632; stop music' : '&#9654; play music') + '</button>' +
        '<span style="font-size:3px;color:#777;margin-left:3px;">&#9835; cool_song_final2.mid</span>' +
      '</div>' +
      '<div style="font-size:4px;color:#888;margin-bottom:3px;">you are visitor ' + counterHtml(kVisits) + '</div>' +
      '<div style="font-size:3px;color:#555;">made with TinyPad | last updated: yesterday (probably)</div>' +
      webringBar('tiny://kevin') +
    '</div>';
  };

  // ----- Prize page (spam landing) -----
  var prizeClaimed = false;
  pages['tiny://prize'] = function () {
    var link = getLinkColor();
    var html = '<div style="padding:8px 6px;text-align:center;">' +
      '<div class="bw-blink" style="font-size:8px;color:#ffe066;margin-bottom:4px;">&#9733; CONGRATULATIONS &#9733;</div>' +
      '<div style="font-size:5px;color:#fff;margin-bottom:3px;">You are the 1,000,000th visitor!!</div>' +
      '<div style="font-size:3px;color:#888;margin-bottom:6px;">(this message is shown to every visitor)</div>';
    if (prizeClaimed) {
      html += '<div style="border:1px solid #7dff8a;padding:5px;font-size:4px;color:#7dff8a;margin-bottom:4px;">' +
        'PRIZE CLAIMED: 1 (one) pixel<br><br>' +
        '<div style="width:2px;height:2px;background:#fff;margin:0 auto;box-shadow:0 0 4px #fff;"></div><br>' +
        'it is yours now. take good care of it.' +
      '</div>';
    } else {
      html += '<button data-prize-claim="1" style="font-family:\'Press Start 2P\',monospace;font-size:5px;padding:4px 8px;' +
        'background:#7a1fa0;border:2px solid #ffe066;color:#ffe066;cursor:pointer;margin-bottom:4px;">CLAIM PRIZE</button>' +
        '<div style="font-size:3px;color:#666;">no purchase necessary. prize may be smaller than it appears.</div>';
    }
    html += '<div style="margin-top:6px;"><a class="blink" data-href="tiny://home" style="color:' + link + ';font-size:4px;">escape to safety</a></div></div>';
    return html;
  };

  // ----- TinyTube: Video animations -----
  var videoAnimId = null; // track active animation

  function stopVideoAnim() {
    if (videoAnimId) { cancelAnimationFrame(videoAnimId); videoAnimId = null; }
  }

  // Animation: Fish Tank (v2: light rays, coral, treasure, tetra school)
  function animFish(ctx, w, h, frame) {
    // Water gradient bands
    var bands = ['#0c3258', '#0a2c50', '#092846', '#08223c'];
    for (var wb = 0; wb < 4; wb++) {
      ctx.fillStyle = bands[wb];
      ctx.fillRect(0, Math.floor(h * wb / 4), w, Math.ceil(h / 4));
    }
    // Surface shimmer
    ctx.fillStyle = 'rgba(180,220,255,0.35)';
    for (var sh = 0; sh < w; sh += 4) {
      ctx.fillRect(sh + Math.floor(Math.sin(frame * 0.12 + sh) * 1.5), 0, 2, 1);
    }
    // Light rays (diagonal, slowly pulsing)
    for (var lr = 0; lr < 3; lr++) {
      var la = 0.05 + 0.04 * Math.sin(frame * 0.03 + lr * 2.1);
      ctx.fillStyle = 'rgba(190,230,255,' + la + ')';
      var lx = 12 + lr * 26 + Math.sin(frame * 0.015 + lr) * 3;
      for (var ly = 0; ly < h - 5; ly++) {
        ctx.fillRect(Math.floor(lx + ly * 0.35), ly, 4 - lr, 1);
      }
    }
    // Sand bed
    ctx.fillStyle = '#c8a860';
    ctx.fillRect(0, h - 5, w, 5);
    ctx.fillStyle = '#b09848';
    for (var i = 0; i < w; i += 7) ctx.fillRect(i, h - 5, 3, 1);
    ctx.fillStyle = '#9a8440';
    for (var pb = 0; pb < w; pb += 11) ctx.fillRect(pb + 3, h - 3, 2, 1);
    // Rocks
    ctx.fillStyle = '#5a6470';
    ctx.fillRect(56, h - 8, 9, 3);
    ctx.fillRect(58, h - 10, 5, 2);
    ctx.fillStyle = '#48525c';
    ctx.fillRect(57, h - 6, 7, 1);
    // Coral (pink branches)
    ctx.fillStyle = '#e86888';
    ctx.fillRect(70, h - 9, 2, 4);
    ctx.fillRect(68, h - 11, 2, 3);
    ctx.fillRect(72, h - 12, 2, 5);
    ctx.fillRect(73, h - 14, 2, 3);
    ctx.fillStyle = '#f888a8';
    ctx.fillRect(68, h - 12, 2, 1);
    ctx.fillRect(73, h - 15, 2, 1);
    // Treasure chest (opens periodically, burps bubbles)
    var chestOpen = (frame % 110) < 28;
    ctx.fillStyle = '#8a5a28';
    ctx.fillRect(28, h - 9, 10, 4);
    ctx.fillStyle = '#a87038';
    ctx.fillRect(28, h - (chestOpen ? 12 : 10), 10, 2);
    ctx.fillStyle = '#ffd750';
    ctx.fillRect(32, h - 8, 2, 2);
    if (chestOpen) {
      ctx.fillStyle = 'rgba(255,230,120,0.6)';
      ctx.fillRect(30, h - 11, 6, 1);
      // bubble burst
      for (var cb = 0; cb < 3; cb++) {
        var cby = h - 12 - ((frame * 1.2 + cb * 6) % 18);
        ctx.fillStyle = 'rgba(170,210,255,0.6)';
        ctx.fillRect(31 + cb * 2 + Math.floor(Math.sin(frame * 0.2 + cb) * 1.5), cby, 1, 1);
      }
    }
    // Seaweed (multi-strand, swaying)
    for (var sg = 0; sg < 4; sg++) {
      var sx = 8 + sg * 22;
      var tall = 12 + (sg % 2) * 5;
      for (var sy = 0; sy < tall; sy++) {
        var sway = Math.sin((frame * 0.06) + sg + sy * 0.32) * 2;
        ctx.fillStyle = sy % 3 === 0 ? '#28a050' : '#208040';
        ctx.fillRect(sx + sway, h - 6 - sy, 2, 2);
        if (sg % 2 === 0 && sy % 4 === 2) {
          ctx.fillStyle = '#30b858';
          ctx.fillRect(sx + sway + 2, h - 6 - sy, 1, 1);
        }
      }
    }
    // Rising bubbles
    for (var b = 0; b < 5; b++) {
      var bx = 13 + b * 16;
      var by = h - ((frame * 0.8 + b * 15) % (h + 5));
      ctx.fillStyle = 'rgba(150,200,255,0.5)';
      ctx.fillRect(bx + Math.floor(Math.sin(frame * 0.15 + b) * 1.5), by, 2, 2);
    }
    // Neon tetra school (tiny, moving together)
    var schoolX = ((frame * 0.9) % (w + 30)) - 15;
    for (var nt = 0; nt < 6; nt++) {
      var ntx = schoolX - nt * 4 - (nt % 2) * 2;
      var nty = 9 + (nt % 3) * 2 + Math.sin(frame * 0.1 + nt * 0.8) * 1.5;
      if (ntx < -2 || ntx > w) continue;
      ctx.fillStyle = '#40c8ff';
      ctx.fillRect(Math.floor(ntx), Math.floor(nty), 2, 1);
      ctx.fillStyle = '#ff5060';
      ctx.fillRect(Math.floor(ntx), Math.floor(nty) + 1, 1, 1);
    }
    // Big background fish (slow, darker — depth)
    var bgx = ((frame * 0.25) % (w + 30)) - 15;
    ctx.fillStyle = '#1c4a6e';
    ctx.fillRect(Math.floor(bgx), 16, 9, 4);
    ctx.fillRect(Math.floor(bgx) - 3, 17, 3, 2);
    // Main fish with animated tails
    var fishData = [
      { color: '#ff6030', belly: '#ffa060', speed: 0.6, y: 13, size: 4, stripe: true },
      { color: '#40e0d0', belly: '#80f0e8', speed: -0.4, y: 24, size: 3, stripe: false },
      { color: '#ffd700', belly: '#ffe860', speed: 0.5, y: 32, size: 4, stripe: false },
      { color: '#60a0ff', belly: '#90c0ff', speed: -0.7, y: 19, size: 3, stripe: false }
    ];
    for (var fi = 0; fi < fishData.length; fi++) {
      var fd = fishData[fi];
      var fx = ((frame * Math.abs(fd.speed) + fi * 30) % (w + 16)) - 8;
      if (fd.speed < 0) fx = w - fx;
      fx = Math.floor(fx);
      var fy = Math.floor(fd.y + Math.sin(frame * 0.08 + fi) * 3);
      var dir = fd.speed > 0 ? 1 : -1;
      var flap = Math.floor(frame / 4 + fi) % 2; // tail flap
      // body
      ctx.fillStyle = fd.color;
      ctx.fillRect(fx, fy, fd.size * 2, fd.size);
      ctx.fillRect(fx - dir, fy + 1, fd.size * 2 + 2, fd.size - 2);
      // belly highlight
      ctx.fillStyle = fd.belly;
      ctx.fillRect(fx + 1, fy + fd.size - 1, fd.size * 2 - 2, 1);
      // clownfish stripe
      if (fd.stripe) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(fx + (dir > 0 ? 2 : fd.size * 2 - 3), fy, 1, fd.size);
        ctx.fillRect(fx + (dir > 0 ? fd.size + 1 : fd.size - 2), fy, 1, fd.size);
      }
      // animated tail
      ctx.fillStyle = fd.color;
      var tailX = dir > 0 ? fx - fd.size : fx + fd.size * 2;
      if (flap) {
        ctx.fillRect(tailX, fy - 1, fd.size - 1, 2);
        ctx.fillRect(tailX, fy + fd.size - 1, fd.size - 1, 2);
      } else {
        ctx.fillRect(tailX, fy, fd.size - 1, fd.size);
      }
      // top fin
      ctx.fillRect(fx + fd.size - 1, fy - 1, 2, 1);
      // eye
      ctx.fillStyle = '#fff';
      ctx.fillRect(fx + (dir > 0 ? fd.size * 2 - 2 : 0), fy + 1, 1, 1);
    }
    // Snail crawling along the sand
    var snx = Math.floor((frame * 0.06) % (w + 10)) - 5;
    ctx.fillStyle = '#caa0c8';
    ctx.fillRect(snx, h - 7, 4, 2);
    ctx.fillStyle = '#9a6898';
    ctx.fillRect(snx + 1, h - 9, 3, 2);
    ctx.fillStyle = '#b888b6';
    ctx.fillRect(snx + 2, h - 9, 1, 1);
    ctx.fillStyle = '#caa0c8';
    ctx.fillRect(snx + 4, h - 8, 1, 1); // antenna
  }

  // Animation: Cat (v2: breathing, ear twitches, dust motes, wall clock, coffee steam)
  function animCat(ctx, w, h, frame) {
    // Room wall
    ctx.fillStyle = '#e8ddd0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e0d5c8';
    for (var sp = 0; sp < w; sp += 8) ctx.fillRect(sp, 0, 1, h - 8);

    // Window (left side)
    var winX = 4, winY = 3, winW = 18, winH = 16;
    ctx.fillStyle = '#a08060';
    ctx.fillRect(winX - 1, winY - 1, winW + 2, winH + 2);
    ctx.fillStyle = '#80c8f0';
    ctx.fillRect(winX, winY, winW, winH);
    // Clouds through window (two layers)
    ctx.fillStyle = '#fff';
    var cloudX = (frame * 0.06) % 20 - 4;
    ctx.fillRect(winX + Math.floor(cloudX), winY + 3, 6, 2);
    ctx.fillRect(winX + Math.floor(cloudX) + 1, winY + 2, 4, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    var cloud2 = (frame * 0.035 + 10) % 22 - 4;
    ctx.fillRect(winX + Math.floor(cloud2), winY + 9, 5, 1);
    // Bird hops by occasionally on the sill
    if ((frame % 240) < 60) {
      var hopX = winX + 3 + Math.floor(((frame % 240) / 60) * 8);
      var hop = (Math.floor(frame / 4) % 2);
      ctx.fillStyle = '#705848';
      ctx.fillRect(hopX, winY + winH - 3 - hop, 2, 2);
      ctx.fillRect(hopX + 2, winY + winH - 4 - hop, 1, 1);
    }
    // Window cross frame
    ctx.fillStyle = '#a08060';
    ctx.fillRect(winX + Math.floor(winW / 2) - 1, winY, 2, winH);
    ctx.fillRect(winX, winY + Math.floor(winH / 2) - 1, winW, 2);
    // Curtains
    ctx.fillStyle = '#d0a880';
    ctx.fillRect(winX, winY, 3, winH);
    ctx.fillRect(winX + winW - 3, winY, 3, winH);
    ctx.fillStyle = '#c89870';
    ctx.fillRect(winX + 1, winY, 1, winH);
    ctx.fillRect(winX + winW - 2, winY, 1, winH);

    // Bookshelf (right side)
    var shX = w - 18, shY = 4;
    ctx.fillStyle = '#906838';
    ctx.fillRect(shX, shY, 16, 20);
    ctx.fillStyle = '#a07848';
    ctx.fillRect(shX + 1, shY, 14, 1);
    ctx.fillRect(shX + 1, shY + 9, 14, 1);
    var bookColors = ['#c03030','#3050a0','#208040','#d0a020','#6030a0','#c06020','#306080','#a03060'];
    for (var shelf = 0; shelf < 2; shelf++) {
      var sy = shY + 1 + shelf * 10;
      var bx = shX + 1;
      for (var bk = 0; bk < 5; bk++) {
        var bkh = 5 + ((bk * 3 + shelf * 7) % 4);
        ctx.fillStyle = bookColors[(bk + shelf * 5) % bookColors.length];
        ctx.fillRect(bx, sy + (8 - bkh), 2, bkh);
        bx += 3;
      }
    }

    // Wall clock (between frame and shelf, hands actually move)
    var ckx = w - 26, cky = 6;
    ctx.fillStyle = '#806038';
    ctx.fillRect(ckx - 1, cky - 1, 7, 7);
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(ckx, cky, 5, 5);
    ctx.fillStyle = '#333';
    var ha = frame * 0.01; // hour-ish hand
    ctx.fillRect(ckx + 2 + Math.round(Math.cos(ha)), cky + 2 + Math.round(Math.sin(ha)), 1, 1);
    var ma = frame * 0.12; // minute hand
    ctx.fillRect(ckx + 2 + Math.round(Math.cos(ma) * 2), cky + 2 + Math.round(Math.sin(ma) * 2), 1, 1);
    ctx.fillRect(ckx + 2, cky + 2, 1, 1);

    // Picture frame on wall
    var pfx = Math.floor(w / 2) - 1, pfy = 4;
    ctx.fillStyle = '#906838';
    ctx.fillRect(pfx, pfy, 10, 8);
    ctx.fillStyle = '#b0d8a0';
    ctx.fillRect(pfx + 1, pfy + 1, 8, 6);
    ctx.fillStyle = '#70b8e0';
    ctx.fillRect(pfx + 1, pfy + 1, 8, 3);
    ctx.fillStyle = '#60a050';
    ctx.fillRect(pfx + 1, pfy + 4, 8, 3);
    ctx.fillStyle = '#508040';
    ctx.fillRect(pfx + 2, pfy + 3, 3, 2);

    // Floor
    var floorY = h - 8;
    ctx.fillStyle = '#c09860';
    ctx.fillRect(0, floorY, w, 8);
    ctx.fillStyle = '#b08850';
    for (var pl = 0; pl < w; pl += 10) ctx.fillRect(pl, floorY, 1, 8);
    ctx.fillStyle = '#b89058';
    ctx.fillRect(0, floorY, w, 1);

    // Rug
    var rugX = Math.floor(w / 2) - 14;
    ctx.fillStyle = '#c05050';
    ctx.fillRect(rugX, floorY + 1, 28, 6);
    ctx.fillStyle = '#d06060';
    ctx.fillRect(rugX + 1, floorY + 2, 26, 4);
    ctx.fillStyle = '#c04848';
    ctx.fillRect(rugX + 3, floorY + 3, 22, 1);
    ctx.fillRect(rugX + 3, floorY + 5, 22, 1);

    // Sunbeam + floating dust motes
    ctx.fillStyle = '#ede2d6';
    ctx.fillRect(winX + winW + 2, floorY + 1, 10, 6);
    ctx.fillStyle = '#e8dcd0';
    ctx.fillRect(winX + winW + 4, floorY - 2, 6, 3);
    for (var dm = 0; dm < 5; dm++) {
      var dmx = winX + winW + 2 + ((dm * 5 + Math.floor(frame * 0.15)) % 11);
      var dmy = floorY - 14 + ((dm * 7 + Math.floor(frame * 0.2)) % 18);
      ctx.fillStyle = 'rgba(255,250,230,' + (0.25 + 0.2 * Math.sin(frame * 0.1 + dm * 2)) + ')';
      ctx.fillRect(dmx, dmy, 1, 1);
    }

    // Coffee mug with steam (left of rug)
    var mgx = rugX - 8, mgy = floorY - 3;
    ctx.fillStyle = '#4878b8';
    ctx.fillRect(mgx, mgy, 4, 4);
    ctx.fillRect(mgx + 4, mgy + 1, 1, 2);
    ctx.fillStyle = '#6a4830';
    ctx.fillRect(mgx, mgy, 4, 1);
    for (var st2 = 0; st2 < 2; st2++) {
      var sty = mgy - 2 - ((frame * 0.4 + st2 * 4) % 8);
      ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 0.45 - (mgy - sty) * 0.05) + ')';
      ctx.fillRect(mgx + 1 + st2 * 2 + Math.floor(Math.sin(frame * 0.2 + st2 * 3 + sty) * 1), Math.floor(sty), 1, 1);
    }

    // ===== Cat (breathing, twitching, very much doing nothing) =====
    var cx = Math.floor(w / 2) - 6;
    var cy = floorY - 12;
    var blink = (frame % 70) < 4;
    var sleeping = (frame % 160) > 80;
    var breath = Math.floor(Math.sin(frame * (sleeping ? 0.05 : 0.1)) + 1) >> 1; // 0|1 slow inhale
    var earTwitch = !sleeping && (frame % 173) < 3;

    ctx.fillStyle = '#b08860';
    // ears (left one twitches)
    ctx.fillRect(cx + 1, cy + (earTwitch ? 1 : 0), 3, 3);
    ctx.fillRect(cx + 8, cy, 3, 3);
    ctx.fillStyle = '#d0a880';
    ctx.fillRect(cx + 2, cy + 1 + (earTwitch ? 1 : 0), 1, 1);
    ctx.fillRect(cx + 9, cy + 1, 1, 1);
    // head
    ctx.fillStyle = '#b08860';
    ctx.fillRect(cx, cy + 2, 12, 8);
    ctx.fillRect(cx + 1, cy + 1, 10, 9);
    ctx.fillStyle = '#987040';
    ctx.fillRect(cx + 2, cy + 3, 2, 1);
    ctx.fillRect(cx + 8, cy + 3, 2, 1);
    ctx.fillRect(cx + 5, cy + 2, 2, 1);
    // eyes
    if (!blink && !sleeping) {
      ctx.fillStyle = '#222';
      ctx.fillRect(cx + 3, cy + 5, 2, 2);
      ctx.fillRect(cx + 8, cy + 5, 2, 2);
      ctx.fillStyle = '#80e0a0';
      ctx.fillRect(cx + 3, cy + 5, 1, 1);
      ctx.fillRect(cx + 8, cy + 5, 1, 1);
    } else {
      ctx.fillStyle = '#555';
      ctx.fillRect(cx + 3, cy + 6, 2, 1);
      ctx.fillRect(cx + 8, cy + 6, 2, 1);
    }
    // nose + whiskers
    ctx.fillStyle = '#e07080';
    ctx.fillRect(cx + 5, cy + 7, 2, 1);
    ctx.fillStyle = '#ccc';
    ctx.fillRect(cx - 2, cy + 7, 3, 1);
    ctx.fillRect(cx + 11, cy + 7, 3, 1);
    ctx.fillRect(cx - 1, cy + 8, 2, 1);
    ctx.fillRect(cx + 11, cy + 8, 2, 1);
    // body (rises 1px on inhale)
    ctx.fillStyle = '#b08860';
    ctx.fillRect(cx + 1, cy + 10 - breath, 10, 8 + breath);
    ctx.fillRect(cx, cy + 11 - breath, 12, 6 + breath);
    ctx.fillStyle = '#987040';
    ctx.fillRect(cx + 2, cy + 12, 8, 1);
    ctx.fillRect(cx + 3, cy + 15, 6, 1);
    // tail (lazy wag, faster flick when awake)
    var tailWag = Math.sin(frame * (sleeping ? 0.04 : 0.1)) * 2;
    ctx.fillStyle = '#b08860';
    ctx.fillRect(cx + 11, cy + 13 + Math.floor(tailWag), 3, 2);
    ctx.fillRect(cx + 13, cy + 12 + Math.floor(tailWag), 3, 2);
    ctx.fillRect(cx + 15, cy + 10 + Math.floor(tailWag), 2, 2);
    ctx.fillStyle = '#987040';
    ctx.fillRect(cx + 14, cy + 12 + Math.floor(tailWag), 1, 1);
    // paws
    ctx.fillStyle = '#c0a070';
    ctx.fillRect(cx + 1, cy + 17, 3, 2);
    ctx.fillRect(cx + 8, cy + 17, 3, 2);

    // Zzz when sleeping
    if (sleeping) {
      ctx.fillStyle = '#88aacc';
      var zFloat = (frame % 80) * 0.08;
      var zx = cx + 14, zy = cy - 3 - zFloat;
      ctx.fillRect(Math.floor(zx), Math.floor(zy), 3, 1);
      ctx.fillRect(Math.floor(zx) + 2, Math.floor(zy) + 1, 1, 1);
      ctx.fillRect(Math.floor(zx), Math.floor(zy) + 2, 3, 1);
      if (zFloat > 2) {
        ctx.fillStyle = '#99bbdd';
        ctx.fillRect(Math.floor(zx) + 4, Math.floor(zy) - 2, 2, 1);
        ctx.fillRect(Math.floor(zx) + 5, Math.floor(zy) - 1, 1, 1);
        ctx.fillRect(Math.floor(zx) + 4, Math.floor(zy), 2, 1);
      }
    }

    // Yarn ball
    var yarnX = cx - 12, yarnY = floorY - 3;
    ctx.fillStyle = '#e04060';
    ctx.fillRect(yarnX, yarnY, 4, 3);
    ctx.fillRect(yarnX + 1, yarnY - 1, 2, 1);
    ctx.fillRect(yarnX + 1, yarnY + 3, 2, 1);
    ctx.fillRect(yarnX + 4, yarnY + 1, 2, 1);
    ctx.fillRect(yarnX + 5, yarnY + 2, 2, 1);
    ctx.fillRect(yarnX + 6, yarnY + 1, 1, 1);
  }

  // Animation: Starfield (v2: nebulae, warp trails, shooting stars, ringed planet, ship)
  function animStars(ctx, w, h, frame) {
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, w, h);
    // Nebulae (drifting translucent blobs)
    var nebs = [
      { x: 18, y: 12, r: 14, c: '120,40,160', s: 0.04 },
      { x: 60, y: 34, r: 11, c: '30,120,140', s: 0.025 }
    ];
    for (var nb = 0; nb < nebs.length; nb++) {
      var ne = nebs[nb];
      var nx = (ne.x + frame * ne.s) % (w + ne.r * 2) - ne.r;
      for (var rr = ne.r; rr > 2; rr -= 3) {
        ctx.fillStyle = 'rgba(' + ne.c + ',' + (0.045 + (ne.r - rr) * 0.008) + ')';
        ctx.fillRect(Math.floor(nx - rr / 2), Math.floor(ne.y - rr / 2.6), rr, Math.floor(rr / 1.3));
      }
    }
    // Far static stars (twinkle)
    for (var fs = 0; fs < 24; fs++) {
      var seed = fs * 2113 + 17;
      var fx = (seed * 7) % w;
      var fy = (seed * 13) % h;
      var tw = 0.3 + 0.5 * Math.abs(Math.sin(frame * 0.06 + fs * 1.3));
      ctx.fillStyle = 'rgba(200,210,255,' + tw + ')';
      ctx.fillRect(fx, fy, 1, 1);
    }
    // Warp stars with motion trails
    for (var i = 0; i < 22; i++) {
      var sd = i * 7919 + 1;
      var sx = ((sd * 13) % w);
      var sy = ((sd * 29) % h);
      var dx = sx - w / 2;
      var dy = sy - h / 2;
      var t = (frame * 0.02 + i * 0.13) % 1;
      var px = w / 2 + dx * (1 + t * 2);
      var py = h / 2 + dy * (1 + t * 2);
      if (px < 0 || px >= w || py < 0 || py >= h) continue;
      var bright = Math.floor(t * 255);
      // trail (two fading steps behind)
      for (var tr = 1; tr <= 2; tr++) {
        var tt = Math.max(0, t - tr * 0.04);
        var tx2 = w / 2 + dx * (1 + tt * 2);
        var ty2 = h / 2 + dy * (1 + tt * 2);
        ctx.fillStyle = 'rgba(' + bright + ',' + bright + ',255,' + (0.3 / tr) + ')';
        ctx.fillRect(Math.floor(tx2), Math.floor(ty2), 1, 1);
      }
      var size = t > 0.55 ? 2 : 1;
      ctx.fillStyle = 'rgb(' + bright + ',' + bright + ',' + Math.min(255, bright + 50) + ')';
      ctx.fillRect(Math.floor(px), Math.floor(py), size, size);
    }
    // Ringed planet drifting slowly right-to-left
    var plx = w + 12 - ((frame * 0.045) % (w + 30));
    var ply = 13;
    ctx.fillStyle = '#c08858';
    ctx.fillRect(Math.floor(plx) - 3, ply - 3, 7, 7);
    ctx.fillRect(Math.floor(plx) - 4, ply - 2, 9, 5);
    ctx.fillStyle = '#a87048';
    ctx.fillRect(Math.floor(plx) - 3, ply - 1, 7, 1);
    ctx.fillRect(Math.floor(plx) - 2, ply + 2, 5, 1);
    ctx.fillStyle = '#e8d8a8';
    ctx.fillRect(Math.floor(plx) - 7, ply + 1, 15, 1);
    ctx.fillStyle = 'rgba(232,216,168,0.5)';
    ctx.fillRect(Math.floor(plx) - 6, ply + 2, 13, 1);
    // Shooting star (every ~7.5s)
    var ssT = frame % 90;
    if (ssT < 10) {
      var ssx = 8 + ssT * 7;
      var ssy = 4 + ssT * 2.6;
      for (var sst = 0; sst < 5; sst++) {
        ctx.fillStyle = 'rgba(255,255,230,' + (0.9 - sst * 0.18) + ')';
        ctx.fillRect(Math.floor(ssx - sst * 3), Math.floor(ssy - sst * 1.1), 2, 1);
      }
    }
    // Tiny ship flyby (every ~16s)
    var shipT = frame % 192;
    if (shipT < 40) {
      var shx = -8 + shipT * 2.4;
      var shy = 38 - Math.sin(shipT * 0.1) * 3;
      ctx.fillStyle = '#b8c4d8';
      ctx.fillRect(Math.floor(shx), Math.floor(shy), 5, 2);
      ctx.fillRect(Math.floor(shx) + 4, Math.floor(shy) - 1, 2, 1);
      ctx.fillStyle = (Math.floor(frame / 3) % 2) ? '#ff5050' : '#50ff80';
      ctx.fillRect(Math.floor(shx), Math.floor(shy) - 1, 1, 1);
      // engine glow
      ctx.fillStyle = 'rgba(120,200,255,0.7)';
      ctx.fillRect(Math.floor(shx) - 2, Math.floor(shy) + 1, 2, 1);
    }
  }

  // Animation: Piano (v2: real melody, pressed keys, lid reflection, scrolling staff)
  function animPiano(ctx, w, h, frame) {
    // 16-step melody (white key indices 0-7, -1 = rest)
    var MELODY = [0, 2, 4, 7, 4, 2, 0, -1, 5, 4, 2, 1, 2, -1, 0, -1];
    var NOTE_COLS = ['#ff71ce', '#ffb066', '#ffd700', '#7dff8a', '#00fff0', '#80a0ff', '#b967ff', '#ff8080'];
    var step = Math.floor(frame / 5) % 16;
    var pressed = MELODY[step];
    var keyTop = 18, keyH = h - keyTop - 1;
    var keyW = Math.floor(w / 8);

    // Glossy black lid (top area)
    ctx.fillStyle = '#16101e';
    ctx.fillRect(0, 0, w, keyTop);
    ctx.fillStyle = '#241a30';
    ctx.fillRect(0, keyTop - 3, w, 1);
    // Faint key reflection in the lid
    for (var rk = 0; rk < 8; rk++) {
      ctx.fillStyle = rk === pressed ? 'rgba(160,160,220,0.20)' : 'rgba(220,220,240,0.07)';
      ctx.fillRect(rk * keyW + 1, keyTop - 7, keyW - 2, 5);
    }
    // Scrolling staff with note dots
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (var ln = 0; ln < 5; ln++) ctx.fillRect(0, 2 + ln * 2, w, 1);
    for (var ns = 0; ns < 16; ns++) {
      var nnote = MELODY[ns];
      if (nnote < 0) continue;
      var nx = ((ns * 12) - (frame * 2.4) % 192 + 192 + 8) % 192 - 8;
      if (nx < -3 || nx > w + 2) continue;
      var ny = 10 - nnote;
      var isCur = ns === step;
      ctx.fillStyle = isCur ? NOTE_COLS[nnote] : 'rgba(200,200,230,0.5)';
      ctx.fillRect(Math.floor(nx), ny, 2, 2);
      ctx.fillRect(Math.floor(nx) + 2, ny - 2, 1, 3);
      if (isCur) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(Math.floor(nx), ny - 1, 2, 1);
      }
    }

    // Sustain glow under the pressed key
    if (pressed >= 0) {
      var gx = pressed * keyW;
      ctx.fillStyle = 'rgba(' + (pressed % 2 ? '130,120,255' : '255,120,200') + ',0.10)';
      ctx.fillRect(gx - 2, keyTop, keyW + 4, keyH);
    }

    // White keys (pressed key sinks 1px and dims)
    for (var k = 0; k < 8; k++) {
      var kx = k * keyW;
      var isP = k === pressed;
      ctx.fillStyle = isP ? '#c2c2da' : '#f0f0f0';
      ctx.fillRect(kx, keyTop + (isP ? 1 : 0), keyW - 1, keyH - (isP ? 1 : 0));
      ctx.fillStyle = isP ? '#9a9ab8' : '#ccc';
      ctx.fillRect(kx, keyTop + keyH - 1, keyW - 1, 1);
      if (!isP) { // top shine
        ctx.fillStyle = '#fff';
        ctx.fillRect(kx, keyTop, keyW - 1, 1);
      }
    }
    // Black keys (after C D F G A = white idx 0,1,3,4,5)
    var blackAfter = [0, 1, 3, 4, 5];
    for (var bk2 = 0; bk2 < blackAfter.length; bk2++) {
      var bx2 = (blackAfter[bk2] + 1) * keyW - 3;
      ctx.fillStyle = '#1a1a24';
      ctx.fillRect(bx2, keyTop, 5, Math.floor(keyH * 0.58));
      ctx.fillStyle = '#34344a';
      ctx.fillRect(bx2 + 1, keyTop, 1, Math.floor(keyH * 0.58) - 1);
    }

    // Rising note particles from recently pressed keys
    for (var pn = 0; pn < 4; pn++) {
      var pstep = ((step - pn) % 16 + 16) % 16;
      var pnote = MELODY[pstep];
      if (pnote < 0) continue;
      var age = (frame % 5) + pn * 5;
      var py2 = keyTop - 2 - age * 1.1;
      if (py2 < 13) continue;
      var px2 = pnote * keyW + Math.floor(keyW / 2) + Math.sin(frame * 0.2 + pn * 2) * 2;
      var fade = Math.max(0, 1 - age / 18);
      ctx.globalAlpha = fade;
      ctx.fillStyle = NOTE_COLS[pnote];
      ctx.fillRect(Math.floor(px2), Math.floor(py2), 2, 3);
      ctx.fillRect(Math.floor(px2) + 2, Math.floor(py2), 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  // Animation: Sand timer (v2: funnel dip, grain physics, the FLIP, loop counter)
  function animSand(ctx, w, h, frame) {
    var SAND_F = 300, FLIP_F = 18, CYCLE = SAND_F + FLIP_F;
    var phase = frame % CYCLE;
    var flipping = phase >= SAND_F;
    var prog = Math.min(1, phase / SAND_F);
    var loops = Math.floor(frame / CYCLE);

    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(0, 0, w, h);
    // vignette
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, w, 2); ctx.fillRect(0, h - 2, w, 2);
    ctx.fillRect(0, 0, 3, h); ctx.fillRect(w - 3, 0, 3, h);
    // floating dust
    for (var du = 0; du < 6; du++) {
      var dux = (du * 17 + Math.floor(frame * 0.1)) % w;
      var duy = (du * 11 + Math.floor(frame * 0.06 * (du % 2 ? 1 : -1)) % h + h) % h;
      ctx.fillStyle = 'rgba(216,184,72,' + (0.10 + 0.08 * Math.sin(frame * 0.08 + du)) + ')';
      ctx.fillRect(dux, duy, 1, 1);
    }

    var cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    ctx.save();
    ctx.translate(cx, cy);
    if (flipping) {
      var ft = (phase - SAND_F) / FLIP_F;
      ft = ft * ft * (3 - 2 * ft); // ease
      ctx.rotate(Math.PI * ft);
    }

    // Wooden frame (top/bottom bars + side posts)
    ctx.fillStyle = '#a08848';
    ctx.fillRect(-15, -19, 30, 3);
    ctx.fillRect(-15, 16, 30, 3);
    ctx.fillStyle = '#80683a';
    ctx.fillRect(-15, -17, 30, 1);
    ctx.fillRect(-15, 18, 30, 1);
    ctx.fillRect(-15, -16, 2, 32);
    ctx.fillRect(13, -16, 2, 32);

    // Glass body (dark) + edge highlights
    for (var y = 0; y < 16; y++) {
      var hwT = 12 - Math.floor(y * 12 / 16);
      ctx.fillStyle = '#182030';
      ctx.fillRect(-hwT, -16 + y, hwT * 2, 1);
      ctx.fillStyle = 'rgba(140,180,220,0.35)';
      ctx.fillRect(-hwT, -16 + y, 1, 1);
      ctx.fillRect(hwT - 1, -16 + y, 1, 1);
      var hwB = Math.floor(y * 12 / 16);
      ctx.fillStyle = '#182030';
      ctx.fillRect(-hwB, y, hwB * 2 || 2, 1);
      if (hwB > 0) {
        ctx.fillStyle = 'rgba(140,180,220,0.35)';
        ctx.fillRect(-hwB, y, 1, 1);
        ctx.fillRect(hwB - 1, y, 1, 1);
      }
    }
    // Glass glint (pulsing diagonal)
    ctx.fillStyle = 'rgba(255,255,255,' + (0.18 + 0.1 * Math.sin(frame * 0.05)) + ')';
    ctx.fillRect(-8, -13, 1, 4);
    ctx.fillRect(-7, -11, 1, 3);

    // Sand in top chamber, surface dips into a funnel at center
    var topLevel = 1 - prog;
    var topRows = Math.floor(14 * topLevel);
    ctx.fillStyle = '#d8b848';
    for (var ty = 0; ty < topRows; ty++) {
      var fromBottom = topRows - ty;
      var hw2 = 12 - Math.floor((16 - fromBottom) * 12 / 16) - 1;
      if (hw2 <= 0) continue;
      if (ty === 0 && hw2 > 2) {
        // surface row with funnel dip
        ctx.fillRect(-hw2, -fromBottom, hw2 - 1, 1);
        ctx.fillRect(2, -fromBottom, hw2 - 1, 1);
      } else {
        ctx.fillRect(-hw2, -fromBottom, hw2 * 2, 1);
      }
    }
    // darker sand shading
    if (topRows > 2) {
      ctx.fillStyle = '#b89838';
      ctx.fillRect(-1, -2, 3, Math.min(2, topRows));
    }

    // Sand pile in bottom chamber (cone, rounded tip)
    var botRows = Math.floor(14 * prog);
    ctx.fillStyle = '#d8b848';
    for (var by = 0; by < botRows; by++) {
      var up = botRows - by; // rows from pile base going up
      var hw3 = Math.max(1, Math.floor((by + 2) * 12 / 16) - 1);
      ctx.fillRect(-hw3, 15 - up, hw3 * 2, 1);
    }
    if (botRows > 0) {
      ctx.fillStyle = '#e8cc68';
      ctx.fillRect(-1, 15 - botRows, 2, 1); // lit tip
    }

    // Falling stream + grains + impact splash
    if (!flipping && prog < 1) {
      ctx.fillStyle = '#d8b848';
      ctx.fillRect(-1, -2, 2, 3);
      for (var g = 0; g < 4; g++) {
        var gy = 1 + ((frame * 1.6 + g * 4) % (14 - botRows));
        var gx = -1 + ((g * 3 + frame) % 3) - 1;
        ctx.fillRect(gx, Math.floor(gy), 1, 1);
      }
      // splash at pile top
      var spY = 14 - botRows;
      if (frame % 3 < 2) {
        ctx.fillStyle = '#e8cc68';
        ctx.fillRect(-3, spY, 1, 1);
        ctx.fillRect(2, spY + ((frame % 2)), 1, 1);
      }
    }
    ctx.restore();

    // Loop counter (bottom-right, very ASMR)
    ctx.font = '5px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(216,184,72,0.55)';
    ctx.fillText('loop ' + (loops + 1), w - 4, h - 3);
  }

  // Animation: 3D Maze walkthrough (v2: textured walls, goal beacon, vignette)
  function animMaze(ctx, w, h, frame) {
    var maze = [
      1,1,1,1,1,1,1,1,
      1,0,0,0,0,0,0,1,
      1,1,1,1,1,1,0,1,
      1,0,0,0,0,0,0,1,
      1,0,1,1,1,1,1,1,
      1,0,0,0,0,0,0,1,
      1,1,1,1,1,1,0,1,
      1,1,1,1,1,1,1,1
    ];
    var MZ = 8;
    var wp = [
      [1.5,1.5],[2.5,1.5],[3.5,1.5],[4.5,1.5],[5.5,1.5],[6.5,1.5],
      [6.5,2.5],[6.5,3.5],
      [5.5,3.5],[4.5,3.5],[3.5,3.5],[2.5,3.5],[1.5,3.5],
      [1.5,4.5],[1.5,5.5],
      [2.5,5.5],[3.5,5.5],[4.5,5.5],[5.5,5.5],[6.5,5.5],
      [6.5,6.5]
    ];
    var totalSeg = wp.length - 1;
    var SPD = 10;
    var totalF = totalSeg * SPD;
    var pauseF = 24;
    var cycleF = totalF + pauseF;
    var t = frame % cycleF;
    var atGoal = t >= totalF;
    var si = atGoal ? totalSeg - 1 : Math.floor(t / SPD);
    var st = atGoal ? 1.0 : (t % SPD) / SPD;
    var ni = Math.min(si + 1, wp.length - 1);
    var px = wp[si][0] + (wp[ni][0] - wp[si][0]) * st;
    var py = wp[si][1] + (wp[ni][1] - wp[si][1]) * st;
    function segAng(i) {
      if (i < 0) i = 0;
      if (i >= totalSeg) i = totalSeg - 1;
      return Math.atan2(wp[i + 1][1] - wp[i][1], wp[i + 1][0] - wp[i][0]);
    }
    var ang = segAng(si);
    if (si < totalSeg - 1 && st > 0.55) {
      var na = segAng(si + 1);
      while (na - ang > Math.PI) na -= Math.PI * 2;
      while (na - ang < -Math.PI) na += Math.PI * 2;
      var bt = (st - 0.55) / 0.45;
      bt = bt * bt * (3 - 2 * bt);
      ang = ang + (na - ang) * bt * 0.5;
    }
    if (si > 0 && st < 0.45) {
      var pa = segAng(si - 1);
      while (pa - ang > Math.PI) pa -= Math.PI * 2;
      while (pa - ang < -Math.PI) pa += Math.PI * 2;
      var bt2 = 1 - st / 0.45;
      bt2 = bt2 * bt2 * (3 - 2 * bt2);
      ang = ang + (pa - ang) * bt2 * 0.5;
    }
    var bob = atGoal ? 0 : Math.sin(frame * 0.25) * 0.6;
    var halfH = Math.floor(h / 2);
    var FOV = 1.047;
    var halfFOV = FOV / 2;

    // Ceiling + floor
    ctx.fillStyle = '#0e0e18';
    ctx.fillRect(0, 0, w, halfH);
    ctx.fillStyle = '#28283a';
    ctx.fillRect(0, halfH, w, h - halfH);
    for (var fl = 0; fl < 4; fl++) {
      var fy = halfH + 3 + fl * (3 + fl);
      if (fy >= h) break;
      ctx.fillStyle = 'rgba(60,60,80,0.15)';
      ctx.fillRect(0, fy, w, 1);
    }

    // Raycast walls with texture (mortar seams + brick band)
    var depth = new Array(w);
    for (var c = 0; c < w; c++) {
      var ra = ang - halfFOV + (c / w) * FOV;
      var rdx = Math.cos(ra);
      var rdy = Math.sin(ra);
      var mx = Math.floor(px), my = Math.floor(py);
      var ddx = Math.abs(1 / (rdx || 0.0001));
      var ddy = Math.abs(1 / (rdy || 0.0001));
      var sx, sy, sdx, sdy;
      if (rdx < 0) { sx = -1; sdx = (px - mx) * ddx; }
      else { sx = 1; sdx = (mx + 1 - px) * ddx; }
      if (rdy < 0) { sy = -1; sdy = (py - my) * ddy; }
      else { sy = 1; sdy = (my + 1 - py) * ddy; }
      var side = 0, hit = false;
      for (var stp = 0; stp < 16; stp++) {
        if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; }
        else { sdy += ddy; my += sy; side = 1; }
        if (mx >= 0 && mx < MZ && my >= 0 && my < MZ && maze[my * MZ + mx]) { hit = true; break; }
      }
      if (!hit) { depth[c] = 99; continue; }
      var dist = side === 0 ? sdx - ddx : sdy - ddy;
      if (dist < 0.05) dist = 0.05;
      depth[c] = dist;
      var wh = Math.floor(h * 0.85 / dist);
      var ds = Math.floor((h - wh) / 2 + bob);
      var de = ds + wh;
      var shade = Math.max(0.12, 1 - dist / 7);
      // mortar seam where the ray hits near a cell edge
      var hitPos = side === 0 ? py + dist * rdy : px + dist * rdx;
      var frac = hitPos - Math.floor(hitPos);
      if (frac < 0.05 || frac > 0.95 || Math.abs(frac - 0.5) < 0.03) shade *= 0.72;
      var base = side === 1 ? [90, 152, 210] : [55, 110, 168];
      var r = Math.floor(base[0] * shade);
      var g = Math.floor(base[1] * shade);
      var b = Math.floor(base[2] * shade);
      var y0 = Math.max(0, ds), y1 = Math.min(h, de);
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      ctx.fillRect(c, y0, 1, y1 - y0);
      // horizontal brick bands
      if (wh > 8) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        var b1 = Math.floor(ds + wh * 0.33), b2 = Math.floor(ds + wh * 0.66);
        if (b1 > 0 && b1 < h) ctx.fillRect(c, b1, 1, 1);
        if (b2 > 0 && b2 < h) ctx.fillRect(c, b2, 1, 1);
      }
    }

    // Goal beacon (gold pillar visible down the final corridor)
    var gdx = 6.5 - px, gdy = 6.5 - py;
    var gDist = Math.sqrt(gdx * gdx + gdy * gdy);
    if (gDist > 0.3) {
      var gAng = Math.atan2(gdy, gdx) - ang;
      while (gAng > Math.PI) gAng -= Math.PI * 2;
      while (gAng < -Math.PI) gAng += Math.PI * 2;
      if (Math.abs(gAng) < halfFOV) {
        var gc = Math.floor((gAng + halfFOV) / FOV * w);
        if (gc >= 0 && gc < w && gDist < depth[gc] + 0.4) {
          var gh = Math.min(h, Math.floor(h * 0.55 / gDist));
          var gw2 = Math.max(2, Math.floor(gh / 6));
          var gy0 = Math.floor(h / 2 - gh / 2 + bob);
          var pulse = 0.55 + 0.35 * Math.sin(frame * 0.25);
          ctx.fillStyle = 'rgba(255,215,0,' + pulse + ')';
          ctx.fillRect(gc - Math.floor(gw2 / 2), gy0, gw2, gh);
          ctx.fillStyle = 'rgba(255,255,200,' + pulse + ')';
          ctx.fillRect(gc - Math.floor(gw2 / 2), gy0, gw2, 2);
          // sparkle above
          if (frame % 8 < 4) ctx.fillRect(gc, Math.max(0, gy0 - 3), 1, 1);
        }
      }
    }

    // Edge vignette
    for (var vg = 0; vg < 5; vg++) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.16 - vg * 0.03) + ')';
      ctx.fillRect(vg, 0, 1, h);
      ctx.fillRect(w - 1 - vg, 0, 1, h);
    }

    // Crosshair
    var chx = Math.floor(w / 2), chy = halfH;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(chx - 2, chy, 5, 1);
    ctx.fillRect(chx, chy - 2, 1, 5);

    // Minimap
    var ms = Math.min(16, Math.floor(w * 0.2));
    var mmx = w - ms - 2, mmy = 2;
    var cs = ms / MZ;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(mmx - 1, mmy - 1, ms + 2, ms + 2);
    for (var ry = 0; ry < MZ; ry++) {
      for (var rx = 0; rx < MZ; rx++) {
        if (maze[ry * MZ + rx]) {
          ctx.fillStyle = '#3a5878';
          ctx.fillRect(Math.floor(mmx + rx * cs), Math.floor(mmy + ry * cs), Math.ceil(cs), Math.ceil(cs));
        }
      }
    }
    ctx.fillStyle = '#0f0';
    ctx.fillRect(Math.floor(mmx + px * cs) - 1, Math.floor(mmy + py * cs) - 1, 2, 2);
    if (frame % 16 < 10) {
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(Math.floor(mmx + 6.5 * cs) - 1, Math.floor(mmy + 6.5 * cs) - 1, 2, 2);
    }

    // Goal overlay
    if (atGoal) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, halfH - 5, w, 10);
      ctx.fillStyle = '#ffd700';
      var tx = Math.floor(w / 2) - 10, ty = halfH - 2;
      ctx.fillRect(tx,ty,3,1); ctx.fillRect(tx,ty,1,5); ctx.fillRect(tx,ty+4,3,1); ctx.fillRect(tx+2,ty+2,1,3);
      tx += 4;
      ctx.fillRect(tx,ty,3,1); ctx.fillRect(tx,ty,1,5); ctx.fillRect(tx,ty+4,3,1); ctx.fillRect(tx+2,ty,1,5);
      tx += 4;
      ctx.fillRect(tx,ty,3,1); ctx.fillRect(tx,ty,1,5); ctx.fillRect(tx+2,ty,1,5); ctx.fillRect(tx,ty+2,3,1);
      tx += 4;
      ctx.fillRect(tx,ty,1,5); ctx.fillRect(tx,ty+4,3,1);
      tx += 4;
      ctx.fillRect(tx,ty,1,3); ctx.fillRect(tx,ty+4,1,1);
      // confetti
      for (var cf = 0; cf < 8; cf++) {
        var cfx = (cf * 11 + frame * 1.3) % w;
        var cfy = ((cf * 7 + frame * 2) % (halfH - 6));
        ctx.fillStyle = ['#ffd700', '#ff71ce', '#00fff0', '#7dff8a'][cf % 4];
        ctx.fillRect(Math.floor(cfx), Math.floor(cfy), 1, 1);
      }
    }
  }

  // Animation: Sunny City Walk (v2: the camera actually walks — 5-layer parallax)
  function animCity(ctx, w, h, frame) {
    var ground = h - 8;
    var scroll = frame * 0.55; // walking pace

    // Sky gradient
    ctx.fillStyle = '#58b0e8';
    ctx.fillRect(0, 0, w, Math.floor(h * 0.25));
    ctx.fillStyle = '#70c0f0';
    ctx.fillRect(0, Math.floor(h * 0.25), w, Math.floor(h * 0.15));
    ctx.fillStyle = '#90d0f8';
    ctx.fillRect(0, Math.floor(h * 0.4), w, ground - Math.floor(h * 0.4));

    // Sun (fixed — infinitely far)
    ctx.fillStyle = '#ffe860';
    ctx.fillRect(w - 14, 2, 5, 5);
    ctx.fillRect(w - 15, 3, 7, 3);
    ctx.fillRect(w - 13, 1, 3, 1);
    ctx.fillRect(w - 13, 7, 3, 1);
    if (Math.sin(frame * 0.1) > 0) {
      ctx.fillStyle = '#fff4a0';
      ctx.fillRect(w - 17, 4, 1, 1);
      ctx.fillRect(w - 9, 4, 1, 1);
      ctx.fillRect(w - 12, 0, 1, 1);
      ctx.fillRect(w - 12, 8, 1, 1);
    }

    // Clouds (own drift + slight parallax)
    var clouds = [[8, 3, 8], [30, 5, 10], [55, 2, 7], [75, 6, 9]];
    for (var ci = 0; ci < clouds.length; ci++) {
      var ccx = (clouds[ci][0] + frame * 0.08 - scroll * 0.05 + ci * 5) % (w + 16);
      if (ccx < 0) ccx += w + 16;
      ccx -= 8;
      var ccy = clouds[ci][1], cw = clouds[ci][2];
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.floor(ccx), ccy, cw, 2);
      ctx.fillRect(Math.floor(ccx) + 1, ccy - 1, cw - 2, 1);
      ctx.fillRect(Math.floor(ccx) + 2, ccy + 2, cw - 3, 1);
    }

    // --- parallax layers: each pattern is w wide, drawn twice ---
    function layerOff(par) {
      var o = -(scroll * par) % w;
      if (o > 0) o -= w;
      return Math.floor(o);
    }

    // Mountains (0.12x)
    var mOff = layerOff(0.12);
    var mts = [[0,12],[10,16],[22,10],[32,18],[44,13],[56,17],[68,11],[76,14]];
    var snow = [[12,31,13,32],[34,33,35,34],[58,32,59,33]];
    for (var rep = 0; rep < 2; rep++) {
      var bx0 = mOff + rep * w;
      ctx.fillStyle = '#78a8c0';
      for (var mi = 0; mi < mts.length; mi++) {
        var mx = mts[mi][0], mh = mts[mi][1];
        for (var my = 0; my < mh; my++) {
          var mw = Math.max(1, Math.floor((mh - my) * 1.2));
          ctx.fillRect(bx0 + mx + my, ground - 16 - mh + my, mw, 1);
        }
      }
      ctx.fillStyle = '#e0f0ff';
      for (var sn = 0; sn < snow.length; sn++) {
        ctx.fillRect(bx0 + snow[sn][0], ground - snow[sn][1], 3, 1);
        ctx.fillRect(bx0 + snow[sn][2], ground - snow[sn][3], 2, 1);
      }
    }

    // Distant tree line (0.25x)
    var tlOff = layerOff(0.25);
    for (var rep2 = 0; rep2 < 2; rep2++) {
      var bx1 = tlOff + rep2 * w;
      for (var ti = 0; ti < w; ti += 5) {
        var th = 3 + ((ti * 7) % 4);
        ctx.fillStyle = '#408040';
        ctx.fillRect(bx1 + ti, ground - 16 - th, 4, th);
        ctx.fillStyle = '#358035';
        ctx.fillRect(bx1 + ti + 1, ground - 16 - th - 1, 2, 1);
      }
    }

    // Buildings (0.45x)
    var bOff = layerOff(0.45);
    var blds = [
      { x: 3, bw: 6, bh: 18, color: '#d8c8b0' },
      { x: 12, bw: 5, bh: 14, color: '#c0b8a8' },
      { x: 24, bw: 7, bh: 22, color: '#b8b0a0' },
      { x: 38, bw: 5, bh: 12, color: '#d0c0a8' },
      { x: 50, bw: 8, bh: 20, color: '#c8bca8' },
      { x: 64, bw: 6, bh: 16, color: '#d8d0b8' },
      { x: 74, bw: 5, bh: 13, color: '#c0b8a0' }
    ];
    for (var rep3 = 0; rep3 < 2; rep3++) {
      var bx2 = bOff + rep3 * w;
      for (var bi = 0; bi < blds.length; bi++) {
        var b = blds[bi];
        ctx.fillStyle = b.color;
        ctx.fillRect(bx2 + b.x, ground - b.bh, b.bw, b.bh);
        ctx.fillStyle = '#a09080';
        ctx.fillRect(bx2 + b.x - 1, ground - b.bh - 1, b.bw + 2, 2);
        for (var wy = 3; wy < b.bh - 2; wy += 4) {
          for (var wx = 1; wx < b.bw - 1; wx += 3) {
            ctx.fillStyle = '#80c8e8';
            ctx.fillRect(bx2 + b.x + wx, ground - b.bh + wy, 2, 2);
            ctx.fillStyle = '#b0e0f8';
            ctx.fillRect(bx2 + b.x + wx, ground - b.bh + wy, 1, 1);
          }
        }
      }
    }

    // Trees (0.7x)
    var trOff = layerOff(0.7);
    var trees = [
      { x: 10, trunk: 4, crown: 6, type: 0 },
      { x: 20, trunk: 5, crown: 7, type: 1 },
      { x: 33, trunk: 3, crown: 5, type: 0 },
      { x: 45, trunk: 6, crown: 8, type: 1 },
      { x: 59, trunk: 4, crown: 6, type: 0 },
      { x: 70, trunk: 5, crown: 7, type: 1 }
    ];
    for (var rep4 = 0; rep4 < 2; rep4++) {
      var bx3 = trOff + rep4 * w;
      for (var t4 = 0; t4 < trees.length; t4++) {
        var tr = trees[t4];
        var sway = Math.sin(frame * 0.04 + t4 * 1.7) * 0.5;
        ctx.fillStyle = '#806040';
        ctx.fillRect(bx3 + tr.x + 1, ground - tr.trunk, 2, tr.trunk);
        if (tr.type === 0) {
          ctx.fillStyle = '#30a040';
          ctx.fillRect(bx3 + tr.x - 1 + Math.floor(sway), ground - tr.trunk - tr.crown + 1, tr.crown, tr.crown - 1);
          ctx.fillRect(bx3 + tr.x + Math.floor(sway), ground - tr.trunk - tr.crown, tr.crown - 2, tr.crown);
          ctx.fillStyle = '#40b850';
          ctx.fillRect(bx3 + tr.x + Math.floor(sway), ground - tr.trunk - tr.crown + 2, tr.crown - 2, 2);
        } else {
          ctx.fillStyle = '#207030';
          for (var ly = 0; ly < tr.crown; ly++) {
            var lw = Math.max(1, tr.crown - ly);
            ctx.fillRect(bx3 + tr.x + 2 - Math.floor(lw / 2) + Math.floor(sway), ground - tr.trunk - tr.crown + ly, lw, 1);
          }
          ctx.fillStyle = '#308040';
          ctx.fillRect(bx3 + tr.x + 1 + Math.floor(sway), ground - tr.trunk - tr.crown + 2, 2, 2);
        }
      }
    }

    // Grass / sidewalk / road
    ctx.fillStyle = '#50a850';
    ctx.fillRect(0, ground, w, 2);
    ctx.fillStyle = '#60b860';
    ctx.fillRect(0, ground, w, 1);
    ctx.fillStyle = '#c8c0b0';
    ctx.fillRect(0, ground + 2, w, 2);
    // sidewalk cracks scroll at full speed
    ctx.fillStyle = '#b0a898';
    var ckOff = -(scroll % 9);
    for (var ck = ckOff; ck < w; ck += 9) ctx.fillRect(Math.floor(ck), ground + 2, 1, 2);
    ctx.fillStyle = '#606068';
    ctx.fillRect(0, ground + 4, w, 4);
    ctx.fillStyle = '#e0d868';
    var dashOff = -(scroll % 12);
    for (var rx = dashOff; rx < w; rx += 12) ctx.fillRect(Math.floor(rx), ground + 6, 5, 1);

    // Flowers (1x)
    var fOff = layerOff(1);
    var flowers = [[6,0,'#ff6080'],[15,1,'#ffb040'],[28,0,'#e060e0'],[42,1,'#ff6080'],[53,0,'#ffb040'],[67,1,'#e060e0'],[77,0,'#ff6080']];
    for (var rep5 = 0; rep5 < 2; rep5++) {
      var bx4 = fOff + rep5 * w;
      for (var fi = 0; fi < flowers.length; fi++) {
        var fl = flowers[fi];
        ctx.fillStyle = fl[2];
        ctx.fillRect(bx4 + fl[0], ground + fl[1], 1, 1);
        ctx.fillStyle = '#40a040';
        ctx.fillRect(bx4 + fl[0], ground + fl[1] + 1, 1, 1);
      }
    }

    // Butterflies near the flowers
    for (var bf = 0; bf < 2; bf++) {
      var bfx = 20 + bf * 34 + Math.sin(frame * 0.07 + bf * 3) * 8;
      var bfy = ground - 3 + Math.sin(frame * 0.13 + bf * 1.7) * 2;
      var wingsUp = Math.floor(frame / 2 + bf) % 2;
      ctx.fillStyle = bf ? '#ffb040' : '#e060e0';
      if (wingsUp) ctx.fillRect(Math.floor(bfx), Math.floor(bfy) - 1, 1, 2);
      else { ctx.fillRect(Math.floor(bfx) - 1, Math.floor(bfy), 1, 1); ctx.fillRect(Math.floor(bfx) + 1, Math.floor(bfy), 1, 1); }
      ctx.fillStyle = '#333';
      ctx.fillRect(Math.floor(bfx), Math.floor(bfy), 1, 1);
    }

    // Cars on the road (world-relative speeds)
    var carX = ((frame * 1.1 - scroll) % (w + 24) + (w + 24)) % (w + 24) - 12;
    var cxi = Math.floor(carX);
    ctx.fillStyle = '#3070c0';
    ctx.fillRect(cxi, ground + 4, 8, 3);
    ctx.fillRect(cxi + 1, ground + 3, 6, 1);
    ctx.fillStyle = '#80c8f0';
    ctx.fillRect(cxi + 2, ground + 3, 2, 1);
    ctx.fillRect(cxi + 5, ground + 3, 2, 1);
    ctx.fillStyle = '#222';
    ctx.fillRect(cxi + 1, ground + 7, 2, 1);
    ctx.fillRect(cxi + 6, ground + 7, 2, 1);
    var carX2 = w + 12 - (((frame * 0.9 + scroll) % (w + 24)) + (w + 24)) % (w + 24);
    var cx2 = Math.floor(carX2);
    ctx.fillStyle = '#c03030';
    ctx.fillRect(cx2, ground + 4, 7, 3);
    ctx.fillRect(cx2 + 1, ground + 3, 5, 1);
    ctx.fillStyle = '#f0c080';
    ctx.fillRect(cx2 + 1, ground + 3, 2, 1);
    ctx.fillRect(cx2 + 4, ground + 3, 2, 1);
    ctx.fillStyle = '#222';
    ctx.fillRect(cx2, ground + 7, 2, 1);
    ctx.fillRect(cx2 + 5, ground + 7, 2, 1);
    // Bus (rare, long)
    var busPhase = ((frame * 0.8 - scroll * 0.4) % (w * 4) + w * 4) % (w * 4);
    if (busPhase < w + 30) {
      var bux = Math.floor(busPhase) - 15;
      ctx.fillStyle = '#d8a030';
      ctx.fillRect(bux, ground + 3, 14, 4);
      ctx.fillStyle = '#90d0e8';
      for (var bw2 = 0; bw2 < 4; bw2++) ctx.fillRect(bux + 1 + bw2 * 3, ground + 4, 2, 1);
      ctx.fillStyle = '#222';
      ctx.fillRect(bux + 2, ground + 7, 2, 1);
      ctx.fillRect(bux + 10, ground + 7, 2, 1);
    }

    // Birds
    for (var bdi = 0; bdi < 3; bdi++) {
      var birdX = (bdi * 25 + frame * 0.3 + bdi * 11) % (w + 10) - 5;
      var birdY = 6 + bdi * 3 + Math.sin(frame * 0.1 + bdi * 2) * 2;
      var wingUp = Math.sin(frame * 0.2 + bdi * 1.5) > 0;
      ctx.fillStyle = '#333';
      ctx.fillRect(Math.floor(birdX), Math.floor(birdY), 1, 1);
      if (wingUp) {
        ctx.fillRect(Math.floor(birdX) - 1, Math.floor(birdY) - 1, 1, 1);
        ctx.fillRect(Math.floor(birdX) + 1, Math.floor(birdY) - 1, 1, 1);
      } else {
        ctx.fillRect(Math.floor(birdX) - 1, Math.floor(birdY) + 1, 1, 1);
        ctx.fillRect(Math.floor(birdX) + 1, Math.floor(birdY) + 1, 1, 1);
      }
    }

    // Walking companion: person + dog on a leash (walking in place, world scrolls)
    var pxp = 26;
    var step = (Math.floor(frame * 0.3) % 2);
    var bob2 = (Math.floor(frame * 0.3) % 4) === 1 ? -1 : 0;
    ctx.fillStyle = '#504040';
    ctx.fillRect(pxp + 1, ground - 7 + bob2, 2, 2);  // head
    ctx.fillRect(pxp, ground - 5 + bob2, 4, 4);      // body
    ctx.fillRect(pxp + 3, ground - 4 + bob2, 2, 1);  // arm toward leash
    if (step) {
      ctx.fillRect(pxp, ground - 1, 1, 3);
      ctx.fillRect(pxp + 2, ground - 1, 1, 2);
    } else {
      ctx.fillRect(pxp + 2, ground - 1, 1, 3);
      ctx.fillRect(pxp, ground - 1, 1, 2);
    }
    // leash
    ctx.fillStyle = '#8a6a4a';
    ctx.fillRect(pxp + 5, ground - 3 + bob2, 2, 1);
    ctx.fillRect(pxp + 7, ground - 2, 2, 1);
    // dog
    var dogBob = (Math.floor(frame * 0.35) % 4) === 2 ? -1 : 0;
    var dstep = Math.floor(frame * 0.35) % 2;
    ctx.fillStyle = '#b08850';
    ctx.fillRect(pxp + 9, ground - 2 + dogBob, 5, 2);          // body
    ctx.fillRect(pxp + 13, ground - 4 + dogBob, 2, 3);         // head
    ctx.fillRect(pxp + 14, ground - 5 + dogBob, 1, 1);         // ear
    var dtw = Math.sin(frame * 0.4) > 0 ? -1 : 0;
    ctx.fillRect(pxp + 8, ground - 3 + dogBob + dtw, 1, 1);    // wagging tail
    ctx.fillStyle = '#806038';
    if (dstep) { ctx.fillRect(pxp + 9, ground, 1, 1); ctx.fillRect(pxp + 13, ground, 1, 1); }
    else { ctx.fillRect(pxp + 10, ground, 1, 1); ctx.fillRect(pxp + 12, ground, 1, 1); }

    // Foreground lamppost (1.4x — sweeps past quickly, sells the depth)
    var lpOff = -(scroll * 1.4) % (w * 2);
    if (lpOff > 0) lpOff -= w * 2;
    var lpx = Math.floor(lpOff + w * 1.5);
    if (lpx > -4 && lpx < w + 2) {
      ctx.fillStyle = '#3a3a44';
      ctx.fillRect(lpx, ground - 26, 2, 28);
      ctx.fillRect(lpx - 2, ground - 27, 6, 2);
      ctx.fillStyle = '#ffe890';
      ctx.fillRect(lpx - 1, ground - 25, 4, 1);
    }
  }

  // Animation: VTuber Stream (v2: lip sync, hair sway, superchats, sub alerts)
  function animVtuber(ctx, w, h, frame) {
    // Background: room gradient + cycling LED strip
    ctx.fillStyle = '#1a0828';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#280840';
    ctx.fillRect(0, Math.floor(h * 0.3), w, h - Math.floor(h * 0.3));
    ctx.fillStyle = 'hsl(' + ((frame * 4) % 360) + ',80%,55%)';
    ctx.fillRect(0, 0, w, 1);
    ctx.fillStyle = 'hsla(' + ((frame * 4) % 360) + ',80%,55%,0.25)';
    ctx.fillRect(0, 1, w, 2);
    // Poster on wall
    ctx.fillStyle = '#3a1a55';
    ctx.fillRect(5, 6, 10, 13);
    ctx.fillStyle = '#ff80b0';
    ctx.fillRect(8, 9, 4, 4);
    ctx.fillRect(9, 8, 2, 6);
    ctx.fillStyle = '#c0c0e0';
    ctx.fillRect(7, 15, 6, 1);
    ctx.fillRect(8, 17, 4, 1);

    // Sparkles
    for (var pi = 0; pi < 8; pi++) {
      var ppx = (pi * 11 + Math.floor(frame * 0.3 + pi * 7)) % w;
      var ppy = (pi * 8 + Math.floor(frame * 0.2 + pi * 13)) % h;
      if (Math.sin(frame * 0.15 + pi * 1.5) > 0) {
        ctx.fillStyle = pi % 2 === 0 ? '#ff80c0' : '#80c0ff';
        ctx.fillRect(ppx, ppy, 1, 1);
      }
    }

    var cx = Math.floor(w / 2) - 10;
    var cy = Math.floor(h * 0.2);
    var breathe = Math.sin(frame * 0.08) * 0.5;
    var hairSway = Math.round(Math.sin(frame * 0.07));

    // Hair back + swaying side strands
    ctx.fillStyle = '#ff80b0';
    ctx.fillRect(cx - 1, cy - 1, 22, 4);
    ctx.fillRect(cx - 2, cy + 2, 24, 6);
    ctx.fillRect(cx - 2, cy + 7, 24, 12);
    ctx.fillRect(cx - 3 + hairSway, cy + 4, 3, 16);
    ctx.fillRect(cx + 20 - hairSway, cy + 4, 3, 16);
    ctx.fillStyle = '#f070a0';
    ctx.fillRect(cx - 3 + hairSway, cy + 17, 3, 3);
    ctx.fillRect(cx + 20 - hairSway, cy + 17, 3, 3);
    // Ahoge (bouncing single strand)
    var ah = Math.abs(Math.sin(frame * 0.1)) * 2;
    ctx.fillStyle = '#ff90b8';
    ctx.fillRect(cx + 9, cy - 5 - Math.floor(ah), 2, 2);
    ctx.fillRect(cx + 10, cy - 3 - Math.floor(ah), 1, 2 + Math.floor(ah));
    // Bangs
    ctx.fillRect(cx, cy, 20, 3);
    ctx.fillRect(cx - 1, cy + 1, 4, 3);
    ctx.fillRect(cx + 17, cy + 1, 4, 3);

    // Face
    ctx.fillStyle = '#ffe0d0';
    ctx.fillRect(cx + 2, cy + 3, 16, 12);
    ctx.fillRect(cx + 1, cy + 5, 18, 8);
    ctx.fillRect(cx + 3, cy + 2, 14, 1);

    // Eyes: blink + occasional wink
    var blink = (frame % 90) < 3;
    var wink = (frame % 210) < 8;
    function eye(ex, closed) {
      if (closed) {
        ctx.fillStyle = '#2050a0';
        ctx.fillRect(ex, cy + 8, 4, 1);
        return;
      }
      ctx.fillStyle = '#2050a0';
      ctx.fillRect(ex, cy + 6, 4, 4);
      ctx.fillStyle = '#3070d0';
      ctx.fillRect(ex + 1, cy + 6, 2, 3);
      ctx.fillStyle = '#fff';
      var hl = Math.floor(frame / 20) % 2; // drifting highlight
      ctx.fillRect(ex + hl, cy + 6, 2, 2);
      ctx.fillStyle = '#111';
      ctx.fillRect(ex + 1, cy + 7, 2, 2);
    }
    eye(cx + 4, blink);
    eye(cx + 12, blink || wink);

    // Mouth: 3-state lip sync
    var talkPhase = Math.sin(frame * 0.13) > -0.25;
    var mState = talkPhase ? Math.floor(frame / 3) % 3 : 0;
    ctx.fillStyle = '#e07080';
    if (mState === 0) {
      ctx.fillRect(cx + 8, cy + 12, 4, 1);
    } else if (mState === 1) {
      ctx.fillRect(cx + 8, cy + 12, 4, 2);
      ctx.fillStyle = '#c05060';
      ctx.fillRect(cx + 9, cy + 13, 2, 1);
    } else {
      ctx.fillRect(cx + 8, cy + 11, 4, 3);
      ctx.fillStyle = '#c05060';
      ctx.fillRect(cx + 9, cy + 12, 2, 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx + 9, cy + 11, 2, 1);
    }

    // Blush
    ctx.fillStyle = 'rgba(255,100,120,0.3)';
    ctx.fillRect(cx + 2, cy + 10, 3, 2);
    ctx.fillRect(cx + 15, cy + 10, 3, 2);

    // Cat ears (twitch with the beat)
    var earTw = (frame % 48) < 4 ? 1 : 0;
    ctx.fillStyle = '#ff80b0';
    ctx.fillRect(cx, cy - 3 + earTw, 4, 3);
    ctx.fillRect(cx + 1, cy - 4 + earTw, 2, 2);
    ctx.fillRect(cx + 16, cy - 3, 4, 3);
    ctx.fillRect(cx + 17, cy - 4, 2, 2);
    ctx.fillStyle = '#ffa0c0';
    ctx.fillRect(cx + 1, cy - 2 + earTw, 2, 2);
    ctx.fillRect(cx + 17, cy - 2, 2, 2);

    // Body / outfit
    var by = cy + 15 + Math.floor(breathe);
    ctx.fillStyle = '#4020a0';
    ctx.fillRect(cx + 1, by, 18, 10);
    ctx.fillRect(cx + 3, by - 1, 14, 2);
    ctx.fillStyle = '#5a35c0';
    ctx.fillRect(cx + 1, by, 18, 1);
    ctx.fillStyle = '#ff5090';
    ctx.fillRect(cx + 7, by, 6, 2);
    ctx.fillRect(cx + 9, by + 2, 2, 2);

    // Arms: wave, or hold a peace sign every ~8s
    ctx.fillStyle = '#ffe0d0';
    var peace = (frame % 96) < 22;
    if (peace) {
      ctx.fillRect(cx - 2, by - 4, 3, 8);
      ctx.fillRect(cx - 3, by - 7, 1, 3); // finger V
      ctx.fillRect(cx - 1, by - 7, 1, 3);
    } else {
      var wave = Math.sin(frame * 0.12) * 2;
      ctx.fillRect(cx - 2, by + 2 + Math.floor(wave), 3, 6);
      ctx.fillRect(cx - 3, by + 1 + Math.floor(wave), 2, 3);
    }
    ctx.fillRect(cx + 19, by + 4, 3, 5);

    // Floating hearts (right side)
    for (var ht = 0; ht < 3; ht++) {
      var hy = h - ((frame * 0.7 + ht * 17) % (h + 8));
      var hx = w - 8 + Math.sin(frame * 0.1 + ht * 2) * 2;
      ctx.fillStyle = 'rgba(255,110,160,' + Math.min(0.8, hy / h + 0.2) + ')';
      ctx.fillRect(Math.floor(hx), Math.floor(hy), 1, 1);
      ctx.fillRect(Math.floor(hx) + 2, Math.floor(hy), 1, 1);
      ctx.fillRect(Math.floor(hx), Math.floor(hy) + 1, 3, 1);
      ctx.fillRect(Math.floor(hx) + 1, Math.floor(hy) + 2, 1, 1);
    }

    // Chat box: smooth scrolling rows, gold superchats
    var cbx = w - 24, cby = h - 19;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cbx, cby, 22, 17);
    ctx.fillStyle = '#555';
    ctx.fillRect(cbx, cby, 22, 1);
    var chatColors = ['#ff80a0','#80ff80','#80c0ff','#ffff80','#c080ff'];
    var rowH = 4;
    var scrollY = (frame % 14) / 14 * rowH;
    for (var ci2 = 0; ci2 < 5; ci2++) {
      var msgIdx = Math.floor(frame / 14) + ci2;
      var chatY = Math.floor(cby + 2 + ci2 * rowH - scrollY);
      if (chatY < cby + 1 || chatY > cby + 14) continue;
      var isSuper = msgIdx % 9 === 4;
      if (isSuper) {
        ctx.fillStyle = '#c8a020';
        ctx.fillRect(cbx + 1, chatY, 20, 3);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(cbx + 1, chatY, 20, 1);
        ctx.fillStyle = '#604808';
        ctx.fillRect(cbx + 2, chatY + 1, 6, 1);
        // shine sweep
        var shx2 = cbx + 1 + ((frame * 1.5) % 20);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(Math.floor(shx2), chatY, 1, 3);
      } else {
        ctx.fillStyle = chatColors[msgIdx % 5];
        ctx.fillRect(cbx + 1, chatY, 2, 2);
        ctx.fillStyle = '#999';
        var msgW = 6 + ((msgIdx * 7) % 9);
        ctx.fillRect(cbx + 4, chatY, msgW, 1);
        ctx.fillRect(cbx + 4, chatY + 1, Math.max(3, msgW - 4), 1);
      }
    }

    // Sub alert (every ~12s)
    if ((frame % 144) < 22) {
      var at = Math.min(1, (frame % 144) / 4);
      var ay = Math.floor(2 + at * 4);
      ctx.fillStyle = 'rgba(255,224,102,0.92)';
      ctx.fillRect(Math.floor(w / 2) - 16, ay, 32, 8);
      ctx.fillStyle = '#604808';
      ctx.font = '5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('+1 SUB!', Math.floor(w / 2), ay + 6);
      ctx.fillStyle = '#fff';
      if (frame % 6 < 3) {
        ctx.fillRect(Math.floor(w / 2) - 14, ay + 2, 1, 1);
        ctx.fillRect(Math.floor(w / 2) + 13, ay + 4, 1, 1);
      }
    }

    // LIVE badge (pulsing dot)
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w - 20, 3, 18, 6);
    ctx.fillStyle = (Math.floor(frame / 6) % 2) ? '#ff3030' : '#c01818';
    ctx.fillRect(w - 18, 5, 2, 2);
    ctx.fillStyle = '#fff';
    ctx.font = '5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', w - 14, 8);

    // Name tag
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, h - 7, 32, 7);
    ctx.fillStyle = '#ff80c0';
    ctx.fillRect(1, h - 6, 1, 5);
    ctx.fillStyle = '#fff';
    ctx.font = '5px monospace';
    ctx.fillText('Miko Ch.', 4, h - 2);
  }

  // --- GEKKO FPS gameplay animation (v2: tracers, explosions, camera sway) ---
  function animGekko(ctx, w, h, frame) {
    var ox = Math.sin(frame * 0.05) * 2;      // camera sway
    var oy = Math.cos(frame * 0.07) * 1;
    var dash = (frame % 150) < 8;             // dash burst
    if (dash) ox += (frame % 150) - 4;

    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, w, h);
    var horizonY = Math.floor(h * 0.55 + oy);
    for (var sy = 0; sy < horizonY; sy += 3) {
      ctx.fillStyle = 'rgba(0,229,255,' + (0.03 + (sy / horizonY) * 0.06) + ')';
      ctx.fillRect(0, sy, w, 1);
    }
    ctx.fillStyle = 'rgba(0,229,255,0.15)';
    for (var gy = horizonY; gy < h; gy += 4) ctx.fillRect(0, gy, w, 1);
    var cx = w / 2 + ox;
    for (var gi = -6; gi <= 6; gi++) {
      var gx1 = cx + gi * 3;
      var gx2 = cx + gi * 12;
      ctx.fillStyle = 'rgba(0,229,255,0.1)';
      for (var py = horizonY; py < h; py++) {
        var t = (py - horizonY) / (h - horizonY);
        var px = Math.floor(gx1 + (gx2 - gx1) * t);
        if (px >= 0 && px < w) ctx.fillRect(px, py, 1, 1);
      }
    }
    // Distant island silhouettes
    ctx.fillStyle = '#10102a';
    ctx.fillRect(Math.floor(6 + ox * 0.4), horizonY - 7, 16, 4);
    ctx.fillRect(Math.floor(58 + ox * 0.4), horizonY - 9, 14, 5);
    ctx.fillStyle = 'rgba(0,229,255,0.4)';
    ctx.fillRect(Math.floor(6 + ox * 0.4), horizonY - 8, 16, 1);
    ctx.fillRect(Math.floor(58 + ox * 0.4), horizonY - 10, 14, 1);

    var chx = Math.floor(w / 2);
    var chy = Math.floor(h / 2) - 3;
    var muzX = chx, muzY = h - 13;

    // Enemies: per-enemy lifecycle (alive -> hit flash -> explosion -> respawn)
    var CYC = 140;
    for (var ei = 0; ei < 3; ei++) {
      var et = (frame + ei * 47) % CYC;
      var seed = ei * 137 + Math.floor((frame + ei * 47) / CYC) * 31;
      var baseX = 10 + (seed * 7) % (w - 26);
      var ex = Math.floor(baseX + Math.sin(frame * 0.06 + ei * 2) * 8 + ox * 0.7);
      var ey = Math.floor(horizonY - 16 - (seed % 7) + Math.sin(frame * 0.15 + ei) * 2 + oy);
      if (et < 100) {
        // alive: wyvern with flapping wings
        var flap = Math.floor(frame / 3 + ei) % 2;
        ctx.fillStyle = '#ff0060';
        ctx.fillRect(ex, ey, 6, 5);                    // body
        ctx.fillRect(ex + 5, ey - 1, 3, 3);            // head
        ctx.fillStyle = '#c00048';
        if (flap) {
          ctx.fillRect(ex - 1, ey - 4, 4, 4);          // wings up
          ctx.fillRect(ex + 4, ey - 4, 4, 4);
        } else {
          ctx.fillRect(ex - 2, ey + 2, 4, 3);          // wings down
          ctx.fillRect(ex + 5, ey + 2, 4, 3);
        }
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex + 6, ey, 1, 1);                // eye
      } else if (et < 104) {
        // hit flash + tracer from muzzle
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex - 1, ey - 2, 9, 8);
        var steps = 6;
        for (var ts2 = 0; ts2 < steps; ts2++) {
          var tx2 = muzX + (ex + 3 - muzX) * ts2 / steps;
          var ty2 = muzY + (ey + 2 - muzY) * ts2 / steps;
          ctx.fillStyle = ts2 % 2 ? '#00e5ff' : '#bffaff';
          ctx.fillRect(Math.floor(tx2), Math.floor(ty2), 2, 1);
        }
        // kill marker at crosshair
        ctx.fillStyle = '#ff4040';
        ctx.fillRect(chx - 4, chy - 4, 2, 2); ctx.fillRect(chx + 3, chy - 4, 2, 2);
        ctx.fillRect(chx - 4, chy + 3, 2, 2); ctx.fillRect(chx + 3, chy + 3, 2, 2);
      } else if (et < 122) {
        // explosion: expanding radial particles + score popup
        var bt2 = (et - 104) / 18;
        for (var pp = 0; pp < 8; pp++) {
          var pa = pp / 8 * Math.PI * 2;
          var pr = 2 + bt2 * 9;
          ctx.fillStyle = pp % 2 ? '#ff6040' : '#ffd040';
          ctx.globalAlpha = 1 - bt2;
          ctx.fillRect(Math.floor(ex + 3 + Math.cos(pa) * pr), Math.floor(ey + 2 + Math.sin(pa) * pr), 2, 2);
        }
        ctx.globalAlpha = 1 - bt2;
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex + 2, ey + 1, 3, 3);
        // +100 popup
        ctx.fillStyle = '#7dff8a';
        ctx.font = '5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+100', ex + 3, ey - 2 - bt2 * 6);
        ctx.globalAlpha = 1;
      }
    }

    // Crosshair (spreads when firing)
    var firing = false;
    for (var fe = 0; fe < 3; fe++) { if (((frame + fe * 47) % CYC) >= 100 && ((frame + fe * 47) % CYC) < 104) firing = true; }
    var sprd = firing ? 2 : 0;
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(chx - 5 - sprd, chy, 4, 1);
    ctx.fillRect(chx + 2 + sprd, chy, 4, 1);
    ctx.fillRect(chx, chy - 5 - sprd, 1, 4);
    ctx.fillRect(chx, chy + 2 + sprd, 1, 4);
    ctx.fillStyle = '#ff0060';
    ctx.fillRect(chx, chy, 1, 1);

    // Muzzle flash while firing
    if (firing) {
      ctx.fillStyle = '#ffff80';
      ctx.fillRect(chx - 1, h - 14, 3, 4);
      ctx.fillStyle = '#ff8020';
      ctx.fillRect(chx - 2, h - 12, 5, 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(chx, h - 13, 1, 2);
    }

    // Dash speedlines
    if (dash) {
      ctx.fillStyle = 'rgba(200,240,255,0.4)';
      for (var sl = 0; sl < 5; sl++) {
        var sly = 6 + sl * 9;
        ctx.fillRect(((sl * 31 + frame * 9) % w), sly, 10, 1);
      }
    }

    // Weapon viewmodel (sways opposite the camera)
    var wx2 = chx - Math.floor(ox * 0.6);
    ctx.fillStyle = '#1a1a30';
    ctx.fillRect(wx2 - 6, h - 10, 13, 10);
    ctx.fillStyle = '#252540';
    ctx.fillRect(wx2 - 5, h - 10, 11, 8);
    ctx.fillRect(wx2 - 3, h - 12, 7, 3);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(wx2 - 2, h - 11, 5, 1);

    // HUD: HP bar
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(1, h - 6, 24, 5);
    ctx.fillStyle = '#333';
    ctx.fillRect(2, h - 5, 22, 3);
    var hp = 14 + Math.floor(Math.sin(frame * 0.01) * 6);
    ctx.fillStyle = hp > 10 ? '#00e5ff' : '#ff0060';
    ctx.fillRect(2, h - 5, hp, 3);
    // HUD: ammo
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w - 22, h - 6, 21, 5);
    var ammo = 30 - (frame % 40);
    ctx.fillStyle = '#ff0060';
    ctx.fillRect(w - 21, h - 5, 1, 3);
    ctx.fillRect(w - 19, h - 5, 1, 3);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(w - 16, h - 4, Math.max(1, Math.floor(ammo / 2)), 1);
    // HUD: wave + combo
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(w - 26, 1, 25, 7);
    ctx.fillStyle = '#ff0060';
    ctx.fillRect(w - 25, 2, 2, 5);
    ctx.fillStyle = '#00e5ff';
    ctx.font = '5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('W' + (Math.floor(frame / 420) % 5 + 1) + ' x' + (Math.floor(frame / CYC) % 4 + 1), w - 22, 7);
    // HUD: score (counts up with kills)
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(1, 1, 22, 7);
    ctx.fillStyle = '#00e5ff';
    ctx.fillText(String(Math.floor(frame / CYC) * 300 + 2400), 3, 7);

    // Damage flash
    if (frame % 200 > 185) {
      ctx.fillStyle = 'rgba(255,0,96,0.15)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Video play button overlay pixel art
  var artPlay = [
    '..PP......',
    '..PPPP....',
    '..PPPPPP..',
    '..PPPPPP..',
    '..PPPP....',
    '..PP......'
  ];
  var palPlay = { P: 'rgba(255,255,255,0.8)' };

  // --- Pre-roll ad: TinyMart commercial (skippable) ---
  function animAd(ctx, w, h, frame) {
    ctx.fillStyle = '#1c1430';
    ctx.fillRect(0, 0, w, h);
    // sweeping diagonal stripes
    ctx.fillStyle = 'rgba(255,224,102,0.08)';
    for (var s = -2; s < 8; s++) {
      var sx = ((s * 18 + frame * 1.5) % (w + 40)) - 20;
      ctx.save();
      ctx.translate(sx, 0);
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(8, h); ctx.lineTo(16, 0); ctx.lineTo(8, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // bouncing product box
    var bob = Math.abs(Math.sin(frame * 0.18)) * 6;
    ctx.fillStyle = '#7dff8a';
    ctx.fillRect(34, 22 - bob, 12, 12);
    ctx.fillStyle = '#19401e';
    ctx.fillRect(39, 22 - bob, 2, 12);
    ctx.fillRect(34, 27 - bob, 12, 2);
    // sparkle
    if (frame % 14 < 4) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(48, 16 - bob, 2, 2);
      ctx.fillRect(31, 30 - bob, 2, 2);
    }
    ctx.textAlign = 'center';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#ffe066';
    ctx.fillText('TINYMART', w / 2, 10);
    ctx.font = '6px monospace';
    ctx.fillStyle = frame % 20 < 12 ? '#fff' : '#ffe066';
    ctx.fillText('MYSTERY BOX 99.99px', w / 2, 44);
    ctx.font = '5px monospace';
    ctx.fillStyle = '#888';
    ctx.fillText('Ad 1 of 1', 12, 8);
  }

  // --- GEKKO v2 trailer: dusk sky city, neon trims, dragon flyby ---
  function animGekkoV2(ctx, w, h, frame) {
    // dusk gradient sky
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1a1042');
    grad.addColorStop(0.55, '#fa7347');
    grad.addColorStop(0.75, '#4d1a4d');
    grad.addColorStop(1, '#26102e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // sun with shimmer
    ctx.fillStyle = '#ffd9a0';
    ctx.fillRect(56, 22 + Math.floor(Math.sin(frame * 0.05)), 8, 8);
    ctx.fillStyle = 'rgba(255,150,80,0.35)';
    ctx.fillRect(54, 20, 12, 12);
    // stars near top
    ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.3 * Math.sin(frame * 0.1)) + ')';
    ctx.fillRect(10, 4, 1, 1); ctx.fillRect(30, 7, 1, 1); ctx.fillRect(70, 3, 1, 1);
    // floating islands (silhouettes with neon edges)
    var isl = [
      { x: 4, y: 30, w: 22, c: '#00e5ff' },
      { x: 32, y: 36, w: 18, c: '#ff0060' },
      { x: 56, y: 32, w: 20, c: '#00e5ff' }
    ];
    for (var i = 0; i < isl.length; i++) {
      var o = isl[i];
      var fy = o.y + Math.sin(frame * 0.04 + i * 2) * 1.5;
      ctx.fillStyle = '#1c1432';
      ctx.fillRect(o.x, fy, o.w, 5);
      ctx.fillRect(o.x + 3, fy + 5, o.w - 6, 3);
      // buildings on island
      ctx.fillRect(o.x + 3, fy - 7, 4, 7);
      ctx.fillRect(o.x + o.w - 8, fy - 5, 5, 5);
      // neon edge (blinks slightly out of phase per island)
      ctx.fillStyle = (frame + i * 5) % 30 < 26 ? o.c : '#332244';
      ctx.fillRect(o.x, fy - 1, o.w, 1);
      // windows
      ctx.fillStyle = '#ffb060';
      if ((frame + i * 7) % 40 > 6) ctx.fillRect(o.x + 4, fy - 5, 1, 1);
      ctx.fillRect(o.x + o.w - 6, fy - 3, 1, 1);
    }
    // dragon flyby (silhouette, wings flap)
    var dx = ((frame * 0.7) % (w + 30)) - 15;
    var dy = 12 + Math.sin(frame * 0.1) * 2;
    var wing = Math.sin(frame * 0.4) * 3;
    ctx.fillStyle = '#0e0a1e';
    ctx.fillRect(dx, dy, 7, 2);              // body
    ctx.fillRect(dx + 6, dy - 1, 3, 2);      // head
    ctx.fillRect(dx + 1, dy - 1 - Math.max(0, wing), 4, 1 + Math.abs(wing)); // wing
    // logo flash every ~6s
    if (frame % 72 > 56) {
      ctx.textAlign = 'center';
      ctx.font = '9px monospace';
      ctx.fillStyle = '#00e5ff';
      ctx.fillText('GEKKO', w / 2, 24);
      ctx.font = '5px monospace';
      ctx.fillStyle = '#ff0060';
      ctx.fillText('DUSKFALL', w / 2, 32);
    }
  }

  // --- KAGE III trailer: rain on the mountain temple, falls, five-storey pagoda ---
  // the big strike at 0:14 lights the cave behind the falls (gold glint)
  function animKage3(ctx, w, h, frame) {
    var t = frame % 288;
    // lightning: far flickers + one close strike at 0:14 (frame 168)
    var flash = 0;
    if (t >= 30 && t < 33) flash = 0.35;
    else if (t >= 96 && t < 98) flash = 0.3;
    else if (t >= 214 && t < 216) flash = 0.4;
    else if (t >= 168 && t < 176) flash = 1 - (t - 168) / 8;
    // night sky (brightens on flash, silhouettes stay dark)
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, flash > 0 ? 'rgba(' + Math.round(40 + 120 * flash) + ',' + Math.round(44 + 124 * flash) + ',' + Math.round(70 + 140 * flash) + ',1)' : '#070912');
    grad.addColorStop(0.6, flash > 0 ? 'rgba(' + Math.round(30 + 90 * flash) + ',' + Math.round(36 + 96 * flash) + ',' + Math.round(56 + 110 * flash) + ',1)' : '#11162a');
    grad.addColorStop(1, '#1a2236');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // the close strike: jagged bolt over the gorge
    if (t >= 168 && t < 171) {
      ctx.fillStyle = '#f0f4ff';
      var bx = 30, by = 0;
      var zig = [[-2, 3], [1, 3], [-3, 4], [2, 3], [-2, 3]];
      for (var z = 0; z < zig.length; z++) {
        var nx = bx + zig[z][0], ny = by + zig[z][1];
        for (var s = 0; s <= zig[z][1]; s++) ctx.fillRect(Math.round(bx + (nx - bx) * s / zig[z][1]), by + s, 1, 1);
        bx = nx; by = ny;
      }
    }
    // far ridge
    ctx.fillStyle = '#151b2c';
    ctx.beginPath();
    ctx.moveTo(0, 30); ctx.lineTo(12, 24); ctx.lineTo(24, 19); ctx.lineTo(36, 26); ctx.lineTo(46, 24); ctx.lineTo(56, 21); ctx.lineTo(66, 27); ctx.lineTo(80, 24);
    ctx.lineTo(80, 50); ctx.lineTo(0, 50); ctx.closePath(); ctx.fill();
    // left cliff (the falls drop over its lip)
    ctx.fillStyle = '#0b0f1a';
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(17, 10); ctx.lineTo(20, 44); ctx.lineTo(0, 44); ctx.closePath(); ctx.fill();
    // temple cliff
    ctx.beginPath();
    ctx.moveTo(26, 50); ctx.lineTo(32, 40); ctx.lineTo(40, 36); ctx.lineTo(50, 28); ctx.lineTo(80, 22); ctx.lineTo(80, 50); ctx.closePath(); ctx.fill();
    // plunge pool
    ctx.fillStyle = '#0a1220';
    ctx.fillRect(0, 43, 30, 7);
    ctx.fillStyle = 'rgba(150,175,215,0.25)';
    for (var rp = 0; rp < 4; rp++) ctx.fillRect(2 + rp * 7 + Math.floor(Math.sin(frame * 0.2 + rp) * 1.5), 45 + (rp % 2) * 2, 3, 1);
    // cave behind the falls
    ctx.fillStyle = '#04060a';
    ctx.fillRect(11, 30, 4, 11);
    // waterfall: translucent sheet + streaks falling fast
    ctx.fillStyle = flash > 0.5 ? 'rgba(120,140,175,0.75)' : 'rgba(60,78,108,0.75)';
    ctx.fillRect(10, 10, 6, 33);
    ctx.fillStyle = flash > 0.5 ? '#e8f0ff' : '#9ab4d8';
    for (var fx = 0; fx < 6; fx++) {
      var off = (frame * 3 + fx * 7) % 9;
      for (var fy = 10 + off; fy < 43; fy += 9) ctx.fillRect(10 + fx, fy, 1, 3);
    }
    // what the strike shows behind the falls
    if (t >= 168 && t < 180) {
      ctx.fillStyle = t < 176 ? '#f2cc59' : 'rgba(217,179,77,0.5)';
      ctx.fillRect(12, 35, 2, 1);
      ctx.fillRect(13, 33, 1, 1);
    }
    // mist at the foot of the falls
    ctx.fillStyle = 'rgba(200,210,230,0.12)';
    for (var m = 0; m < 3; m++) ctx.fillRect(7 + m * 3 + Math.floor(Math.sin(frame * 0.15 + m * 2) * 2), 41 - (m % 2), 5, 2);
    // suspension bridge (sways a little)
    var sway = Math.sin(frame * 0.08) * 0.6;
    for (var bxp = 17; bxp <= 33; bxp++) {
      var k = (bxp - 17) / 16;
      var byp = Math.round(12 + 13 * k + (3 + sway) * Math.sin(Math.PI * k));
      ctx.fillStyle = '#3a3020';
      ctx.fillRect(bxp, byp, 1, 1);
      if (bxp % 3 === 0) { ctx.fillStyle = '#2a2a30'; ctx.fillRect(bxp, byp - 2, 1, 2); }
    }
    // main hall on stilts (kakezukuri)
    ctx.fillStyle = '#252c3e';
    var stilt = [10, 7, 4, 1];
    for (var st = 0; st < 4; st++) ctx.fillRect(35 + st * 4, 30, 1, stilt[st]);
    ctx.fillRect(35, 34, 9, 1);
    ctx.fillStyle = '#121828';
    ctx.fillRect(34, 24, 17, 6);
    ctx.fillStyle = '#1e2638';
    ctx.fillRect(37, 21, 11, 1);
    ctx.fillRect(35, 22, 15, 1);
    ctx.fillRect(32, 23, 21, 1);
    // paper windows (one flickers now and then)
    for (var wi = 0; wi < 4; wi++) {
      if ((frame + wi * 13) % 50 > 3) { ctx.fillStyle = '#ffb060'; ctx.fillRect(37 + wi * 3, 26, 1, 2); }
    }
    // hanging lantern at the eave
    ctx.fillStyle = '#ff9040';
    ctx.fillRect(52 + Math.round(Math.sin(frame * 0.12) * 0.6), 24, 1, 2);
    // five-storey pagoda
    var tiers = [[20, 13, 7], [17, 11, 6], [14, 10, 5], [11, 9, 5], [8, 8, 4]];
    for (var ti = 0; ti < tiers.length; ti++) {
      var ry = tiers[ti][0], rw = tiers[ti][1], bw = tiers[ti][2];
      ctx.fillStyle = '#121828';
      ctx.fillRect(66 - Math.floor(bw / 2), ry + 1, bw, 2);
      ctx.fillStyle = '#1e2638';
      ctx.fillRect(66 - Math.floor(rw / 2), ry, rw, 1);
    }
    ctx.fillStyle = '#121828';
    ctx.fillRect(62, 23, 9, 2);
    ctx.fillStyle = '#2a3040';
    ctx.fillRect(66, 2, 1, 6);
    // someone on the top roof: dark body, red scarf in the wind
    if (t >= 186) {
      ctx.fillStyle = flash > 0 ? '#0a0c14' : '#29304d';
      ctx.fillRect(68, 5, 1, 3);
      ctx.fillStyle = '#cc292e';
      var flap = Math.floor(frame / 3) % 2;
      ctx.fillRect(69, 5 + flap, 2, 1);
      if (flap) ctx.fillRect(71, 5, 1, 1);
    }
    // rain over everything
    ctx.fillStyle = flash > 0.5 ? 'rgba(230,236,255,0.5)' : 'rgba(160,180,220,0.35)';
    for (var r = 0; r < 46; r++) {
      var rx = (r * 37 + frame) % (w + 6) - 3;
      var ry2 = (r * 23 + frame * 4) % (h + 6) - 3;
      ctx.fillRect(rx, ry2, 1, 2);
      ctx.fillRect(rx - 1, ry2 + 2, 1, 1);
    }
    // logo at the end
    if (t >= 228) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 15, w, 19);
      ctx.font = '9px monospace';
      var wk = ctx.measureText('KAGE ').width, wi3 = ctx.measureText('III').width;
      var lx = Math.round((w - wk - wi3) / 2);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8d2a0';
      ctx.fillText('KAGE', lx, 25);
      ctx.fillStyle = '#d04050';
      ctx.fillText('III', lx + wk, 25);
      ctx.textAlign = 'center';
      ctx.font = '5px monospace';
      ctx.fillStyle = '#e8d2a0';
      ctx.fillText('TEMPLE', w / 2, 32);
    }
  }

  // Video list data
  // dur = seconds (at 12fps); Infinity-ish durations behave like livestreams/marathons
  var videoList = [
    { id: 'gekkov2', title: 'GEKKO v2 - Duskfall Trailer', ch: 'ArenaOfficial', chCol: '#ff0060', subs: '12K', age: 'NEW today', dur: 24, views: 302, likes: 88, anim: animGekkoV2,
      comments: [['PilotMomo', 'everything is purple now and i love it'], ['gravity_fan', 'fell off the map 6 times. worth it'], ['Kevin', 'first']] },
    { id: 'kage3', title: 'KAGE III - Mountain Temple Trailer', ch: 'ShinobiClan', chCol: '#cc292e', subs: '6.6K', age: '3 days ago', dur: 24, views: 1105, likes: 140, anim: animKage3,
      comments: [['wet_sandals', '0:14 look behind the falls'], ['sleepy_px', 'i loop this to fall asleep. 0:14 wakes me up every time'], ['monk_no_3', 'please stop climbing the pagoda'], ['Kevin', 'third']] },
    { id: 'fish', title: 'Relaxing Fish Tank', ch: 'AquariumFan', chCol: '#ff6030', subs: '3.1K', age: '2 weeks ago', dur: 32, views: 1243, likes: 211, anim: animFish,
      comments: [['sleepy_px', 'i play this every night to fall asleep'], ['FishFan99', 'the orange one is my favorite']] },
    { id: 'cat', title: 'Cat Does Nothing 10hr', ch: 'PixelPets', chCol: '#b08860', subs: '847', age: '847 days ago', dur: 36000, views: 847, likes: 847, anim: animCat,
      comments: [['mom', 'i watched the whole thing'], ['timestamp_guy', '4:32:17 he blinks'], ['Kevin', 'second']] },
    { id: 'stars', title: 'Space Screensaver', ch: 'CosmicVibes', chCol: '#8090ff', subs: '2.5K', age: '1 month ago', dur: 28, views: 2341, likes: 190, anim: animStars,
      comments: [['void_enjoyer', 'space is just pixels turned off']] },
    { id: 'piano', title: 'Piano Melody Loop', ch: 'TinyMusic', chCol: '#f0f0f0', subs: '901', age: '3 weeks ago', dur: 20, views: 458, likes: 77, anim: animPiano,
      comments: [['metronome', 'slightly off beat. subscribed']] },
    { id: 'sand', title: 'Sand Timer ASMR', ch: 'OddlyPixel', chCol: '#d8b848', subs: '5.0K', age: '5 days ago', dur: 30, views: 3102, likes: 402, anim: animSand,
      comments: [['grain_counter', 'there are 112 grains. i counted'], ['asmr_lord', 'so satisfying when it flips']] },
    { id: 'maze', title: '3D Maze Walkthrough', ch: 'MazeRunner', chCol: '#5a98d0', subs: '7.7K', age: '1 week ago', dur: 26, views: 5704, likes: 530, anim: animMaze,
      comments: [['lost_again', 'followed this and got MORE lost'], ['speedrun_kid', 'wall hugging is meta']] },
    { id: 'city', title: 'Sunny City Walk', ch: 'PixelVibes', chCol: '#50a850', subs: '15K', age: '4 days ago', dur: 40, views: 12030, likes: 1800, anim: animCity,
      comments: [['walk_with_me', 'i pretend i live here'], ['birdwatcher', 'THERE ARE BIRDS AT 0:12']] },
    { id: 'vtuber', title: 'Miko Ch. Live Stream', ch: 'MikoVT', chCol: '#ff80b0', subs: '24K', age: 'started 2h ago', dur: 0, live: true, views: 8412, likes: 3200, anim: animVtuber,
      comments: [['chat_spam', 'MIKO MIKO MIKO'], ['gachikoi', 'sent 500px superchat. she said thanks. worth it'], ['Kevin', 'is this anime']] },
    { id: 'gekko', title: 'GEKKO Advanced Tactics', ch: 'ArenaGamer', chCol: '#00e5ff', subs: '4.4K', age: '2 months ago', dur: 35, views: 2105, likes: 320, anim: animGekko,
      comments: [['wave5_wiper', 'outdated since v2 but still good fundamentals'], ['railgun_andy', 'rail is hitscan now, this aged well']] }
  ];
  function fmtViews(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    if (m >= 60) return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return m + ':' + String(s).padStart(2, '0');
  }

  // Thumbnail pixel art (small icons for each video)
  var thumbFish = [
    'BBBBB',
    'B.OOB',
    'BOFOB',
    'B.OOB',
    'BBBBB'
  ];
  var palThFish = { B: '#0a2848', O: '#ff6030', F: '#fff' };

  var thumbCat = [
    'DDDDD',
    'DE.ED',
    'DEEED',
    'D.N.D',
    'DDDDD'
  ];
  var palThCat = { D: '#1a1a2a', E: '#b08860', N: '#e07080' };

  var thumbStars = [
    'SSSSS',
    'S.S.S',
    'SS.SS',
    'S.S.S',
    'SSSSS'
  ];
  var palThStars = { S: '#0a0a20' };

  var thumbPiano = [
    'DDDDD',
    'DWDWD',
    'DWDWD',
    'DWWWD',
    'DDDDD'
  ];
  var palThPiano = { D: '#1a1018', W: '#f0f0f0' };

  var thumbSand = [
    'DAAAD',
    'D.Y.D',
    'D...D',
    'D.Y.D',
    'DAAAD'
  ];
  var palThSand = { D: '#0a0a18', A: '#a08848', Y: '#d8b848' };

  var thumbMaze = [
    'BWBWB',
    'B...B',
    'BWB.B',
    'B...B',
    'BWBWB'
  ];
  var palThMaze = { B: '#3a70a8', W: '#5a98d0' };

  var thumbCity = [
    'SSCSS',
    'SBGBS',
    'BGTGB',
    'BTBTB',
    'GGRRG'
  ];
  var palThCity = { S: '#58b0e8', C: '#fff', B: '#d0c0a8', G: '#50a850', T: '#30a040', R: '#606068' };

  var thumbVtuber = [
    'DPPD.',
    'DFFFD',
    'DEFED',
    'D.M.D',
    'DDDDD'
  ];
  var palThVtuber = { D: '#1a0828', P: '#ff80b0', F: '#ffe0d0', E: '#3070d0', M: '#e07080' };

  var thumbGekko = [
    'DCDCD',
    'DDCDD',
    'CCMCC',
    'DDCDD',
    'DCDCD'
  ];
  var palThGekko = { D: '#050510', C: '#00e5ff', M: '#ff0060' };

  var thumbGekkoV2 = [
    'PPSPP',
    'POOPP',
    'DCDCD',
    'DDDDD',
    'MDDDM'
  ];
  var palThGekkoV2 = { P: '#4d1a4d', S: '#ffd9a0', O: '#fa7347', D: '#1c1432', C: '#00e5ff', M: '#ff0060' };

  var thumbKage3 = [
    'WDDRD',
    'WDDPD',
    'WDLPP',
    'WCCCC',
    'BCCCC'
  ];
  var palThKage3 = { D: '#0e1424', W: '#9ab4d8', R: '#cc292e', P: '#2a3448', L: '#ffb060', C: '#05070c', B: '#3a4a66' };

  var thumbArts = [thumbGekkoV2, thumbKage3, thumbFish, thumbCat, thumbStars, thumbPiano, thumbSand, thumbMaze, thumbCity, thumbVtuber, thumbGekko];
  var thumbPals = [palThGekkoV2, palThKage3, palThFish, palThCat, palThStars, palThPiano, palThSand, palThMaze, palThCity, palThVtuber, palThGekko];

  pages['tiny://videos'] = function () {
    var accent = getAccentColor();
    var link = getLinkColor();
    var extraViews = lsGet('tube_views', {});
    var html = '<div style="padding:4px;">' +
      // Header
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid ' + accent + ';padding-bottom:2px;margin-bottom:4px;">' +
        '<span style="font-size:6px;color:' + accent + ';">TinyTube</span>' +
        '<span id="tube-autoplay" style="font-size:3px;color:#888;cursor:pointer;border:1px solid #444;padding:1px 3px;">autoplay: ON</span>' +
      '</div>' +
      // Main layout: left=player, right=list
      '<div style="display:flex;gap:4px;align-items:flex-start;">' +
        // Left column: player + seek + meta + comments
        '<div style="flex:1;min-width:0;">' +
          '<div style="background:#000;border:1px solid #333;line-height:0;position:relative;">' +
            '<canvas id="video-player" width="80" height="50" style="display:block;width:100%;image-rendering:pixelated;image-rendering:crisp-edges;cursor:pointer;"></canvas>' +
            '<button id="video-skip-ad" style="display:none;position:absolute;right:2px;bottom:8px;font-family:\'Press Start 2P\',monospace;' +
              'font-size:4px;padding:2px 3px;background:rgba(0,0,0,0.75);border:1px solid #aaa;color:#fff;cursor:pointer;"></button>' +
          '</div>' +
          // seek bar (red, clickable)
          '<div id="video-seek" style="height:4px;background:#333;cursor:pointer;position:relative;">' +
            '<div id="video-seek-fill" style="height:100%;width:0%;background:#e02020;"></div>' +
          '</div>' +
          '<div id="video-controls" style="display:flex;align-items:center;gap:3px;margin-top:2px;">' +
            '<button id="video-play" style="font-family:\'Press Start 2P\',monospace;font-size:4px;padding:1px 3px;background:' + accent + ';border:1px solid #888;color:#fff;cursor:pointer;">&#9654;</button>' +
            '<span id="video-time" style="font-size:3px;color:#888;">0:00 / 0:00</span>' +
            '<div id="video-title-display" style="font-size:4px;color:' + link + ';flex:1;overflow:hidden;white-space:nowrap;text-align:right;">Select a video</div>' +
          '</div>' +
          // channel row + like
          '<div id="video-meta" style="display:none;align-items:center;gap:3px;margin-top:3px;border-top:1px solid #333;padding-top:3px;">' +
            '<div id="video-ch-avatar" style="width:7px;height:7px;border-radius:50%;flex-shrink:0;"></div>' +
            '<div style="flex:1;min-width:0;">' +
              '<div id="video-ch-name" style="font-size:3px;color:#ccc;"></div>' +
              '<div id="video-ch-subs" style="font-size:3px;color:#666;"></div>' +
            '</div>' +
            '<span id="video-like" style="font-size:3px;color:#888;cursor:pointer;border:1px solid #444;padding:1px 3px;flex-shrink:0;"></span>' +
          '</div>' +
          '<div id="video-info" style="font-size:3px;color:#888;margin-top:2px;"></div>' +
          '<div id="video-comments" style="margin-top:3px;"></div>' +
        '</div>' +
        // Right column: video list
        '<div style="width:90px;flex-shrink:0;overflow-y:auto;max-height:190px;">' +
          '<div style="font-size:3px;color:#888;margin-bottom:2px;">Up next</div>';
    for (var i = 0; i < videoList.length; i++) {
      var v = videoList[i];
      var thumb = pxArt(thumbArts[i], thumbPals[i], 3);
      var badge = v.live ?
        '<span style="background:#e02020;color:#fff;font-size:3px;padding:0 1px;">LIVE</span>' :
        '<span style="background:#000;color:#ccc;font-size:3px;padding:0 1px;">' + fmtTime(v.dur) + '</span>';
      var vc = v.views + (extraViews[v.id] || 0);
      html += '<div class="video-item" data-video-idx="' + i + '" style="display:flex;gap:2px;padding:1px;margin-bottom:2px;cursor:pointer;border:1px solid transparent;align-items:flex-start;">' +
        '<div style="flex-shrink:0;border:1px solid #444;line-height:0;position:relative;">' + thumb +
          '<div style="position:absolute;right:0;bottom:0;line-height:1;">' + badge + '</div></div>' +
        '<div style="flex:1;min-width:0;overflow:hidden;">' +
          '<div style="font-size:3px;color:' + link + ';line-height:1.4;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">' + v.title + '</div>' +
          '<div style="font-size:3px;color:#888;line-height:1.3;">' + v.ch + '</div>' +
          '<div style="font-size:3px;color:#666;line-height:1.3;">' + fmtViews(vc) + (v.live ? ' watching' : ' views') + ' &#183; ' + v.age + '</div>' +
        '</div>' +
      '</div>';
    }
    html += '</div></div></div>';
    return html;
  };

  // Search results database
  var searchDb = [
    { title: 'TinyWeb Home', url: 'tiny://home', desc: 'Welcome to the Tiny Internet' },
    { title: 'TinySearch', url: 'tiny://search', desc: 'Search the tiny web' },
    { title: 'TinyNews', url: 'tiny://news', desc: 'Daily headlines from TinyOS' },
    { title: 'Fish Wiki', url: 'tiny://fish', desc: 'Guide to aquarium fish species' },
    { title: 'TinyWeather', url: 'tiny://weather', desc: 'Weather forecast for Tiny City' },
    { title: 'Guestbook', url: 'tiny://guestbook', desc: 'Community messages and greetings' },
    { title: 'TinyTube', url: 'tiny://videos', desc: 'Watch pixel art video animations' },
    { title: 'Relaxing Fish Tank', url: 'tiny://videos', desc: 'Watch fish swim in a tiny aquarium' },
    { title: 'Cat Does Nothing', url: 'tiny://videos', desc: 'A pixel cat doing absolutely nothing' },
    { title: '3D Maze Walkthrough', url: 'tiny://videos', desc: 'First-person 3D maze navigation guide' },
    { title: 'Sunny City Walk', url: 'tiny://videos', desc: 'Relaxing sunny city walk with nature and buildings' },
    { title: 'Miko Ch. VTuber Live', url: 'tiny://videos', desc: 'Cute VTuber live stream with chat' },
    { title: 'Clownfish', url: 'tiny://fish', desc: 'Orange fish with white stripes' },
    { title: 'Pixel Cat Desktop Pet', url: 'tiny://news', desc: 'Cat spotted walking on desktop' },
    { title: '3D Maze Record', url: 'tiny://news', desc: 'New maze speed record broken' },
    { title: 'Piano Music', url: 'tiny://home', desc: 'Play piano on TinyOS' },
    { title: 'Minesweeper Tips', url: 'tiny://home', desc: 'How to beat minesweeper' },
    { title: 'GEKKO Advanced Tactics', url: 'tiny://videos', desc: 'FPS walkthrough: weapon strategy and wave tactics' },
    { title: 'TinyMail', url: 'tiny://mail', desc: 'Free webmail with a generous 640KB quota' },
    { title: 'TinyMart', url: 'tiny://mart', desc: 'Online shopping: invisible pixels, mystery boxes and more' },
    { title: 'Kevin\'s Homepage', url: 'tiny://kevin', desc: 'Personal homepage of Kevin. Under construction. Has music.' },
    { title: 'Mystery Box', url: 'tiny://mart', desc: 'Contains a smaller mystery box. 99.99px' },
    { title: 'How to stop falling off the map', url: 'tiny://videos', desc: 'GEKKO pilots guide: grapple early, grapple often' },
    { title: 'Tiny Webring', url: 'tiny://kevin', desc: 'A ring of websites. It is small but it is round.' },
    { title: 'GEKKO v2 Duskfall Trailer', url: 'tiny://videos', desc: 'Official trailer: neon sky city at dusk, dragon included' },
    { title: 'KAGE III Mountain Temple Trailer', url: 'tiny://videos', desc: 'Official trailer: rain, a waterfall, one five-storey pagoda' },
    { title: 'Gold Jinbaori (pre-owned)', url: 'tiny://mart', desc: 'Small tear in the back. 88.00px' }
  ];

  // ----- 404 page -----
  function render404(url) {
    var accent = getAccentColor();
    var img = pxArt(art404, pal404, 3);
    var quips = [
      'These are not the pixels you are looking for.',
      'This page is exactly 404 pixels away.',
      'Maybe Kevin deleted it. He has been "tidying up".',
      'The page exists, but it is too tiny to see.'
    ];
    var quip = quips[Math.floor(Math.random() * quips.length)];
    return '<div style="text-align:center;padding:14px 8px;">' +
      '<div style="margin-bottom:4px;">' + img + '</div>' +
      '<div style="font-size:12px;color:' + accent + ';margin-bottom:4px;">404</div>' +
      '<div style="font-size:5px;color:#888;margin-bottom:6px;">Page Not Found</div>' +
      '<div style="font-size:4px;color:#666;margin-bottom:4px;">The page <span style="color:#ccc;">' + escapeHtml(url) + '</span> could not be found on this server.</div>' +
      '<div style="font-size:3px;color:#777;margin-bottom:6px;">' + quip + '</div>' +
      '<a class="blink" data-href="tiny://home" style="color:' + getLinkColor() + ';font-size:4px;">Go to Home</a>' +
      '<span style="color:#444;font-size:4px;margin:0 4px;">|</span>' +
      '<a class="blink" data-href="tiny://search" style="color:' + getLinkColor() + ';font-size:4px;">Search instead</a>' +
    '</div>';
  }

  // ----- Connection error page + offline cat runner (dino homage) -----
  function renderError(url) {
    var accent = getAccentColor();
    return '<div style="text-align:center;padding:8px 6px;">' +
      '<div style="font-size:6px;color:' + accent + ';margin-bottom:3px;">Connection Failed</div>' +
      '<div style="font-size:4px;color:#666;margin-bottom:2px;">Could not connect to <span style="color:#ccc;">' + escapeHtml(url) + '</span></div>' +
      '<div style="font-size:3px;color:#555;margin-bottom:5px;">The TinyWeb only speaks tiny:// - the big internet is too big.</div>' +
      '<canvas id="err-runner" width="220" height="64" style="width:100%;image-rendering:pixelated;background:#10101c;border:1px solid #333;cursor:pointer;"></canvas>' +
      '<div style="font-size:3px;color:#777;margin-top:2px;">while you wait: <span style="color:#ccc;">SPACE</span> or <span style="color:#ccc;">TAP</span> to jump</div>' +
      '<div style="margin-top:4px;"><a class="blink" data-href="tiny://home" style="color:' + getLinkColor() + ';font-size:4px;">Go to Home</a></div>' +
    '</div>';
  }

  // The offline minigame: a pixel cat hurdling crates and fish bones.
  var errGame = null;
  function stopErrGame() {
    if (errGame) {
      cancelAnimationFrame(errGame.raf);
      document.removeEventListener('keydown', errGame.keyHandler);
      errGame = null;
    }
  }
  function startErrGame(cv) {
    stopErrGame();
    var ctx = cv.getContext('2d');
    var W2 = cv.width, H2 = cv.height, GROUND = H2 - 12;
    var g = {
      state: 'idle', // idle | run | dead
      catY: GROUND, catVy: 0, frame: 0,
      obstacles: [], speed: 1.6, score: 0,
      hi: lsGet('runner_hi', 0), nextGap: 80, t: 0, raf: 0
    };
    function jump() {
      if (g.state === 'idle') { g.state = 'run'; g.obstacles = []; g.score = 0; g.speed = 1.6; }
      else if (g.state === 'dead') { g.state = 'idle'; draw(); return; }
      else if (g.catY >= GROUND - 0.5) { g.catVy = -4.6; }
    }
    g.keyHandler = function (e) {
      if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
      // only when browser window focused and error page still shown
      if (!document.body.contains(cv)) { stopErrGame(); return; }
      var win = document.getElementById('window-browser');
      if (win.classList.contains('closed') || win.classList.contains('minimized')) return;
      e.preventDefault();
      jump();
    };
    document.addEventListener('keydown', g.keyHandler);
    cv.addEventListener('mousedown', function (e) { e.preventDefault(); jump(); });
    cv.addEventListener('touchstart', function (e) { e.preventDefault(); jump(); }, { passive: false });

    function drawCat(x, y, dead) {
      // chunky 12x9 cat: body, head, ears, tail, legs (2-frame run)
      ctx.fillStyle = dead ? '#aa6677' : '#d8d8e8';
      ctx.fillRect(x, y - 6, 9, 4);            // body
      ctx.fillRect(x + 7, y - 9, 5, 4);        // head
      ctx.fillRect(x + 7, y - 11, 1, 2);       // ear
      ctx.fillRect(x + 10, y - 11, 1, 2);      // ear
      ctx.fillRect(x - 3, y - 8, 3, 1);        // tail
      ctx.fillRect(x - 1, y - 7, 1, 1);
      var legPhase = (g.frame >> 2) % 2;
      if (g.state === 'run' && g.catY >= GROUND - 0.5) {
        ctx.fillRect(x + (legPhase ? 1 : 3), y - 2, 1, 2);
        ctx.fillRect(x + (legPhase ? 6 : 4), y - 2, 1, 2);
      } else {
        ctx.fillRect(x + 1, y - 2, 1, 2);
        ctx.fillRect(x + 6, y - 2, 1, 2);
      }
      ctx.fillStyle = dead ? '#fff' : '#222';
      ctx.fillRect(x + 10, y - 8, 1, 1);       // eye
    }
    function drawObstacle(o) {
      if (o.kind === 0) { // crate
        ctx.fillStyle = '#9a7c4e';
        ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
        ctx.fillStyle = '#6c5435';
        ctx.fillRect(o.x + 1, GROUND - o.h + 1, o.w - 2, 1);
      } else { // fish bones
        ctx.fillStyle = '#c9d4e0';
        ctx.fillRect(o.x, GROUND - 4, o.w, 1);
        ctx.fillRect(o.x + 1, GROUND - 6, 1, 5);
        ctx.fillRect(o.x + 3, GROUND - 6, 1, 5);
        ctx.fillRect(o.x + o.w - 2, GROUND - 6, 2, 3); // head
      }
    }
    function draw() {
      ctx.fillStyle = '#10101c';
      ctx.fillRect(0, 0, W2, H2);
      // stars
      ctx.fillStyle = '#2e2e4a';
      for (var st = 0; st < 8; st++) ctx.fillRect(((st * 47 + 13) % W2), (st * 17 + 5) % (GROUND - 24), 1, 1);
      // ground
      ctx.fillStyle = '#555';
      ctx.fillRect(0, GROUND + 1, W2, 1);
      ctx.fillStyle = '#333';
      for (var gx = (-(g.t * g.speed) % 8 + 8) % 8; gx < W2; gx += 8) ctx.fillRect(gx, GROUND + 4, 3, 1);
      for (var i = 0; i < g.obstacles.length; i++) drawObstacle(g.obstacles[i]);
      drawCat(20, g.catY, g.state === 'dead');
      // score
      ctx.fillStyle = '#888';
      ctx.font = '7px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('HI ' + String(g.hi).padStart(4, '0') + '  ' + String(Math.floor(g.score)).padStart(4, '0'), W2 - 3, 9);
      ctx.textAlign = 'center';
      if (g.state === 'idle') {
        ctx.fillStyle = '#aaa';
        ctx.fillText('NO CONNECTION', W2 / 2, 24);
        ctx.fillStyle = '#666';
        ctx.fillText('PRESS SPACE TO PLAY', W2 / 2, 34);
      } else if (g.state === 'dead') {
        ctx.fillStyle = '#ff8a8a';
        ctx.fillText('GAME OVER', W2 / 2, 24);
        ctx.fillStyle = '#666';
        ctx.fillText('SPACE TO RETRY', W2 / 2, 34);
      }
    }
    function tick() {
      if (!document.body.contains(cv)) { stopErrGame(); return; }
      g.raf = requestAnimationFrame(tick);
      g.frame++;
      if (g.state === 'run') {
        g.t++;
        g.score += 0.12;
        g.speed = 1.6 + Math.min(1.8, g.score / 120);
        // physics
        g.catVy += 0.22;
        g.catY += g.catVy;
        if (g.catY > GROUND) { g.catY = GROUND; g.catVy = 0; }
        // obstacles
        g.nextGap -= g.speed;
        if (g.nextGap <= 0) {
          var kind = Math.random() < 0.5 ? 0 : 1;
          g.obstacles.push({ x: W2 + 4, w: kind === 0 ? 7 : 9, h: 7 + Math.floor(Math.random() * 4), kind: kind });
          g.nextGap = 55 + Math.random() * 70;
        }
        for (var i = g.obstacles.length - 1; i >= 0; i--) {
          var o = g.obstacles[i];
          o.x -= g.speed;
          if (o.x + o.w < -4) { g.obstacles.splice(i, 1); continue; }
          // collision (cat box: x 18..30, y catY-9..catY)
          var oh = o.kind === 0 ? o.h : 6;
          if (o.x < 30 && o.x + o.w > 19 && g.catY > GROUND - oh + 2) {
            g.state = 'dead';
            g.hi = Math.max(g.hi, Math.floor(g.score));
            lsSet('runner_hi', g.hi);
          }
        }
      }
      draw();
    }
    errGame = g;
    draw();
    g.raf = requestAnimationFrame(tick);
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ----- Navigation -----
  function navigate(url, addToHistory) {
    if (isNavigating) return;
    url = url.trim();
    if (!url) return;

    // Normalize URL
    if (url.indexOf('://') === -1 && url.indexOf('tiny://') !== 0) {
      url = 'tiny://' + url;
    }

    urlInput.value = url;
    isNavigating = true;
    stopKevinMusic();
    setStatus('Connecting to ' + url.replace(/^tiny:\/\//, '') + '...');

    // Show loading bar
    loadingBar.style.display = 'block';
    loadingBar.style.width = '0%';

    var progress = 0;
    var loadInterval = setInterval(function () {
      progress += Math.random() * 30 + 10;
      if (progress > 90) progress = 90;
      if (progress > 45) setStatus('Transferring data... (' + (2 + Math.floor(progress / 18)) + ' KB)');
      loadingBar.style.width = progress + '%';
    }, 60);

    // Simulate loading delay
    var delay = 200 + Math.random() * 300;
    setTimeout(function () {
      clearInterval(loadInterval);
      loadingBar.style.width = '100%';

      setTimeout(function () {
        loadingBar.style.display = 'none';
        loadingBar.style.width = '0%';

        // Render page
        var html;
        if (url.indexOf('tiny://') !== 0) {
          html = renderError(url);
          setStatus('Server not found: the big internet does not fit in here');
        } else if (pages[url]) {
          html = pages[url]();
          setStatus('Done');
        } else {
          html = render404(url);
          setStatus('Done (404 Not Found)');
        }

        content.innerHTML = html;
        content.scrollTop = 0;
        setFavicon(url);
        bindPageInteractions(url);
        maybeShowCookieBanner();

        // Update window title
        var titleEl = document.querySelector('#window-browser .title-bar-text');
        if (titleEl) {
          var pageTitle = getPageTitle(url);
          titleEl.textContent = pageTitle ? pageTitle + ' - TinyWeb' : 'TinyWeb';
        }

        // History management
        if (addToHistory !== false) {
          // Trim forward history
          historyStack = historyStack.slice(0, historyIdx + 1);
          historyStack.push(url);
          historyIdx = historyStack.length - 1;
        }

        updateNavButtons();
        isNavigating = false;
      }, 100);
    }, delay);
  }

  function getPageTitle(url) {
    var titles = {
      'tiny://home': 'Home',
      'tiny://search': 'TinySearch',
      'tiny://news': 'TinyNews',
      'tiny://fish': 'Fish Wiki',
      'tiny://weather': 'TinyWeather',
      'tiny://guestbook': 'Guestbook',
      'tiny://videos': 'TinyTube',
      'tiny://mail': 'TinyMail',
      'tiny://mart': 'TinyMart',
      'tiny://kevin': '~* KEVIN *~',
      'tiny://prize': 'CONGRATULATIONS!!!'
    };
    return titles[url] || '';
  }

  function updateNavButtons() {
    backBtn.disabled = historyIdx <= 0;
    fwdBtn.disabled = historyIdx >= historyStack.length - 1;
    backBtn.style.opacity = backBtn.disabled ? '0.3' : '1';
    fwdBtn.style.opacity = fwdBtn.disabled ? '0.3' : '1';
  }

  // ----- Cookie banner (shown once, ever) -----
  var cookieBannerShown = false;
  function maybeShowCookieBanner() {
    if (cookieBannerShown || lsGet('cookies_ok', false)) return;
    cookieBannerShown = true;
    var bar = document.createElement('div');
    bar.style.cssText = 'flex-shrink:0;display:flex;align-items:center;gap:3px;padding:3px 4px;' +
      'background:#2a2438;border-top:1px solid #555;font-family:"Press Start 2P",monospace;font-size:3px;color:#bbb;';
    bar.innerHTML = '<span style="flex:1;">&#127850; This site uses tiny cookies (1px each, fat free) to remember how tiny you are.</span>';
    var ok1 = document.createElement('button');
    var ok2 = document.createElement('button');
    [ok1, ok2].forEach(function (b, i) {
      b.textContent = 'Accept';
      b.style.cssText = 'font-family:"Press Start 2P",monospace;font-size:3px;padding:2px 3px;cursor:pointer;' +
        'background:' + (i === 0 ? getAccentColor() : '#444') + ';border:1px solid #888;color:#fff;flex-shrink:0;';
      b.addEventListener('click', function () { lsSet('cookies_ok', true); bar.remove(); });
      bar.appendChild(b);
    });
    var body = document.getElementById('browser-body');
    body.insertBefore(bar, statusBar);
  }

  // ----- Bind interactions within pages -----
  function bindPageInteractions(url) {
    // Stop any running video animation / offline game when navigating
    stopVideoAnim();
    stopErrGame();

    // Links (navigate + status-bar hover preview)
    var links = content.querySelectorAll('a.blink[data-href]');
    links.forEach(function (a) {
      a.style.cursor = 'pointer';
      a.style.textDecoration = 'underline';
      a.addEventListener('click', function (e) {
        e.preventDefault();
        navigate(this.getAttribute('data-href'));
      });
      a.addEventListener('mouseenter', function () { setStatus(this.getAttribute('data-href')); });
      a.addEventListener('mouseleave', function () { setStatus('Done'); });
    });

    // Offline cat runner on the connection-error page
    var runnerCv = document.getElementById('err-runner');
    if (runnerCv) startErrGame(runnerCv);

    // TinyMail: folders, open, back — re-render in place
    if (url === 'tiny://mail') {
      var refreshMail = function () {
        content.innerHTML = pages['tiny://mail']();
        bindPageInteractions('tiny://mail');
      };
      content.querySelectorAll('[data-mail-folder]').forEach(function (el) {
        el.addEventListener('click', function () {
          mailFolder = this.getAttribute('data-mail-folder');
          mailOpen = -1;
          refreshMail();
        });
      });
      content.querySelectorAll('[data-mail-open]').forEach(function (el) {
        el.addEventListener('click', function () {
          mailOpen = parseInt(this.getAttribute('data-mail-open'), 10);
          var read = lsGet('mail_read', {});
          read[mailFolder + mailOpen] = true;
          lsSet('mail_read', read);
          refreshMail();
        });
      });
      content.querySelectorAll('[data-mail-back]').forEach(function (el) {
        el.addEventListener('click', function () { mailOpen = -1; refreshMail(); });
      });
    }

    // TinyMart: cart + doomed checkout
    if (url === 'tiny://mart') {
      var refreshMart = function () {
        content.innerHTML = pages['tiny://mart']();
        bindPageInteractions('tiny://mart');
      };
      content.querySelectorAll('[data-mart-add]').forEach(function (el) {
        el.addEventListener('click', function () {
          cart.push(parseInt(this.getAttribute('data-mart-add'), 10));
          martMsg = '';
          refreshMart();
        });
      });
      content.querySelectorAll('[data-mart-checkout]').forEach(function (el) {
        el.addEventListener('click', function () {
          martMsg = cart.length === 0 ?
            'your cart is empty. the void thanks you.' :
            'TinyPay declined: insufficient pixels (balance: 0.00px)';
          refreshMart();
        });
      });
    }

    // Kevin: music toggle (no re-render — the counter must not double-count)
    if (url === 'tiny://kevin') {
      content.querySelectorAll('[data-kevin-music]').forEach(function (el) {
        el.addEventListener('click', function () {
          if (kevinAudio) {
            stopKevinMusic();
            this.innerHTML = '&#9654; play music';
            this.style.color = '#ccc';
          } else {
            startKevinMusic();
            if (kevinAudio) {
              this.innerHTML = '&#9632; stop music';
              this.style.color = '#7dff8a';
            } else {
              this.innerHTML = '&#128263; sound is muted';
            }
          }
        });
      });
    }

    // Prize claim
    if (url === 'tiny://prize') {
      content.querySelectorAll('[data-prize-claim]').forEach(function (el) {
        el.addEventListener('click', function () {
          prizeClaimed = true;
          content.innerHTML = pages['tiny://prize']();
          bindPageInteractions('tiny://prize');
        });
      });
    }

    // Search page
    if (url === 'tiny://search') {
      var searchInput = document.getElementById('search-input');
      var searchBtn = document.getElementById('search-btn');
      var searchResults = document.getElementById('search-results');
      if (searchBtn && searchInput && searchResults) {
        var doSearch = function () {
          var q = searchInput.value.trim().toLowerCase();
          if (!q) return;
          var results = searchDb.filter(function (item) {
            return item.title.toLowerCase().indexOf(q) !== -1 ||
                   item.desc.toLowerCase().indexOf(q) !== -1;
          });
          var link = getLinkColor();
          // "did you mean" for big-web nostalgia
          var dym = '';
          var dymMap = { google: 'TinySearch', youtube: 'TinyTube', amazon: 'TinyMart', gmail: 'TinyMail', twitter: 'Guestbook', facebook: 'Kevin\'s Homepage' };
          var dymUrl = { google: 'tiny://search', youtube: 'tiny://videos', amazon: 'tiny://mart', gmail: 'tiny://mail', twitter: 'tiny://guestbook', facebook: 'tiny://kevin' };
          for (var dk in dymMap) {
            if (q.indexOf(dk) !== -1) {
              dym = '<div style="color:#ffd866;margin-bottom:3px;">Did you mean: <a class="blink" data-href="' + dymUrl[dk] + '" style="color:' + link + ';cursor:pointer;text-decoration:underline;">' + dymMap[dk] + '</a>? (this is the tiny web)</div>';
              break;
            }
          }
          var elapsed = '<span style="color:#555;">(' + (0.0001 + Math.random() * 0.0009).toFixed(4) + ' seconds - the web is tiny)</span>';
          if (results.length === 0) {
            var jokes = [
              'Try fewer pixels in your query.',
              'The tiny web has limits. You found one.',
              'Even Kevin\'s homepage does not match this.'
            ];
            searchResults.innerHTML = dym + '<div style="color:#888;">No results for "' + escapeHtml(q) + '" ' + elapsed + '<br><span style="color:#666;font-size:3px;">' + jokes[Math.floor(Math.random() * jokes.length)] + '</span></div>';
            searchResults.querySelectorAll('a.blink[data-href]').forEach(function (a) {
              a.addEventListener('click', function (e) { e.preventDefault(); navigate(this.getAttribute('data-href')); });
            });
          } else {
            var html = dym + '<div style="color:#888;margin-bottom:3px;">' + results.length + ' result' + (results.length > 1 ? 's' : '') + ' ' + elapsed + '</div>';
            results.forEach(function (r) {
              html += '<div style="margin-bottom:3px;">' +
                '<a class="blink" data-href="' + r.url + '" style="color:' + link + ';cursor:pointer;text-decoration:underline;">' + r.title + '</a><br>' +
                '<span style="color:#666;font-size:3px;">' + r.url + '</span><br>' +
                '<span style="color:#999;">' + r.desc + '</span>' +
              '</div>';
            });
            searchResults.innerHTML = html;
            // Re-bind links in results
            searchResults.querySelectorAll('a.blink[data-href]').forEach(function (a) {
              a.addEventListener('click', function (e) {
                e.preventDefault();
                navigate(this.getAttribute('data-href'));
              });
            });
          }
        };
        searchBtn.addEventListener('click', doSearch);
        searchInput.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Enter') doSearch();
        });
      }
    }

    // Video page
    if (url === 'tiny://videos') {
      var vCanvas = document.getElementById('video-player');
      var vCtx = vCanvas ? vCanvas.getContext('2d') : null;
      var vPlayBtn = document.getElementById('video-play');
      var vTitleEl = document.getElementById('video-title-display');
      var vInfoEl = document.getElementById('video-info');
      var vTimeEl = document.getElementById('video-time');
      var vSeek = document.getElementById('video-seek');
      var vSeekFill = document.getElementById('video-seek-fill');
      var vMeta = document.getElementById('video-meta');
      var vChAvatar = document.getElementById('video-ch-avatar');
      var vChName = document.getElementById('video-ch-name');
      var vChSubs = document.getElementById('video-ch-subs');
      var vLike = document.getElementById('video-like');
      var vComments = document.getElementById('video-comments');
      var vSkipBtn = document.getElementById('video-skip-ad');
      var vAutoBtn = document.getElementById('tube-autoplay');
      var FPS = 12;
      // player state machine: idle | buffer | ad | play | pause | ended
      var mode = 'idle', curIdx = -1, frame = 0, totalFrames = 0, adFrame = 0;
      var AD_FRAMES = 4 * FPS, AD_SKIP_AFTER = 2 * FPS;
      var autoplayOn = lsGet('tube_autoplay', true);
      if (vAutoBtn) {
        vAutoBtn.textContent = 'autoplay: ' + (autoplayOn ? 'ON' : 'OFF');
        vAutoBtn.addEventListener('click', function () {
          autoplayOn = !autoplayOn;
          lsSet('tube_autoplay', autoplayOn);
          this.textContent = 'autoplay: ' + (autoplayOn ? 'ON' : 'OFF');
        });
      }

      function drawIdle(msg) {
        if (!vCtx) return;
        vCtx.fillStyle = '#111';
        vCtx.fillRect(0, 0, 80, 50);
        vCtx.fillStyle = '#555';
        vCtx.fillRect(35, 18, 2, 14); vCtx.fillRect(37, 20, 2, 10);
        vCtx.fillRect(39, 22, 2, 6); vCtx.fillRect(41, 24, 2, 2);
        if (msg) {
          vCtx.font = '6px monospace'; vCtx.textAlign = 'center';
          vCtx.fillStyle = '#888';
          vCtx.fillText(msg, 40, 44);
        }
      }
      function drawBuffer() {
        vCtx.fillStyle = '#000';
        vCtx.fillRect(0, 0, 80, 50);
        // rotating spinner blocks
        var seg = Math.floor(frame / 1.5) % 8;
        var pos = [[38, 18], [42, 19], [44, 23], [42, 27], [38, 28], [34, 27], [32, 23], [34, 19]];
        for (var i = 0; i < 8; i++) {
          var a = (i - seg + 8) % 8;
          vCtx.fillStyle = 'rgba(255,255,255,' + (0.9 - a * 0.11) + ')';
          vCtx.fillRect(pos[i][0], pos[i][1], 3, 3);
        }
        vCtx.font = '5px monospace'; vCtx.textAlign = 'center';
        vCtx.fillStyle = '#666';
        vCtx.fillText('buffering...', 40, 44);
      }
      function updateChrome() {
        var v = curIdx >= 0 ? videoList[curIdx] : null;
        vPlayBtn.innerHTML = (mode === 'play' || mode === 'ad' || mode === 'buffer') ? '&#10074;&#10074;' : '&#9654;';
        if (!v) { vTimeEl.textContent = '0:00 / 0:00'; vSeekFill.style.width = '0%'; return; }
        if (v.live) {
          vTimeEl.innerHTML = '<span style="color:#e02020;">&#9679; LIVE</span>';
          vSeekFill.style.width = '100%';
        } else if (mode === 'ad') {
          vTimeEl.textContent = 'Ad';
          vSeekFill.style.width = (adFrame / AD_FRAMES * 100) + '%';
          vSeekFill.style.background = '#e0b020';
        } else {
          vTimeEl.textContent = fmtTime(frame / FPS) + ' / ' + fmtTime(v.dur);
          vSeekFill.style.width = Math.min(100, frame / totalFrames * 100) + '%';
          vSeekFill.style.background = '#e02020';
        }
      }
      function renderMeta(idx) {
        var v = videoList[idx];
        var extraViews = lsGet('tube_views', {});
        var liked = lsGet('tube_likes', {});
        vMeta.style.display = 'flex';
        vTitleEl.textContent = v.title;
        vChAvatar.style.background = v.chCol;
        vChAvatar.style.border = '1px solid #555';
        vChName.textContent = v.ch;
        vChSubs.textContent = v.subs + ' subscribers';
        var likeCount = v.likes + (liked[v.id] ? 1 : 0);
        vLike.innerHTML = (liked[v.id] ? '&#9829;' : '&#9825;') + ' ' + fmtViews(likeCount);
        vLike.style.color = liked[v.id] ? '#ff6080' : '#888';
        var vc = v.views + (extraViews[v.id] || 0);
        vInfoEl.textContent = v.live ? ('LIVE \u00B7 ' + fmtViews(vc) + ' watching \u00B7 ' + v.age) : (fmtViews(vc) + ' views \u00B7 ' + v.age);
        var ch = '<div style="font-size:3px;color:#888;border-top:1px solid #333;padding-top:2px;">Comments (' + v.comments.length + ')</div>';
        for (var c = 0; c < v.comments.length; c++) {
          ch += '<div style="font-size:3px;margin-top:2px;"><span style="color:' + v.chCol + ';">' + v.comments[c][0] + '</span> ' +
            '<span style="color:#999;">' + v.comments[c][1] + '</span></div>';
        }
        vComments.innerHTML = ch;
      }
      function highlight(idx) {
        content.querySelectorAll('.video-item').forEach(function (el) {
          el.style.borderColor = el.getAttribute('data-video-idx') == idx ? getAccentColor() : 'transparent';
        });
      }
      var lastTime = 0;
      function loop(ts) {
        if (mode === 'idle' || mode === 'pause' || mode === 'ended') return;
        if (ts - lastTime > 1000 / FPS) {
          lastTime = ts;
          var v = videoList[curIdx];
          if (mode === 'buffer') {
            drawBuffer();
            frame++;
            if (frame > 8) { frame = 0; mode = 'play'; }
          } else if (mode === 'ad') {
            animAd(vCtx, 80, 50, adFrame);
            adFrame++;
            if (adFrame >= AD_SKIP_AFTER) {
              vSkipBtn.textContent = 'SKIP AD \u25B8';
              vSkipBtn.disabled = false;
            } else {
              vSkipBtn.textContent = 'Ad \u00B7 ' + Math.ceil((AD_SKIP_AFTER - adFrame) / FPS);
              vSkipBtn.disabled = true;
            }
            if (adFrame >= AD_FRAMES) endAd();
          } else if (mode === 'play') {
            v.anim(vCtx, 80, 50, frame);
            frame++;
            // live viewer jitter
            if (v.live && frame % 30 === 0) {
              var extraViews = lsGet('tube_views', {});
              var vc = v.views + (extraViews[v.id] || 0) + Math.floor(Math.sin(frame * 0.7) * 40);
              vInfoEl.textContent = 'LIVE \u00B7 ' + fmtViews(vc) + ' watching \u00B7 ' + v.age;
            }
            if (!v.live && frame >= totalFrames) {
              if (autoplayOn) { selectVideo((curIdx + 1) % videoList.length, true); return; }
              mode = 'ended';
              drawIdle('replay?');
              updateChrome();
              return;
            }
          }
          updateChrome();
        }
        videoAnimId = requestAnimationFrame(loop);
      }
      function startLoop() {
        stopVideoAnim();
        videoAnimId = requestAnimationFrame(loop);
      }
      function endAd() {
        vSkipBtn.style.display = 'none';
        mode = 'buffer';
        frame = 0;
        startLoop();
      }
      function selectVideo(idx, autostart) {
        stopVideoAnim();
        curIdx = idx;
        var v = videoList[idx];
        frame = 0; adFrame = 0;
        totalFrames = v.dur * FPS;
        highlight(idx);
        renderMeta(idx);
        // count the view (persisted)
        var extraViews = lsGet('tube_views', {});
        extraViews[v.id] = (extraViews[v.id] || 0) + 1;
        lsSet('tube_views', extraViews);
        // occasional skippable pre-roll (never on livestreams \u2014 they suffer enough)
        if (!v.live && Math.random() < 0.35) {
          mode = 'ad';
          vSkipBtn.style.display = 'block';
          vSkipBtn.disabled = true;
        } else {
          mode = 'buffer';
        }
        updateChrome();
        startLoop();
      }
      if (vSkipBtn) {
        vSkipBtn.addEventListener('click', function () {
          if (mode === 'ad' && adFrame >= AD_SKIP_AFTER) endAd();
        });
      }
      if (vSeek) {
        vSeek.addEventListener('mousedown', function (e) {
          if (curIdx < 0 || videoList[curIdx].live || mode === 'ad') return;
          var r = this.getBoundingClientRect();
          frame = Math.floor((e.clientX - r.left) / r.width * totalFrames);
          if (mode === 'pause' || mode === 'ended') { mode = 'play'; startLoop(); }
          updateChrome();
        });
      }
      if (vLike) {
        vLike.addEventListener('click', function () {
          if (curIdx < 0) return;
          var liked = lsGet('tube_likes', {});
          var id = videoList[curIdx].id;
          liked[id] = !liked[id];
          lsSet('tube_likes', liked);
          renderMeta(curIdx);
        });
      }
      function togglePlay() {
        if (curIdx < 0) { selectVideo(0, true); return; }
        if (mode === 'play' || mode === 'buffer') { mode = 'pause'; stopVideoAnim(); updateChrome(); }
        else if (mode === 'pause') { mode = 'play'; startLoop(); updateChrome(); }
        else if (mode === 'ended') { frame = 0; mode = 'play'; startLoop(); updateChrome(); }
      }
      if (vCanvas) {
        vCanvas.addEventListener('mousedown', function () {
          if (mode === 'ad') { navigate('tiny://mart'); return; } // clicking the ad opens the ad
          togglePlay();
        });
      }
      if (vPlayBtn) vPlayBtn.addEventListener('click', togglePlay);
      content.querySelectorAll('.video-item').forEach(function (el) {
        el.addEventListener('click', function () {
          selectVideo(parseInt(this.getAttribute('data-video-idx'), 10), true);
        });
        el.addEventListener('mouseenter', function () {
          if (this.style.borderColor === 'transparent' || !this.style.borderColor) {
            this.style.background = 'rgba(255,255,255,0.05)';
          }
        });
        el.addEventListener('mouseleave', function () {
          this.style.background = '';
        });
      });
      drawIdle('');
    }

    // Guestbook page
    if (url === 'tiny://guestbook') {
      var gbInput = document.getElementById('gb-input');
      var gbSend = document.getElementById('gb-send');
      if (gbInput && gbSend) {
        gbInput.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Enter') gbSend.click();
        });
        gbSend.addEventListener('click', function () {
          var msg = gbInput.value.trim();
          if (!msg) return;
          var link = getLinkColor();
          var d = new Date();
          var dateStr = String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
          // persist (newest first, keep last 20)
          var saved = lsGet('guestbook', []);
          saved.unshift({ msg: msg, date: dateStr });
          if (saved.length > 20) saved.length = 20;
          lsSet('guestbook', saved);
          var avatar = pxArt(artAvatar1, { H: '#ffcc88', B: '#333', M: '#dd6666', S: getLinkColor() }, 2);
          var entry = document.createElement('div');
          entry.style.cssText = 'display:flex;gap:3px;border:1px solid #333;padding:2px 3px;margin-bottom:2px;align-items:center;';
          entry.innerHTML = '<div style="flex-shrink:0;">' + avatar + '</div>' +
            '<div style="flex:1;min-width:0;">' +
              '<div style="display:flex;justify-content:space-between;">' +
                '<span style="color:' + link + ';">You</span>' +
                '<span style="color:#666;font-size:3px;">' + dateStr + '</span>' +
              '</div>' +
              '<div style="color:#ccc;font-size:4px;">' + escapeHtml(msg) + '</div>' +
            '</div>';
          // Insert before the input area
          var inputArea = gbSend.parentElement;
          inputArea.parentElement.insertBefore(entry, inputArea);
          gbInput.value = '';
          content.scrollTop = content.scrollHeight;
        });
      }
    }
  }

  // ----- Event handlers -----
  goBtn.addEventListener('click', function () {
    navigate(urlInput.value);
  });

  urlInput.addEventListener('keydown', function (e) {
    e.stopPropagation();
    if (e.key === 'Enter') {
      navigate(urlInput.value);
    }
  });

  backBtn.addEventListener('click', function () {
    if (historyIdx > 0) {
      historyIdx--;
      urlInput.value = historyStack[historyIdx];
      navigate(historyStack[historyIdx], false);
    }
  });

  fwdBtn.addEventListener('click', function () {
    if (historyIdx < historyStack.length - 1) {
      historyIdx++;
      urlInput.value = historyStack[historyIdx];
      navigate(historyStack[historyIdx], false);
    }
  });

  // ----- Init: load home on first open -----
  var win = document.getElementById('window-browser');
  var loaded = false;

  // Use MutationObserver to detect when window is opened
  var observer = new MutationObserver(function () {
    if (!win.classList.contains('closed') && !loaded) {
      loaded = true;
      navigate('tiny://home');
    }
  });
  observer.observe(win, { attributes: true, attributeFilter: ['class'] });

  // Also check if already open
  if (!win.classList.contains('closed')) {
    loaded = true;
    navigate('tiny://home');
  }
})();

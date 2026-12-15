/* Made at Diksha, the small amount of script the section uses.
   Every page works without it. With it, the home page shows a different
   three pieces on each visit, "Surprise me" opens a piece at random, and
   the archive can be filtered by year, place and kind.
   The home page photos are fetched only when the shelf is close to the screen.
   To add a piece, give it a page under made-at-diksha/ and a line below. Save
   its photo at 400px wide as well, with -400 in place of -640 in the name. */
(function () {
  var root = document.currentScript.src.replace(/assets\/js\/made\.js.*$/, "");
  var pieces = [
    ["freedom-tree", "#E9E1CC", "3/4", "freedom-tree-640.webp", 640, 1138, "A paper tree hung with handwritten notes on freedom", "The Freedom Tree", "Children at KHEL Sarairanjan · Samvidhan Mela, March 2025"],
    ["magic-square", "#F1C232", "4/3", "magic-square-640.webp", 640, 444, "A hand-made magic square of nine painted discs on a black sheet", "Magic square", "Children at Diksha · Matrix Mela, December 2025"],
    ["robotic-assistive-hand", "#1E8F57", "4/5", "robotic-hand-640.webp", 640, 751, "An orange robotic arm of servos and wires with a bilingual label", "Robotic assistive hand", "Girls of Empowering Futures · FutureMakers, November 2026"],
    ["exhibition-poster", "#F4F1E8", "4/3", "exhibition-poster-640.webp", 640, 494, "A hand-lettered poster reading Art and Craft Exhibition Sarairanjan", "Poster for the Art and Craft Exhibition", "From the Sarairanjan exhibition · Art and Craft Exhibition, May 2025"],
    ["mitti-se", "#C9A578", "4/5", "mitti-se-table-640.webp", 640, 853, "Paper roses, a painted pot, bamboo vases and jute mats on the exhibition table", "The Mitti Se table", "Children at Diksha · Mitti Se, June 2026"],
    ["rang-bharat-ke", "#2B2F2C", "4/3", "annual-day-stage-800.webp", 800, 704, "Children in costume laugh and blow bubbles on a dark stage", "Rang Bharat Ke", "Children at Diksha · Annual day, July 2026"]
  ];
  var here = location.pathname.replace(/index\.html$/, "");
  function url(p) { return root + "made-at-diksha/" + p[0] + "/"; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  var others = shuffle(pieces.filter(function (p) {
    return here.slice(-p[0].length - 2) !== "/" + p[0] + "/";
  }));

  var shelf = document.getElementById("shelf");
  if (shelf) {
    var h = "", large = "(max-width:820px) calc(100vw - 52px), 40vw", small = "(max-width:820px) calc(50vw - 43px), 33vw";
    others.slice(0, 3).forEach(function (p, i) {
      var img = root + "assets/images/made/" + p[3];
      h += '<a class="piece" href="' + url(p) + '" style="--pc:' + p[1] + ";--ar:" + p[2] + '"><figure><div class="frame"><span class="late"><img data-srcset="' + img.replace(/-\d+\.webp$/, "-400.webp") + " 400w, " + img + " " + p[4] + 'w" data-src="' + img + '" sizes="' + (i ? small : large) + '" width="' + p[4] + '" height="' + p[5] + '" alt="' + p[6] + '"></span></div><figcaption><h3>' + p[7] + '</h3><p class="by">' + p[8] + "</p></figcaption></figure></a>";
    });
    shelf.innerHTML = h;
    var load = function () {
      [].forEach.call(shelf.querySelectorAll("img"), function (m) {
        m.srcset = m.getAttribute("data-srcset");
        m.src = m.getAttribute("data-src");
      });
    };
    if ("IntersectionObserver" in window) {
      var near = new IntersectionObserver(function (e) {
        if (!e.some(function (x) { return x.isIntersecting; })) return;
        near.disconnect();
        load();
      // a share of the screen height, so a crawler's very tall screen sets it off too
      }, { rootMargin: "30% 0px" });
      near.observe(shelf);
    } else load();
  }
  // once a photo further down has arrived, keep it drawn
  document.addEventListener("load", function (e) {
    var box = e.target.parentElement;
    if (box && box.classList.contains("late")) box.style.contentVisibility = "visible";
  }, true);
  [].forEach.call(document.querySelectorAll("[data-surprise]"), function (a, i) {
    a.href = url(others[(shelf ? 3 : 0) + i] || others[0]);
  });

  var form = document.getElementById("filters"), list = document.getElementById("archive-list");
  if (!form || !list) return;
  var rows = [].slice.call(list.children), state = { year: "all", place: "all", kind: "all" };
  var count = document.getElementById("archive-count");
  function apply() {
    var n = 0;
    rows.forEach(function (r) {
      var ok = ["year", "place", "kind"].every(function (k) {
        return state[k] === "all" || (" " + r.getAttribute("data-" + k) + " ").indexOf(" " + state[k] + " ") > -1;
      });
      r.hidden = !ok;
      if (ok) n++;
    });
    count.textContent = n === 1 ? "1 piece" : n + " pieces";
  }
  function press(fs, v) {
    [].forEach.call(fs.querySelectorAll("button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-v") === v));
    });
    state[fs.getAttribute("data-key")] = v;
    apply();
  }
  [].forEach.call(form.querySelectorAll("fieldset"), function (fs) {
    fs.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) press(fs, b.getAttribute("data-v"));
    });
  });
  [].forEach.call(document.querySelectorAll("[data-year]"), function (a) {
    if (a.tagName !== "A") return;
    a.addEventListener("click", function () {
      press(form.querySelector('[data-key="year"]'), a.getAttribute("data-year"));
    });
  });
  form.hidden = false;
  var want = new URLSearchParams(location.search).get("year");
  if (want && form.querySelector('[data-key="year"] [data-v="' + want + '"]')) press(form.querySelector('[data-key="year"]'), want);
  else apply();
})();

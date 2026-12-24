$(function () {
  var pages = [];
  var cwd = "/pages";
  var vfs = {
    "/": ["pages", "examples"],
    "/pages": ["index.md", "language.md", "stdlib.md"],
    "/examples": ["hello.jbo"],
    "/examples/hello.jbo": 'cusku "coi rodo".\n1 + 2 * 3.\n'
  };
  var term = null;

  function resolvePath(p) {
    if (!p || p === ".") return cwd;
    if (p === "..") return "/";
    if (p[0] === "/") return p.replace(/\/+$/, "") || "/";
    return (cwd === "/" ? "" : cwd) + "/" + p;
  }

  function currentSlug() {
    var h = window.location.hash || "#/index";
    return h.replace(/^#\/?/, "") || "index";
  }

  function runJboSnippet(code) {
    code.split(/\n+/).forEach(function (ln) {
      ln = $.trim(ln);
      if (!ln || ln[0] === "#") return;
      var m = ln.match(/^cusku\s+"([^"]*)"\.?$/);
      if (m) { term.echo(m[1]); return; }
      if (/^[0-9+\-*/().\s]+$/.test(ln.replace(/\.$/, ""))) {
        try { term.echo(String(Function("return (" + ln.replace(/\.$/, "") + ")")())); return; } catch (_) {}
      }
      term.echo("[jbo] " + ln);
    });
  }

  function loadPage(slug) {
    var entry = pages.find(function (p) { return p.slug === slug; }) || { file: "pages/" + slug + ".md" };
    $.get(entry.file)
      .done(function (md) {
        vfs["/pages/" + slug + ".md"] = md;
        $("#content").html(marked.parse(md));
        $("#content pre").each(function () {
          var $pre = $(this);
          var code = $pre.text().trim();
          var $btn = $('<button type="button" style="float:right;margin:4px;padding:2px 8px;cursor:pointer;">Run</button>');
          $btn.on("click", function () {
            if (term) { term.echo("jbo> jbo --run"); runJboSnippet(code); }
          });
          $pre.prepend($btn);
        });
      })
      .fail(function () {
        $("#content").html("<h1>404</h1><p>Page not found: <code>" + slug + "</code></p>");
      });
  }

  term = $("#console-term").terminal({
    help: function () {
      this.echo("Commands: help, ls [dir], cd <dir>, pwd, cat <file>, open <slug>, jbo [--run] <file|--eval>, clear");
    },
    pwd: function () { this.echo(cwd); },
    ls: function (arg) {
      var target = resolvePath(arg);
      if (Array.isArray(vfs[target])) this.echo(vfs[target].join("  "));
      else if (vfs[target] !== undefined) this.echo(target);
      else this.error("ls: cannot access '" + (arg || "") + "': No such file or directory");
    },
    cd: function (arg) {
      var nt = resolvePath(arg || "/");
      if (Array.isArray(vfs[nt])) cwd = nt;
      else this.error("cd: no such directory: " + (arg || "/"));
    },
    cat: function (arg) {
      var fp = resolvePath(arg);
      if (typeof vfs[fp] === "string") this.echo(vfs[fp]);
      else this.error("cat: " + (arg || "") + ": No such file");
    },
    open: function (slug) {
      if (slug) window.location.hash = "#/" + slug;
    },
    jbo: function () {
      var args = Array.prototype.slice.call(arguments).join(" ");
      var ev = args.match(/--eval\s+"([^"]*)"/);
      if (ev) runJboSnippet(ev[1]);
      else {
        var last = arguments[arguments.length - 1];
        if (last && typeof vfs[resolvePath(last)] === "string") runJboSnippet(vfs[resolvePath(last)]);
        else this.echo('Usage: jbo --run <file> | jbo --eval "..."');
      }
    }
  }, {
    greetings: "jbo wiki console (jQuery Terminal). Type 'help', 'ls', or 'open <slug>'.",
    prompt: "jbo> ",
    checkArity: false,
    completion: function (string, callback) {
      var cmd = this.get_command();
      var parts = cmd.trim().split(/\s+/);
      if (parts[0] === "open") return callback(pages.map(function (p) { return p.slug; }));
      if (parts[0] === "ls" || parts[0] === "cd" || parts[0] === "cat" || parts[0] === "jbo") {
        return callback(Array.isArray(vfs[cwd]) ? vfs[cwd] : []);
      }
      callback(["help", "ls", "cd", "pwd", "cat", "open", "jbo", "clear"]);
    }
  });

  $.getJSON("pages/manifest.json").done(function (data) {
    pages = data;
    var groups = {};
    pages.forEach(function (p) {
      var g = p.group || "Pages";
      if (!groups[g]) groups[g] = [];
      groups[g].push(p);
    });
    var $nav = $("#nav-list").empty();
    Object.keys(groups).forEach(function (g) {
      var $det = $('<details open><summary style="cursor:pointer;font-weight:600;margin:6px 0;">' + g + '</summary></details>');
      var $ul = $('<ul style="padding-left:12px;margin:4px 0;"></ul>');
      groups[g].forEach(function (p) {
        $ul.append('<li><a href="#/' + p.slug + '">' + p.title + '</a></li>');
      });
      $det.append($ul);
      $nav.append($det);
    });
    loadPage(currentSlug());
  });

  $(window).on("hashchange", function () {
    loadPage(currentSlug());
  });

  $("#theme-select").on("change", function () {
    $("#theme-css").attr("href", $(this).val());
  });
});

$(function () {
  var pages = [];
  var history = [];
  var histIdx = -1;
  var cwd = "/pages";
  var vfs = {
    "/": ["pages", "examples"],
    "/pages": ["index.md", "language.md", "stdlib.md"],
    "/examples": ["hello.jbo"],
    "/examples/hello.jbo": 'cusku "coi rodo".\n1 + 2 * 3.\n'
  };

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

  function logLine(text) {
    var $log = $("#console-log");
    $log.append("\n" + text);
    $log.scrollTop($log[0].scrollHeight);
  }

  function runJboSnippet(code) {
    var lines = code.split(/\n+/);
    lines.forEach(function (ln) {
      ln = $.trim(ln);
      if (!ln || ln[0] === "#") return;
      var m = ln.match(/^cusku\s+"([^"]*)"\.?$/);
      if (m) { logLine(m[1]); return; }
      if (/^[0-9+\-*/().\s]+$/.test(ln.replace(/\.$/, ""))) {
        try { logLine(String(Function("return (" + ln.replace(/\.$/, "") + ")")())); return; } catch (_) {}
      }
      logLine("[jbo] " + ln);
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
            logLine("jbo> jbo --run");
            runJboSnippet(code);
          });
          $pre.prepend($btn);
        });
      })
      .fail(function () {
        $("#content").html("<h1>404</h1><p>Page not found: <code>" + slug + "</code></p>");
      });
  }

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

  $("#console-cmd").on("keydown", function (e) {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length && histIdx < history.length - 1) {
        histIdx++;
        $(this).val(history[history.length - 1 - histIdx]);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx > 0) {
        histIdx--;
        $(this).val(history[history.length - 1 - histIdx]);
      } else {
        histIdx = -1;
        $(this).val("");
      }
      return;
    }
    if (e.key !== "Tab") return;
    e.preventDefault();
    var val = $(this).val();
    var cmds = ["help", "ls", "cd", "pwd", "cat", "open", "jbo", "clear"];
    var endsSpace = /\s$/.test(val);
    var parts = val.trim() ? val.trim().split(/\s+/) : [];
    var list = [];
    if (parts.length === 0 || (parts.length === 1 && !endsSpace)) {
      list = cmds;
    } else if (parts[0] === "open") {
      list = pages.map(function (p) { return p.slug; });
    } else if (parts[0] === "ls" || parts[0] === "cd" || parts[0] === "cat" || parts[0] === "jbo") {
      list = Array.isArray(vfs[cwd]) ? vfs[cwd] : [];
    }
    var prefix = endsSpace ? "" : (parts[parts.length - 1] || "");
    var matches = list.filter(function (item) { return item.indexOf(prefix) === 0; });
    if (matches.length === 1) {
      var head = (parts.length <= 1 && !endsSpace) ? "" : (endsSpace ? val : parts.slice(0, -1).join(" ") + " ");
      $(this).val(head + matches[0] + (head === "" ? " " : ""));
    } else if (matches.length > 1) {
      logLine(matches.join("  "));
    }
  });

  $("#console-form").on("submit", function (e) {
    e.preventDefault();
    var raw = $.trim($("#console-cmd").val());
    $("#console-cmd").val("");
    if (!raw) return;
    history.push(raw);
    histIdx = -1;
    logLine("jbo> " + raw);
    var parts = raw.split(/\s+/);
    var cmd = parts[0];
    if (cmd === "help") {
      logLine("Commands: help, ls [dir], cd <dir>, pwd, cat <file>, open <slug>, jbo [--run] <file|--eval>, clear");
    } else if (cmd === "pwd") {
      logLine(cwd);
    } else if (cmd === "ls") {
      var target = resolvePath(parts[1]);
      if (Array.isArray(vfs[target])) logLine(vfs[target].join("  "));
      else if (vfs[target] !== undefined) logLine(target);
      else logLine("ls: cannot access '" + (parts[1] || "") + "': No such file or directory");
    } else if (cmd === "cd") {
      var nt = resolvePath(parts[1] || "/");
      if (Array.isArray(vfs[nt])) cwd = nt;
      else logLine("cd: no such directory: " + (parts[1] || "/"));
    } else if (cmd === "cat" && parts[1]) {
      var fp = resolvePath(parts[1]);
      if (typeof vfs[fp] === "string") logLine(vfs[fp]);
      else logLine("cat: " + parts[1] + ": No such file");
    } else if (cmd === "open" && parts[1]) {
      window.location.hash = "#/" + parts[1];
    } else if (cmd === "jbo") {
      var ev = raw.match(/--eval\s+"([^"]*)"/);
      if (ev) runJboSnippet(ev[1]);
      else if (parts[parts.length - 1] && typeof vfs[resolvePath(parts[parts.length - 1])] === "string")
        runJboSnippet(vfs[resolvePath(parts[parts.length - 1])]);
      else logLine("Usage: jbo --run <file> | jbo --eval \"...\"");
    } else if (cmd === "clear") {
      $("#console-log").text("");
    } else {
      logLine("Unknown command: " + cmd);
    }
  });
});

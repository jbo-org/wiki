$(function () {
  var pages = [];
  var cwd = "/workspace";
  var vfs = {
    "/": ["pages", "examples", "workspace"],
    "/pages": ["index.md", "language.md", "stdlib.md"],
    "/examples": ["hello.jbo"],
    "/examples/hello.jbo": 'cusku "coi rodo".\n1 + 2 * 3.\n',
    "/workspace": [".motd.dsh.txt", ".dshrc", ".motd.v86.txt", ".shrc"],
    "/workspace/.motd.dsh.txt": [
      "jbo wiki console",
      "This is a glorified jbo interpreter & FS shell (not real bash/zsh).",
      "Type 'help' for commands.",
      "Type 'ls' to list files.",
      "Type 'v86' to boot a tiny Linux VM in this console."
    ].join("\n"),
    "/workspace/.dshrc": "cat /workspace/.motd.dsh.txt",
    "/workspace/.motd.v86.txt": "v86 Tiny Linux (jbo wiki)\nShared /workspace/ mounted from wiki VFS.\n",
    "/workspace/.shrc": "clear\ncat /workspace/.motd.v86.txt"
  };
  var dshrcPath = "/workspace/.dshrc";
  var term = null;
  var v86Emu = null;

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

  function runV86Snippet(code) {
    var encoded = btoa(unescape(encodeURIComponent(code)));
    var sourcePath = "/workspace/.wiki-run.jbo";
    v86Emu.keyboard_send_text(
      "printf '%s' '" + encoded + "' | base64 -d > " + sourcePath +
      " && jbo --run " + sourcePath + "\n"
    );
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
            if (v86Emu) {
              runV86Snippet(code);
            } else if (term) {
              term.echo("jbo> jbo --run");
              runJboSnippet(code);
            }
          });
          $pre.prepend($btn);
        });
      })
      .fail(function () {
        $("#content").html("<h1>404</h1><p>Page not found: <code>" + slug + "</code></p>");
      });
  }

  function bootV86() {
    var $console = $(".console");
    $("#console-term").hide();
    var $v86 = $('<div id="v86-wrap" style="height:100%;display:flex;flex-direction:column;background:#000;">' +
      '<div style="padding:4px 8px;background:var(--panel);border-bottom:1px solid var(--border);display:flex;justify-content:space-between;font-size:12px;">' +
      '<span>v86 Tiny Linux</span><button id="v86-close" type="button">Exit v86</button></div>' +
      '<div id="v86-screen" tabindex="0" style="flex:1;overflow:auto;color:#ccc;font-family:monospace;padding:8px;outline:none;"><div>loading...</div><canvas style="display:none;"></canvas></div></div>');
    $console.append($v86);
    $("#v86-screen").focus();
    $("#v86-close").on("click", function () {
      v86Emu = null;
      $v86.remove();
      $("#console-term").show();
    });
    $.getScript("v86/libv86.js")
      .done(function () {
        var memMb = (!navigator.deviceMemory || navigator.deviceMemory >= 2) ? 512 : 128;
        var V86Ctor = window.V86 || window.V86Starter;
        var emu = new V86Ctor({
          wasm_path: "v86/v86.wasm",
          memory_size: memMb * 1024 * 1024,
          vga_memory_size: 2 * 1024 * 1024,
          screen_container: document.getElementById("v86-screen"),
          bios: { url: "v86/seabios.bin" },
          vga_bios: { url: "v86/vgabios.bin" },
          cdrom: { url: "v86/linux.iso" },
          disable_speaker: true,
          autostart: true
        });
        v86Emu = emu;
        var scr = document.getElementById("v86-screen");
        new MutationObserver(function () { scr.scrollTop = scr.scrollHeight; })
          .observe(scr, { childList: true, subtree: true, characterData: true });
        var shrcSent = false;
        var timer = setInterval(function () {
          if (shrcSent || !document.getElementById("v86-screen")) { clearInterval(timer); return; }
          var txt = $("#v86-screen").text();
          if (txt.indexOf("/root%") !== -1 || txt.indexOf("# ") !== -1) {
            shrcSent = true;
            clearInterval(timer);
            var cmds = ["mkdir -p /workspace"];
            [".motd.v86.txt", ".shrc"].forEach(function (name) {
              var b64 = btoa(vfs["/workspace/" + name] || "");
              cmds.push("echo " + b64 + " | base64 -d > /workspace/" + name);
            });
            cmds.push("clear");
            cmds.push("cat /workspace/.shrc");
            cmds.push("sh /workspace/.shrc");
            emu.keyboard_send_text(cmds.join(" && ") + "\n");
          }
        }, 500);
      })
      .fail(function () {
        $v86.remove();
        $("#console-term").show();
        term.error("Failed to load libv86.js");
      });
  }

  term = $("#console-term").terminal({
    help: function () {
      this.echo("Commands: help, ls [dir], cd [dir], pwd, cat <file>, open <slug>, jbo [--run] <file|--eval>, v86, clear");
    },
    pwd: function () { this.echo(cwd); },
    ls: function () {
      var args = Array.prototype.slice.call(arguments);
      var showAll = false, dirArg = null;
      args.forEach(function (a) {
        if (a === "-f" || a === "-a") showAll = true;
        else if (a) dirArg = a;
      });
      var target = resolvePath(dirArg);
      if (Array.isArray(vfs[target])) {
        var list = showAll ? vfs[target] : vfs[target].filter(function (n) { return n[0] !== "."; });
        this.echo(list.join("  "));
      } else if (vfs[target] !== undefined) this.echo(target);
      else this.error("ls: cannot access '" + (dirArg || "") + "': No such file or directory");
    },
    cd: function (arg) {
      var nt = resolvePath(arg || "/");
      if (Array.isArray(vfs[nt])) cwd = nt;
      else this.error("cd: no such directory: " + (arg || "/"));
    },
    cat: function (arg) {
      if (!arg) { this.error("Usage: cat <file>"); return; }
      var fp = resolvePath(arg);
      if (typeof vfs[fp] === "string") this.echo(vfs[fp]);
      else this.error("cat: " + arg + ": No such file");
    },
    open: function (slug) {
      if (!slug) { this.error("Usage: open <slug>"); return; }
      window.location.hash = "#/" + slug;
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
    },
    v86: function () {
      bootV86();
    }
  }, {
    greetings: false,
    prompt: "jbo> ",
    checkArity: false,
    completion: function (string, callback) {
      var cmd = this.get_command();
      var parts = cmd.trim().split(/\s+/);
      if (parts[0] === "open") return callback(pages.map(function (p) { return p.slug; }));
      if (parts[0] === "ls" || parts[0] === "cd" || parts[0] === "cat" || parts[0] === "jbo") {
        return callback(Array.isArray(vfs[cwd]) ? vfs[cwd] : []);
      }
      callback(["help", "ls", "cd", "pwd", "cat", "open", "jbo", "v86", "clear"]);
    }
  });

  /* Execute the browser shell's /workspace/.dshrc on shell load. */
  if (typeof vfs[dshrcPath] === "string") {
    vfs[dshrcPath].split(/\n+/).forEach(function (line) {
      line = $.trim(line);
      if (line) term.exec(line, true);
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
});

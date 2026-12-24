$(function () {
  var pages = [];

  function currentSlug() {
    var h = window.location.hash || "#/index";
    return h.replace(/^#\/?/, "") || "index";
  }

  function loadPage(slug) {
    var entry = pages.find(function (p) { return p.slug === slug; }) || { file: "pages/" + slug + ".md" };
    $.get(entry.file)
      .done(function (md) {
        $("#content").html(marked.parse(md));
        $("#content pre").each(function () {
          var $pre = $(this);
          var code = $pre.text().trim();
          var $btn = $('<button type="button" style="float:right;margin:4px;padding:2px 8px;cursor:pointer;">Run</button>');
          $btn.on("click", function () {
            logLine("jbo> " + code.replace(/\n+/g, " "));
            logLine("[run] " + code.split("\n")[0] + (code.indexOf("\n") >= 0 ? " ..." : ""));
          });
          $pre.prepend($btn);
        });
      })
      .fail(function () {
        $("#content").html("<h1>404</h1><p>Page not found: <code>" + slug + "</code></p>");
      });
  }

  function logLine(text) {
    var $log = $("#console-log");
    $log.append("\n" + text);
    $log.scrollTop($log[0].scrollHeight);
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
    if (e.key !== "Tab") return;
    e.preventDefault();
    var val = $(this).val();
    var cmds = ["help", "ls", "open", "clear"];
    var parts = val.split(/\s+/);
    var list = (parts.length <= 1 && !val.endsWith(" ")) ? cmds :
               (parts[0] === "open" ? pages.map(function (p) { return p.slug; }) : []);
    var prefix = val.endsWith(" ") ? "" : (parts[parts.length - 1] || "");
    var matches = list.filter(function (item) { return item.indexOf(prefix) === 0; });
    if (matches.length === 1) {
      var head = parts.length <= 1 && !val.endsWith(" ") ? "" : parts.slice(0, -1).join(" ") + (val.endsWith(" ") ? "" : " ");
      if (val.endsWith(" ")) head = val;
      $(this).val(head + matches[0] + (head === "" && matches[0] === "open" ? " " : ""));
    } else if (matches.length > 1) {
      logLine(matches.join("  "));
    }
  });

  $("#console-form").on("submit", function (e) {
    e.preventDefault();
    var raw = $.trim($("#console-cmd").val());
    $("#console-cmd").val("");
    if (!raw) return;
    logLine("jbo> " + raw);
    var parts = raw.split(/\s+/);
    if (parts[0] === "help") {
      logLine("Commands: help, ls, open <slug>, clear");
    } else if (parts[0] === "ls") {
      logLine(pages.map(function (p) { return p.slug; }).join("  "));
    } else if (parts[0] === "open" && parts[1]) {
      window.location.hash = "#/" + parts[1];
    } else if (parts[0] === "clear") {
      $("#console-log").text("");
    } else {
      logLine("Unknown command: " + parts[0]);
    }
  });
});

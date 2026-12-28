/* SCORM 1.2 runtime wrapper with standalone fallback */
(function () {
  var api = null, initialized = false, finished = false, lastStatus = "";
  function findAPI(win) {
    var tries = 0;
    while (win && tries < 20) {
      try { if (win.API) return win.API; } catch (e) { return null; }
      if (win.parent && win.parent !== win) { win = win.parent; } else { break; }
      tries++;
    }
    return null;
  }
  function discover() {
    var a = findAPI(window);
    if (!a && window.opener) { try { a = findAPI(window.opener); } catch (e) {} }
    if (!a && window.parent && window.parent.opener) { try { a = findAPI(window.parent.opener); } catch (e) {} }
    return a;
  }
  function get(k) { if (!api || !initialized) return ""; try { return api.LMSGetValue(k) || ""; } catch (e) { return ""; } }
  function set(k, v) { if (!api || !initialized) return false; try { return String(api.LMSSetValue(k, String(v))) === "true"; } catch (e) { return false; } }
  function commit() { if (!api || !initialized) return; try { api.LMSCommit(""); } catch (e) {} }
  function init() {
    api = discover();
    if (!api) return;
    try { initialized = String(api.LMSInitialize("")) === "true"; } catch (e) { initialized = false; }
    if (!initialized) { api = null; return; }
    var st = get("cmi.core.lesson_status");
    if (!st || st === "not attempted" || st === "unknown") set("cmi.core.lesson_status", "incomplete");
    set("cmi.core.score.min", "0");
    set("cmi.core.score.max", "100");
    commit();
  }
  function finish() {
    if (!api || !initialized || finished) return;
    commit();
    try { api.LMSFinish(""); } catch (e) {}
    finished = true;
  }
  window.SCORM = {
    connected: function () { return !!api && initialized; },
    getLocation: function () { return get("cmi.core.lesson_location"); },
    setLocation: function (loc) { if (!api) return; set("cmi.core.lesson_location", loc); commit(); },
    report: function (pct, passed) {
      lastStatus = passed ? "passed" : "completed";
      if (!api) return;
      var prev = get("cmi.core.lesson_status");
      var prevScore = parseFloat(get("cmi.core.score.raw"));
      if (isNaN(prevScore) || pct >= prevScore) set("cmi.core.score.raw", String(pct));
      /* never downgrade a previous pass */
      if (!(prev === "passed" && !passed)) set("cmi.core.lesson_status", lastStatus);
      commit();
    },
    statusText: function () {
      if (!api) return "Standalone mode · no LMS connection (progress is not recorded)";
      return "LMS connected · status: " + (get("cmi.core.lesson_status") || lastStatus) + " · score: " + (get("cmi.core.score.raw") || "–");
    },
    finish: finish
  };
  init();
  window.addEventListener("beforeunload", finish);
  window.addEventListener("unload", finish);
})();

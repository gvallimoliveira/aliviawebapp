(function () {
  var kind = document.documentElement.getAttribute("data-share-kind");
  var patterns = {
    hep: /^\/hep\/[^/]+$/,
    "pre-assessment": /^\/assessment\/(professional|clinic)\/[^/]+$/,
    reassessment: /^\/assessment\/(professional|clinic)\/[^/]+$/,
    checkin: /^\/carga\/[^/]+$/
  };
  var origins = [
    "https://aliviawebapp.com.br",
    "https://www.aliviawebapp.com.br",
    "https://aliviawebapp.lovable.app"
  ];
  try {
    var target = new URL(new URLSearchParams(location.search).get("to") || "");
    var path = target.pathname.replace(/\/+$/, "");
    var valid = target.protocol === "https:" && origins.indexOf(target.origin) !== -1 && patterns[kind] && patterns[kind].test(path);
    if (kind === "reassessment") valid = valid && target.searchParams.has("reassessment");
    if (kind === "pre-assessment") valid = valid && !target.searchParams.has("reassessment");
    if (valid) window.location.replace(target.href);
  } catch (_) {
    // Invalid or missing destinations stay on this generic card page.
  }
})();

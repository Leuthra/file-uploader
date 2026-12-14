// Renders the endpoint list from window.DOCS and runs "Try it" requests.
(() => {
  const docs = window.DOCS;
  const list = document.getElementById("endpoints");
  const el = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) node.append(kid);
    return node;
  };

  const escapeHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const highlight = (json) =>
    escapeHtml(json).replace(
      /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g,
      (m, str, colon, lit) =>
        str ? (colon ? `<span class="j-key">${str}</span>${colon}` : `<span class="j-str">${str}</span>`)
            : lit ? `<span class="j-lit">${m}</span>` : `<span class="j-num">${m}</span>`
    );

  const codeBlock = (text, html = false) => {
    const pre = el("pre", { class: "code" });
    if (html) pre.innerHTML = text; else pre.textContent = text;
    const copy = el("button", { class: "copy", type: "button" }, "Copy");
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(pre.dataset.raw ?? text);
      copy.textContent = "Copied";
      setTimeout(() => (copy.textContent = "Copy"), 1200);
    });
    pre.append(copy);
    return pre;
  };

  const buildRequest = (ep, values) => {
    let path = ep.path;
    const query = new URLSearchParams();
    const body = {};
    let form = null;
    const headers = {};
    for (const p of ep.params ?? []) {
      const v = values[p.name];
      if (p.in === "path") path = path.replace(`:${p.name}`, encodeURIComponent(v ?? ""));
      else if (p.in === "query" && v) query.set(p.name, v);
      else if (p.in === "body" && v !== undefined && v !== "") body[p.name] = v;
      else if (p.in === "file" && v) (form ??= new FormData()).append(p.name, v);
      else if (p.in === "header" && v) headers[p.name] = (p.prefix ?? "") + v;
    }
    const url = path + (query.size ? `?${query}` : "");
    const init = { method: ep.method, headers };
    if (form) init.body = form;
    else if (ep.method !== "GET" && Object.keys(body).length) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    return { url, init, body, headers };
  };

  const curlFor = (ep, values) => {
    const { url, init, body, headers } = buildRequest(ep, values);
    const origin = location.origin;
    let cmd = `curl ${ep.method === "GET" ? "" : `-X ${ep.method} `}"${origin}${url}"`;
    for (const [k, v] of Object.entries(headers)) if (k !== "Content-Type") cmd += ` \\\n  -H "${k}: ${v}"`;
    const fileParam = (ep.params ?? []).find((p) => p.in === "file");
    if (fileParam) cmd += ` \\\n  -F "${fileParam.name}=@./photo.jpg"`;
    else if (init.body && !(init.body instanceof FormData)) cmd += ` \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(body)}'`;
    return cmd;
  };

  for (const ep of docs.endpoints) {
    const values = {};
    const rows = (ep.params ?? []).map((p) => {
      values[p.name] = p.example ?? "";
      let input;
      if (p.in === "file") {
        input = el("input", { class: "field", type: "file" });
        input.addEventListener("change", () => { values[p.name] = input.files[0]; refresh(); });
      } else if (p.options) {
        input = el("select", { class: "field" }, p.options.map((o) => el("option", { value: o }, o)));
        input.value = p.example ?? p.options[0];
        input.addEventListener("change", () => { values[p.name] = input.value; refresh(); });
      } else {
        input = el(p.multiline ? "textarea" : "input", { class: "field", spellcheck: "false" });
        input.value = p.example ?? "";
        input.addEventListener("input", () => { values[p.name] = input.value; refresh(); });
      }
      return el("tr", {},
        el("td", {}, el("span", { class: "name" }, p.name), el("span", { class: "where" }, p.in === "file" ? "form-data" : p.in)),
        el("td", {}, el("span", { class: "desc" }, p.description ?? ""), input));
    });

    const curlSlot = el("div");
    const refresh = () => curlSlot.replaceChildren(codeBlock(curlFor(ep, values)));
    refresh();

    const status = el("span", { class: "status" });
    const out = el("div", { class: "response" });
    const send = el("button", { class: "btn primary", type: "button" }, "Send request");
    send.addEventListener("click", async () => {
      send.disabled = true;
      status.className = "status";
      status.textContent = "Sending…";
      const started = performance.now();
      try {
        const { url, init } = buildRequest(ep, values);
        const res = await fetch(url, init);
        const ms = Math.round(performance.now() - started);
        status.textContent = `${res.status} ${res.statusText || ""} · ${ms} ms`;
        status.className = `status ${res.ok ? "ok" : "err"}`;
        const type = res.headers.get("content-type") ?? "";
        if (type.startsWith("image/")) {
          const img = el("img", { alt: "Response image" });
          img.src = URL.createObjectURL(await res.blob());
          out.replaceChildren(img);
        } else if (type && !/json|text/.test(type)) {
          const blob = await res.blob();
          const link = el("a", { href: URL.createObjectURL(blob), target: "_blank", rel: "noopener" }, "Open file");
          out.replaceChildren(el("p", { class: "binary" }, `${type} · ${(blob.size / 1024).toFixed(1)} KB · `, link));
        } else {
          const text = await res.text();
          let pretty = text;
          try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch {}
          const block = codeBlock(highlight(pretty), true);
          block.dataset.raw = pretty;
          out.replaceChildren(block);
        }
      } catch (error) {
        status.textContent = `Network error: ${error.message}`;
        status.className = "status err";
      } finally {
        send.disabled = false;
      }
    });

    list.append(
      el("details", { class: "endpoint", ...(ep.open ? { open: "" } : {}) },
        el("summary", {},
          el("span", { class: `method ${ep.method.toLowerCase()}` }, ep.method),
          el("span", { class: "path" }, ep.path),
          el("span", { class: "summary-text" }, ep.summary)),
        el("div", { class: "body" },
          ep.description ? el("p", {}, ep.description) : null,
          rows.length ? el("table", { class: "params" }, rows) : null,
          el("div", { class: "label" }, "Request"),
          curlSlot,
          el("div", { class: "try" }, send, status),
          out)));
  }
})();

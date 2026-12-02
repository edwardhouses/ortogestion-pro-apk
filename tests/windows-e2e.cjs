"use strict";

async function main() {
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn, execFileSync } = require("node:child_process");
const net = require("node:net");

const exe = process.argv[2];
if (!exe) throw new Error("Uso: node tests/windows-e2e.cjs <ruta-al-exe>");

const output = path.resolve("test-results/windows");
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "orto-e2e-profile-"));
const logPath = path.join(output, "electron-process.log");
await fs.mkdir(output, { recursive: true });
const log = await fs.open(logPath, "w");
let child;
let browser;

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(error => error ? reject(error) : resolve(address.port));
    });
  });
}

async function connectToCdp(chromium, port, timeoutMs = 60000) {
  const endpoint = "http://127.0.0.1:" + port;
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error("El EXE terminó antes de abrir DevTools. Código: " + child.exitCode);
    }
    try {
      const response = await fetch(endpoint + "/json/version");
      if (response.ok) {
        try {
          return await chromium.connectOverCDP(endpoint);
        } catch (error) {
          lastError = error;
        }
      }
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 750));
  }
  throw new Error("No se pudo establecer una conexión CDP estable en " + endpoint + ". " + String(lastError || ""));
}

try {
  const { chromium } = require("playwright-core");
  const debugPort = await getFreePort();
  child = spawn(exe, [
    "--remote-debugging-port=" + debugPort,
    "--remote-debugging-address=127.0.0.1",
    "--remote-allow-origins=*",
    "--user-data-dir=" + profile,
    "--no-first-run",
    "--no-default-browser-check"
  ], { windowsHide: false, stdio: ["ignore", "pipe", "pipe"] });

  child.stdout.on("data", data => log.write(data));
  child.stderr.on("data", data => log.write(data));

  browser = await connectToCdp(chromium, debugPort);
  const contexts = browser.contexts();
  assert.ok(contexts.length > 0, "Electron no expuso ningún contexto Chromium");
  const pages = contexts.flatMap(context => context.pages());
  assert.ok(pages.length > 0, "La aplicación no abrió ninguna ventana");
  const page = pages[0];

  await page.waitForLoadState("domcontentloaded", { timeout: 30000 });
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 0, null, { timeout: 30000 });

  const details = await page.evaluate(() => {
    const controls = [...document.querySelectorAll(
      "button, input, select, textarea, a[href], [role=button], [role=tab], [role=menuitem]"
    )].map((el, index) => ({
      index,
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || "",
      role: el.getAttribute("role") || "",
      text: (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.value || "")
        .trim().replace(/\s+/g, " ").slice(0, 120),
      disabled: !!el.disabled,
      visible: !!(el.getClientRects().length && getComputedStyle(el).visibility !== "hidden")
    }));
    let version = null;
    try { version = typeof APP_VERSION !== "undefined" ? APP_VERSION : null; } catch {}
    return {
      title: document.title,
      readyState: document.readyState,
      version,
      bodyText: document.body.innerText.slice(0, 12000),
      controls,
      url: location.href
    };
  });

  await page.screenshot({ path: path.join(output, "windows-app-first-screen.png"), fullPage: true });
  await fs.writeFile(path.join(output, "windows-dom-inventory.json"), JSON.stringify(details, null, 2), "utf8");

  assert.match(details.title, /OrtoGestión|OrtoGestion/i, "El título de la ventana no identifica OrtoGestión");
  assert.equal(details.readyState, "complete", "La página no terminó de cargar");
  assert.ok(details.bodyText.trim().length > 20, "La interfaz está vacía");
  assert.ok(details.controls.length >= 3, "No se detectaron suficientes controles interactivos");

  if (details.version !== null) {
    assert.equal(details.version, "2.3.0", "La versión cargada no es 2.3.0");
  }

  // Verify that the legal/clinical acknowledgement is a real gate, not merely visible text.
  const consent = page.locator("#chkDisclaimer");
  const continueButton = page.locator("#btnAceptarDisclaimer");
  assert.equal(await consent.isVisible(), true, "No se mostró el consentimiento legal inicial");
  assert.equal(await continueButton.isDisabled(), true, "El consentimiento no debe permitir continuar sin aceptación");
  await consent.check();
  assert.equal(await continueButton.isEnabled(), true, "Aceptar el aviso no habilitó el acceso");
  await continueButton.click();
  await page.waitForFunction(() => {
    const screen = document.getElementById("authScreen");
    const setup = document.getElementById("authSetup");
    return screen && getComputedStyle(screen).display !== "none" &&
      setup && getComputedStyle(setup).display !== "none";
  }, null, { timeout: 10000 });
  assert.ok(await page.locator("#setupUser").isVisible(), "No se abrió la configuración inicial de la cuenta");
  console.log("PASS: consentimiento legal bloquea el acceso hasta su aceptación");
  console.log("PASS: configuración inicial de cuenta visible tras aceptar");

  console.log("PASS: EXE portátil iniciado");
  console.log("PASS: interfaz cargada: " + details.title);
  console.log("INFO: controles detectados: " + details.controls.length);
  console.log("INFO: URL: " + details.url);
  console.log("INFO: versión expuesta: " + (details.version || "no expuesta como global"));
  console.log("INFO: inventario DOM y captura guardados en test-results/windows/");
} catch (error) {
  await fs.writeFile(path.join(output, "windows-e2e-error.txt"), String(error && error.stack || error), "utf8");
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (child && child.exitCode === null) {
    try {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  await log.close().catch(() => {});
  await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
}

}

main().catch(error => { console.error(error && error.stack || error); process.exitCode = 1; });

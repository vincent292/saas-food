// This fixture exercises the actual React interfaces with simulated API and Realtime responses.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { webpack } = require("next/dist/compiled/webpack/webpack");
const postcss = require("postcss");
const tailwind = require("@tailwindcss/postcss");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "../..");
const output = path.join(root, "outputs/live-checkout");
const dir = path.join(root, ".tmp/live-checkout-ui");
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(dir, "loader.cjs"), `
  const ts = require(${JSON.stringify(require.resolve("typescript"))});
  module.exports = (source) => ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  }).outputText;
`);
fs.writeFileSync(path.join(dir, "realtime.js"), `
  import { useEffect, useRef } from "react";
  export function useRealtimeBroadcast({ enabled, onChange }) {
    const callback = useRef(onChange);
    callback.current = onChange;
    useEffect(() => {
      if (!enabled) return;
      const refresh = () => callback.current();
      window.addEventListener("live-test-change", refresh);
      return () => window.removeEventListener("live-test-change", refresh);
    }, [enabled]);
  }
`);
fs.writeFileSync(path.join(dir, "customer.js"), "export function createCustomerClient() { return { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }; }");
fs.writeFileSync(path.join(dir, "actions.js"), "export async function createPublicOrderAction() { throw Error('unused in Live Checkout'); }");
fs.writeFileSync(path.join(dir, "entry.jsx"), `
  import React from "react";
  import { createRoot } from "react-dom/client";
  import { LiveCheckoutGuest } from "@/components/live-checkout/LiveCheckoutGuest";
  import { LiveCheckoutCash } from "@/components/live-checkout/LiveCheckoutCash";
  const products = [{ id: "46163f18-7fa7-4c2c-8bb9-c1399aa8b004", name: "Sándwich de pollo", price: 25 }];
  const props = { restaurantId: "e90126cb-0cc3-4c01-9e47-e9d484cfde3e", currency: "BOB", products,
    configuration: { variants: [], optionGroups: [] } };
  const cash = location.pathname === "/caja";
  createRoot(document.getElementById("root")).render(cash
    ? <main className="mx-auto max-w-6xl p-4"><LiveCheckoutCash {...props} restaurantSlug="cafe-piloto" cashOpen /></main>
    : <LiveCheckoutGuest {...props} restaurantName="Café Piloto" code="test-qr" menuUrl="/menu" />);
`);

async function bundle() {
  await new Promise((resolve, reject) => webpack({
    mode: "development", context: root, entry: path.join(dir, "entry.jsx"), devtool: false,
    output: { path: dir, filename: "bundle.js" }, resolve: {
      extensions: [".tsx", ".ts", ".jsx", ".js"],
      alias: {
        "@/lib/client/use-realtime-broadcast$": path.join(dir, "realtime.js"),
        "@/app/r/actions$": path.join(dir, "actions.js"),
        "@/lib/supabase/customer-client$": path.join(dir, "customer.js"),
        "./BrasaMenu.module.css$": false, "@": path.join(root, "src"),
      },
    },
    module: { rules: [{ test: /\.[jt]sx?$/, exclude: /node_modules/, use: path.join(dir, "loader.cjs") }] },
  }, (error, stats) => {
    if (error || stats.hasErrors()) reject(error ?? new Error(stats.toString({ all: false, errors: true })));
    else resolve();
  }));
  const source = path.join(root, "src/app/globals.css");
  const css = await postcss([tailwind({ base: root })]).process(fs.readFileSync(source, "utf8"), { from: source });
  fs.writeFileSync(path.join(dir, "style.css"), css.css);
}

async function scenario(browser) {
  const guest = await browser.newContext({
    viewport: { width: 390, height: 844 }, permissions: ["geolocation"], isMobile: true,
    geolocation: { latitude: -16.5, longitude: -68.15, accuracy: 5 },
  });
  const staff = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const [phone, cash] = await Promise.all([guest.newPage(), staff.newPage()]);
  const errors = [];
  let cart = null;
  let admitted = false;
  let orders = 0;
  let reservations = 0;
  let payment;
  // The data URI is a fixture, never a bank-issued QR.
  const fixtureQr = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ZCVoAAAAASUVORK5CYII=";
  const base = "http://localhost";
  const signalChange = () => Promise.all([phone, cash].map((page) =>
    page.evaluate(() => window.dispatchEvent(new Event("live-test-change")))));

  async function routeRequest(route) {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/")) {
      if (url.pathname.endsWith(".js") || url.pathname === "/style.css") {
        const file = path.join(dir, path.basename(url.pathname));
        return route.fulfill({ contentType: url.pathname.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8", body: fs.readFileSync(file) });
      }
      return route.fulfill({ contentType: "text/html; charset=utf-8", body: '<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/bundle.js"></script></html>' });
    }
    if (request.method() === "GET") {
      return route.fulfill({ json: url.searchParams.has("staff") ? {
        carts: cart && !["completed", "cancelled"].includes(cart.status) ? [cart] : [],
        settings: { enabled: true, timezone: "America/La_Paz" }, canManage: false, entryCode: "test-qr",
      } : { cart, admitted, payment, enabled: true } });
    }
    const data = request.postDataJSON();
    if (data.action === "validate") {
      if (data.accuracy > 150) return route.fulfill({ status: 403, json: { error: "Ubicación imprecisa. Intenta nuevamente." } });
      admitted = true;
      return route.fulfill({ json: { admitted } });
    }
    if (data.action === "start") {
      cart = {
        id: "ed63d4c7-d501-4d8f-b06c-31f6274bec17", code: "A7K2", version: 0, name: "", status: "building",
        topic: "fixture-topic", expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
      };
    } else if (!cart || data.version !== cart.version) {
      return route.fulfill({ status: 409, json: { error: "Pedido desactualizado." } });
    }
    if (data.items) {
      cart.items = data.items.map((item) => ({ ...item, price: 25, name: "Sándwich de pollo" }));
      cart.total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    }
    if (data.name !== undefined) cart.name = data.name;
    const next = { ready: "ready", review: "reviewed", confirm: "confirmed" }[data.action];
    if (next) cart.status = next;
    if (data.action === "ready") assert.equal(data.email, undefined);
    if (data.action === "bank-qr") {
      assert.ok(["confirmed", "awaiting_payment"].includes(cart.status));
      if (!reservations) reservations++;
      cart.status = "awaiting_payment";
      payment = { status: "pending", image: fixtureQr };
    }
    if (data.action === "verify-payment") {
      assert.equal(cart.status, "awaiting_payment");
      assert.equal(orders, 0);
      payment = { status: "paid" };
      cart.status = "completed";
      orders++;
    }
    cart.lastActivity = new Date().toISOString();
    cart.version++;
    await route.fulfill({ json: { cart, payment } });
  }

  for (const page of [phone, cash]) {
    page.on("pageerror", (error) => { errors.push(error.message); console.error(error.message); });
    page.setDefaultTimeout(8_000);
    await page.route("**/*", routeRequest);
  }

  await cash.goto(base + "/caja");
  await cash.getByRole("button", { name: "Abrir bandeja" }).click();
  await cash.getByText("Aún no hay pedidos en vivo.").waitFor().catch(async (error) => {
    console.error(await cash.locator("body").innerText());
    throw error;
  });
  await phone.goto(base + "/en-vivo");
  await guest.setGeolocation({ latitude: -16.5, longitude: -68.15, accuracy: 500 });
  await phone.getByRole("button", { name: "Validar ubicación" }).click();
  await phone.getByRole("alert").getByText(/Ubicación imprecisa/).waitFor();
  assert.equal(cart, null);
  await guest.setGeolocation({ latitude: -16.5, longitude: -68.15, accuracy: 5 });
  await phone.getByRole("button", { name: "Validar ubicación" }).click();
  await phone.getByRole("button", { name: "Añadir Sándwich de pollo" }).click();
  await phone.getByText("A7K2").waitFor();
  await phone.reload();
  await phone.getByText("A7K2").waitFor();
  await phone.getByLabel("Tu nombre").fill("Ana");
  await phone.getByLabel("Correo electrónico (opcional)").waitFor();
  await phone.getByRole("button", { name: "Solicitar atención" }).click();
  await phone.getByText("Caja revisará tu pedido").waitFor();
  await signalChange();
  await cash.getByRole("button", { name: /A7K2 Ana/ }).click();
  await cash.getByRole("button", { name: "Añadir una unidad de Sándwich de pollo" }).click();
  await cash.getByText(/Bs\s*50/).first().waitFor();
  await cash.getByRole("button", { name: "Enviar total al cliente" }).click();
  await cash.getByText("Esperando confirmación").first().waitFor();
  await signalChange();
  const confirm = phone.getByRole("button", { name: /Confirmar .*50/ });
  await confirm.waitFor();
  await phone.screenshot({ path: path.join(output, "cliente.png") });
  await confirm.click();
  await phone.getByText("Caja está preparando tu QR").waitFor();
  await signalChange();
  await cash.getByRole("button", { name: "Generar QR bancario" }).click();
  await cash.getByRole("img", { name: "QR de pago de Banco Económico" }).waitFor();
  assert.equal(await cash.getByLabel("Efectivo recibido").count(), 0);
  await cash.screenshot({ path: path.join(output, "caja.png") });
  await signalChange();
  await phone.getByRole("img", { name: "QR de pago de Banco Económico" }).waitFor();
  await phone.screenshot({ path: path.join(output, "cliente.png") });
  assert.equal(orders, 0);
  assert.equal(reservations, 1);
  await phone.getByRole("button", { name: "Verificar pago" }).click();
  await phone.getByText("Pago confirmado").waitFor();
  await signalChange();
  assert.equal(orders, 1);
  assert.deepEqual(errors, []);
  console.log("Live Checkout UI: ubicación, correo omitido, edición desde caja, QR y confirmación bancaria simulados.");
}

(async () => {
  await bundle();
  const browser = await chromium.launch();
  try {
    await scenario(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

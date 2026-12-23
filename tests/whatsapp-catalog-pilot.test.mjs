import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";
import { catalogPilotKeyNames, catalogPilotLabels, catalogPilotModels } from "../supabase/functions/_shared/whatsapp-catalog-models.ts";
import { catalogQuestionText, interpretCatalogQuestion, isDirectCatalogMenuQuestion, isCatalogPilotTester, pilotMessageText, pilotOrderText } from "../supabase/functions/_shared/whatsapp-catalog-pilot.ts";

const menuQuestion = "quiero ver el menú";
const combinedQuestion = "mm y que pizzas tiene y que promoociones";
const restaurantId = "demo-restaurant";
const testerPhone = "59170000001";

test("Model pilot only serves the configured tester on the dedicated restaurant channel", () => {
  const scope = { restaurantId, testerPhone: "+591 7000 0001" };
  assert.equal(isCatalogPilotTester(scope, restaurantId, testerPhone), true);
  assert.equal(isCatalogPilotTester(scope, restaurantId, "59170000002"), false);
  assert.equal(isCatalogPilotTester(scope, "other-restaurant", testerPhone), false);
  assert.equal(isCatalogPilotTester(scope, null, testerPhone), false);
  assert.equal(isCatalogPilotTester({ restaurantId }, restaurantId, testerPhone), false);
});

test("menu, product questions and two-part questions still work without the provider", async () => {
  assert.deepEqual(await interpretCatalogQuestion(menuQuestion, "luna"), { kind: "menu", query: "", promotions: false, source: "rules" });
  assert.deepEqual(await interpretCatalogQuestion("¿qué hamburguesas tiene?", "luna"), { kind: "catalog", query: "hamburguesas", promotions: false, source: "rules" });
  assert.deepEqual(await interpretCatalogQuestion(combinedQuestion, "luna"), { kind: "catalog", query: "pizzas", promotions: true, source: "rules" });
  assert.deepEqual(await interpretCatalogQuestion("¿hay promos?", "luna"), { kind: "catalog", query: "", promotions: true, source: "rules" });
});

test("purchase commands and checkout data never reach the classifier", async () => {
  let requests = 0;
  const mustNotCall = async () => { requests++; return new Response(null, { status: 500 }); };
  for (const text of [
    "agregame dos clásicas", "quiero una pizza", "me das una clásica", "¿dos hamburguesas?", "agrega una pizza del menú", "confirmo",
    "¿me llamas al 700 00001?", "¿la dirección es calle falsa?", "mi correo es qa@example.test",
  ]) {
    assert.equal(catalogQuestionText(text), null);
    assert.equal(await interpretCatalogQuestion(text, "luna", "test-secret", mustNotCall), null);
  }
  assert.equal(requests, 0);
});

function modelReply(value) {
  return Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ query: "", promotions: false, reply: "", ...value }) }] }] });
}

test("uses Luna with structured output and only the current question when there is no history", async () => {
  const result = await interpretCatalogQuestion("¿y la de pollo?", "luna", "test-secret", async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(init.body);
    assert.equal(body.model, "gpt-6-luna");
    assert.equal(body.input, "¿y la de pollo?");
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.equal(body.tools, undefined);
    assert.equal(body.previous_response_id, undefined);
    return modelReply({ kind: "catalog", query: "pollo frito", promotions: false });
  });
  assert.deepEqual(result, { kind: "catalog", query: "pollo frito", promotions: false, source: "model" });
});

test("uses the selected Meta or Gemini endpoint and validates structured catalog intent", async () => {
  const decision = { kind: "catalog", query: "pizza vegetariana", promotions: true };
  const text = JSON.stringify(decision);
  const spark = await interpretCatalogQuestion(combinedQuestion, "spark", "meta-secret", async (url, init) => {
    assert.equal(url, "https://api.meta.ai/v1/chat/completions");
    assert.equal(init.headers.Authorization, "Bearer meta-secret");
    const body = JSON.parse(init.body);
    assert.equal(body.model, "muse-spark-1.3-contributor");
    assert.equal(body.messages[1].content, combinedQuestion);
    assert.equal(body.response_format.json_schema.strict, true);
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: text } }] });
  });
  const gemini = await interpretCatalogQuestion(combinedQuestion, "gemini", "google-secret", async (url, init) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
    assert.equal(init.headers["x-goog-api-key"], "google-secret");
    const body = JSON.parse(init.body);
    assert.equal(body.contents[0].parts[0].text, combinedQuestion);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.equal(body.generationConfig.responseJsonSchema.additionalProperties, false);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ thought: true, text: "ignored" }, { text }] } }] });
  });
  assert.deepEqual(spark, { ...decision, source: "model" });
  assert.deepEqual(gemini, { ...decision, source: "model" });
});

test("short exchanges can get a natural reply and follow-ups carry bounded conversation context", async () => {
  const reply = "¡De nada! Si te apetece algo más, dime.";
  assert.deepEqual(await interpretCatalogQuestion("Muchas gracias", "luna", "x", async () => modelReply({ kind: "chat", reply })),
    { kind: "chat", reply, source: "model" });

  const history = [{ role: "assistant", text: "Encontré dos hamburguesas en la carta." }];
  const result = await interpretCatalogQuestion("¿Y la de pollo?", "luna", "x", async (_url, init) => {
    assert.deepEqual(JSON.parse(JSON.parse(init.body).input), { previousTurns: history, latestMessage: "¿Y la de pollo?" });
    return modelReply({ kind: "catalog", query: "hamburguesa de pollo" });
  }, { history });
  assert.deepEqual(result, { kind: "catalog", query: "hamburguesa de pollo", promotions: false, source: "model" });
});

test("checkout requests and drafts still use the order flow, and social messages degrade gracefully", async () => {
  const mustNotCall = () => assert.fail("This text should stay in the order flow");
  for (const text of ["Me quedo con esa", "quiero la de pollo", "agrega una", "listo", "me llamo María"]) {
    assert.equal(pilotMessageText(text), null);
    assert.equal(await interpretCatalogQuestion(text, "luna", "x", mustNotCall), null);
  }
  assert.equal(await interpretCatalogQuestion("Gracias", "luna", "x", mustNotCall, { catalogOnly: true }), null);
  assert.equal(await interpretCatalogQuestion("Gracias", "luna", "x", async () => new Response(null, { status: 503 })), null);
  assert.equal(await interpretCatalogQuestion("Gracias", "luna", "x", async () => modelReply({ kind: "chat", reply: "https://example.com" })), null);
});

test("provider errors and malformed model output fall back to the same catalog intent", async () => {
  const expected = { kind: "catalog", query: "pizzas", promotions: true, source: "rules" };
  assert.deepEqual(await interpretCatalogQuestion(combinedQuestion, "luna", "x", async () => new Response(null, { status: 429 })), expected);
  assert.deepEqual(await interpretCatalogQuestion(combinedQuestion, "luna", "x", async () => { throw new Error("timeout"); }), expected);
  assert.deepEqual(await interpretCatalogQuestion(combinedQuestion, "luna", "x", async () => modelReply({ kind: "order", query: 17 })), expected);
  assert.deepEqual(await interpretCatalogQuestion(combinedQuestion, "luna", "x", async () => modelReply({ kind: "other", query: "", promotions: false })), expected);
});

test("the webhook answers with the current restaurant's prices and explicit promotions while keeping the draft", async () => {
  const path = new URL("../supabase/functions/whatsapp-webhook/index.ts", import.meta.url);
  const source = ts.createSourceFile(path.pathname, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const declaration = source.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "answerPilotMessage");
  assert.ok(declaration);
  const code = ts.transpileModule(declaration.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  let selectedModel = "spark";
  let apiKey;
  const db = { from: (table) => {
    assert.equal(table, "platform_whatsapp_settings");
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { catalog_pilot_model: selectedModel } }) }) }) };
  } };
  const dependencies = {
    Deno: { env: { get: (key) => ({ WHATSAPP_CATALOG_PILOT_RESTAURANT_ID: restaurantId, WHATSAPP_CATALOG_PILOT_TEST_PHONE: testerPhone, WHATSAPP_META_API_KEY: apiKey })[key] } },
    catalogPilotModels, catalogPilotKeyNames, catalogPilotLabels,
    isPilotRestaurantSender: (id, phone) => isCatalogPilotTester({ restaurantId, testerPhone }, id, phone),
    catalogQuestionText,
    isDirectCatalogMenuQuestion,
    recordStage: () => {},
    channelContext: { getStore: () => undefined },
    pilotMessageText,
    interpretCatalogQuestion,
    getOpenDraft: async () => ({ checkout_step: "variant" }),
    listProducts: async (_db, id) => {
      assert.equal(id, restaurantId);
      return [
        { id: "pizza", name: "Pizza margarita", price: 45, product_kind: "standard", is_featured: true },
        { id: "offer", name: "Promo del día", price: 50, product_kind: "promotion" },
      ];
    },
    listCategories: async () => [],
    formatMoney: String,
    parseGlobalCatalogSearchInput: (query) => ({ query }),
    scoreLocalCatalogMatch: (search, product) => search.query === "pizzas" && product.name.startsWith("Pizza") ? 100 : 0,
    productListRow: (product) => ({ id: `PRODUCT:${product.id}`, title: product.name, description: `Bs ${product.price}` }),
    sendWhatsAppListMessage: async (message) => {
      assert.equal(message.to, testerPhone);
      assert.ok(message.body.includes("Reglas de respaldo · " + catalogPilotLabels[selectedModel] + " sin clave"));
      assert.equal(message.buttonText, "Ver opciones");
      assert.deepEqual(message.sections, [
        { title: "Opciones de la carta", rows: [{ id: "PRODUCT:pizza", title: "Pizza margarita", description: "Bs 45" }] },
        { title: "Promociones vigentes", rows: [{ id: "PRODUCT:offer", title: "Promo del día", description: "Bs 50" }] },
      ]);
    },
    updateConversationState: () => assert.fail("looking at the menu should preserve an active draft"),
  };
  const answer = Function(...Object.keys(dependencies), code + "\nreturn answerPilotMessage;")(...Object.values(dependencies));
  const conversation = { id: "draft", state: "drafting_order" };
  assert.equal(await answer(db, { from_phone: testerPhone }, conversation, restaurantId, combinedQuestion), true);
  assert.equal(await answer(db, { from_phone: "59170000002" }, conversation, restaurantId, combinedQuestion), false);
  selectedModel = "gemini";
  assert.equal(await answer(db, { from_phone: testerPhone }, conversation, restaurantId, combinedQuestion), true);
  selectedModel = "off";
  assert.equal(await answer(db, { from_phone: testerPhone }, conversation, restaurantId, combinedQuestion), false);
  selectedModel = "spark";
  dependencies.getOpenDraft = async () => ({ checkout_step: "address" });
  const checkoutAnswer = Function(...Object.keys(dependencies), code + "\nreturn answerPilotMessage;")(...Object.values(dependencies));
  assert.equal(await checkoutAnswer(db, { from_phone: testerPhone }, conversation, restaurantId, combinedQuestion), false);

  apiKey = "test-key";
  const previous = [{ role: "user", text: "Hola, estoy viendo qué comer" }];
  dependencies.recentPilotTurns = async () => previous;
  dependencies.interpretCatalogQuestion = async (text, model, key, _fetch, options) => {
    assert.equal(text, "No sé qué pedir todavía");
    assert.equal(model, "spark");
    assert.equal(key, apiKey);
    assert.deepEqual(options.history, previous);
    assert.equal(options.catalogOnly, false);
    assert.equal(typeof options.onTiming, "function");
    return { kind: "chat", reply: "¿Se te antoja algo liviano o algo más contundente?", source: "model" };
  };
  let sent = 0;
  dependencies.sendWhatsAppTextMessage = async (message) => {
    sent++;
    assert.deepEqual(message, {
      to: testerPhone,
      body: "¿Se te antoja algo liviano o algo más contundente?\n\nModo prueba · Muse Spark 1.3 Contributor",
      source: "pilot_reply",
    });
  };
  const chat = Function(...Object.keys(dependencies), code + "\nreturn answerPilotMessage;")(...Object.values(dependencies));
  const browsing = { id: "pilot", state: "browsing_menu" };
  assert.equal(await chat(db, { from_phone: testerPhone }, browsing, restaurantId, "No sé qué pedir todavía"), true);
  assert.equal(await chat(db, { from_phone: testerPhone }, browsing, restaurantId, "Me quedo con esa"), false);
  assert.equal(await chat(db, { from_phone: testerPhone }, { ...browsing, state: "handoff" }, restaurantId, "Hola"), false);
  assert.equal(sent, 1);

  dependencies.getOpenDraft = async () => ({ checkout_step: "variant" });
  dependencies.interpretCatalogQuestion = async () => ({ kind: "catalog", query: "promocion", promotions: true, source: "model" });
  dependencies.parseGlobalCatalogSearchInput = () => ({ query: "", wantsPromotions: true });
  dependencies.sendWhatsAppListMessage = async ({ buttonText, sections }) => {
    assert.equal(buttonText, "Ver promociones");
    assert.deepEqual(sections, [
      { title: "Promociones vigentes", rows: [{ id: "PRODUCT:offer", title: "Promo del día", description: "Bs 50" }] },
    ]);
  };
  const promos = Function(...Object.keys(dependencies), code + "\nreturn answerPilotMessage;")(...Object.values(dependencies));
  assert.equal(await promos(db, { from_phone: testerPhone }, conversation, restaurantId, "hola buenas noches quiero ver su promocion"), true);
});

test("promotion-only requests discard a model query that would show regular products", async () => {
  const text = "hola buenas noches quiero ver su promocion";
  const expected = { kind: "catalog", query: "", promotions: true };
  assert.deepEqual(await interpretCatalogQuestion(text, "luna"), { ...expected, source: "rules" });
  assert.deepEqual(await interpretCatalogQuestion(text, "luna", "x", async () =>
    modelReply({ kind: "menu", query: "promocion", promotions: true })),
  { ...expected, source: "model" });
});

test("Pruebas suggests a typo correction with its original quantity and waits for selection", async () => {
  const path = new URL("../supabase/functions/whatsapp-webhook/index.ts", import.meta.url);
  const source = ts.createSourceFile(path.pathname, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const names = [
    "tryBeginProductFromText", "resolveProductFromText", "sendProductSearchCandidates", "productListRow",
    "findProductTypoCandidates", "parseProductSearchInput", "parseGlobalCatalogSearchInput", "normalizeForMatch",
    "productNameTypoDistance", "wordEditDistance", "scoreProductMatch", "scoreLocalCatalogMatch",
    "baseCatalogProductScore", "scoreTextMatch", "scoreWithCatalogIntent", "scoreCatalogWithoutQuery",
    "searchTokens", "singularizeSearchToken", "productSearchStopWords", "globalCatalogIntentTokens",
    "globalCatalogCategoryTokens", "checkoutSignalTokens", "normalizeQuantity", "quantityWordValue",
    "isPromotionProduct", "truncate", "formatMoney",
  ];
  const declarations = source.statements.filter((node) => ts.isFunctionDeclaration(node) && names.includes(node.name?.text));
  assert.equal(declarations.length, names.length);
  const code = ts.transpileModule(declarations.map((node) => node.getText(source)).join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  let listed;
  let selected;
  const dependencies = {
    branchRestaurantId: () => restaurantId,
    isPilotRestaurantSender: (id, phone) => id === restaurantId && phone === testerPhone,
    pilotOrderText,
    listCategories: async () => [{ id: "pizzas", name: "Pizzas" }],
    listProducts: async () => [
      { id: "ham-cheese", name: "Jamón y queso", category_id: "pizzas", price: 60 },
      { id: "ham-corn", name: "Jamón y choclitos", category_id: "pizzas", price: 60 },
      { id: "coffee", name: "Café americano", price: 10 },
      { id: "latte", name: "Café latte", price: 15 },
      { id: "burger", name: "Hamburguesa clásica", price: 28 },
    ],
    ensureOpenDraft: async () => {},
    updateConversationState: async () => {},
    beginProductConfiguration: async (...args) => { selected = args.slice(-2); },
    sendWhatsAppInteractiveButtons: async (message) => { listed = message; },
    sendWhatsAppListMessage: async (message) => { listed = message; },
  };
  const route = Function(...Object.keys(dependencies), code + "\nreturn tryBeginProductFromText;")(...Object.values(dependencies));
  const context = [{}, { from_phone: testerPhone }, { id: "draft" }, {}, { id: restaurantId, name: "Pruebas" }];
  const typo = "ok quiero un cafe asmriucano";
  assert.equal(pilotMessageText(typo), null);
  assert.equal(await route(...context, typo), true);
  assert.match(listed.body, /¿Te referías a Café americano/);
  assert.deepEqual(listed.buttons.map(({ id }) => id), ["PRODUCT_QTY:1:coffee"]);
  assert.equal(selected, undefined);
  assert.equal(await route(...context, "okey kiero dos cafés amercianos"), true);
  assert.deepEqual(listed.buttons.map(({ id }) => id), ["PRODUCT_QTY:2:coffee"]);
  assert.equal(selected, undefined);
  for (const text of ["quiero una jamon y qaso", "kiero una jmaon y qaso", "kiero una pizza de jmaon y qeso"]) {
    assert.equal(await route(...context, text), true);
    assert.deepEqual(listed.buttons.map(({ id }) => id), ["PRODUCT_QTY:1:ham-cheese"]);
    assert.equal(selected, undefined);
  }
  assert.equal(await route(...context, "quiero un café americano"), true);
  assert.deepEqual(selected, ["coffee", 1]);
  assert.equal(await route(...context, "quiero un sushi inexistentex"), false);
});

test("Meta receives actionable rows under their own headings and the webhook reads the product selection", async () => {
  const code = readFileSync(new URL("../supabase/functions/whatsapp-webhook/index.ts", import.meta.url), "utf8");
  const source = ts.createSourceFile("webhook.ts", code, ts.ScriptTarget.Latest, true);
  const names = ["sendWhatsAppListMessage", "extractCommand", "objectValue", "stringValue", "truncate", "productListRow", "formatMoney"];
  const declarations = source.statements.filter((node) => ts.isFunctionDeclaration(node) && names.includes(node.name?.text));
  const js = ts.transpileModule(declarations.map((node) => node.getText(source)).join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  let outbound;
  const { sendWhatsAppListMessage, extractCommand, productListRow } = Function("sendMetaWhatsAppMessage",
    js + "\nreturn { sendWhatsAppListMessage, extractCommand, productListRow };")((body, source) => { outbound = { body, source }; });
  const product = productListRow({ id: "pizza", name: "Jamón y queso", price: 60 });
  const offer = productListRow({ id: "promo", name: "Promo de pizza", price: 50 });
  await sendWhatsAppListMessage({
    to: testerPhone, body: "Toca para elegir", buttonText: "Ver opciones", source: "pilot_reply",
    sections: [{ title: "Pizzas", rows: [product] }, { title: "Promociones", rows: [offer] }],
  });
  assert.equal(outbound.source, "pilot_reply");
  assert.equal(outbound.body.interactive.type, "list");
  assert.deepEqual(outbound.body.interactive.action.sections.map((section) => section.rows.map(({ id }) => id)),
    [["PRODUCT:pizza"], ["PRODUCT:promo"]]);
  assert.deepEqual(extractCommand({ message_type: "interactive", payload: { message: { interactive: { list_reply: offer } } } }),
    { kind: "PRODUCT:promo", value: "PRODUCT:promo", text: "Promo de pizza" });
});

test("the database accepts only the three pilot models and pause, and only Superadmin can switch", async () => {
  const db = new PGlite();
  const directory = new URL("../supabase/migrations/", import.meta.url);
  try {
    await db.exec(`
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function public.is_superadmin() returns boolean language sql stable as $$
        select current_setting('test.role', true) = 'superadmin'
      $$;
      create function public.set_updated_at() returns trigger language plpgsql as $$
        begin new.updated_at := now(); return new; end $$;
    `);
    await db.exec(readFileSync(new URL("0088_platform_whatsapp_settings.sql", directory), "utf8"));
    await db.exec(readFileSync(new URL("20261203005711_whatsapp_catalog_pilot_model.sql", directory), "utf8"));
    await db.exec("set role authenticated; set test.role = 'owner'");
    assert.deepEqual((await db.query("update platform_whatsapp_settings set catalog_pilot_model = 'gemini' returning id")).rows, []);
    await db.exec("set test.role = 'superadmin'");
    assert.deepEqual((await db.query("select catalog_pilot_model from platform_whatsapp_settings")).rows, [{ catalog_pilot_model: "spark" }]);
    for (const catalog_pilot_model of catalogPilotModels) {
      assert.deepEqual((await db.query("update platform_whatsapp_settings set catalog_pilot_model = $1 returning catalog_pilot_model", [catalog_pilot_model])).rows, [{ catalog_pilot_model }]);
    }
    await assert.rejects(db.query("update platform_whatsapp_settings set catalog_pilot_model = 'arbitrary'"), /catalog_pilot_model_check/);
  } finally {
    await db.close();
  }
});

test("unambiguous menu skips the provider and reports direct timing", async () => {
  let calls = 0;
  const events = [];
  const result = await interpretCatalogQuestion("quiero ver el menú", "spark", "test", async () => {
    calls++;
    throw new Error("unexpected provider call");
  }, { onTiming: event => events.push(event) });
  assert.equal(calls, 0);
  assert.equal(result.kind, "menu");
  assert.equal(result.source, "direct");
  assert.equal(events[0].outcome, "direct");
  assert.equal(events[0].model, "spark");
});

test("provider failure keeps deterministic backup and records HTTP status", async () => {
  const events = [];
  const reply = await interpretCatalogQuestion("¿qué hamburguesas tienen?", "spark", "test",
    async () => new Response(null, { status: 429 }), { onTiming: event => events.push(event) });
  assert.equal(reply.source, "rules");
  assert.equal(events[0].outcome, "http_error");
  assert.equal(events[0].status, 429);
});

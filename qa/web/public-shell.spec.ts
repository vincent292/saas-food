import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import path from "node:path";

test("portada pública: visual, responsive, accesible y sin red externa", async ({ page }, testInfo) => {
  const baseOrigin = new URL(String(testInfo.project.use.baseURL)).origin;
  const externalRequests: string[] = [];
  const pageErrors: string[] = [];

  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("**/*", async (route) => {
    const requestURL = new URL(route.request().url());
    if (["data:", "blob:"].includes(requestURL.protocol) || requestURL.origin === baseOrigin) {
      await route.continue();
      return;
    }
    externalRequests.push(`${route.request().method()} ${requestURL.origin}${requestURL.pathname}`);
    await route.abort("blockedbyclient");
  });

  const response = await page.goto("/", { waitUntil: "networkidle" });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("body")).toBeVisible();
  await page.waitForTimeout(1_000);
  await page.locator("[data-nextjs-dev-tools-button]").evaluateAll((buttons) => {
    for (const button of buttons) {
      const root = button.getRootNode();
      if (!(root instanceof ShadowRoot) || root.querySelector("#qa-hide-next-devtools")) continue;
      const style = document.createElement("style");
      style.id = "qa-hide-next-devtools";
      style.textContent = "[data-next-badge-root],[data-nextjs-dev-tools-button]{display:none!important}";
      root.append(style);
    }
  });
  await expect.soft(page).toHaveScreenshot("public-home.png", {
    animations: "disabled",
    fullPage: true,
    maxDiffPixelRatio: 0.001,
    stylePath: path.join(process.cwd(), "qa/web/screenshot.css"),
  });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "La página no debe desbordarse horizontalmente").toBeLessThanOrEqual(1);

  const smallTargets = await page.locator('button:visible, [role="button"]:visible').evaluateAll((elements) =>
    elements.flatMap((element) => {
      if (element.closest("nextjs-portal") || element.getAttribute("aria-label") === "Open Next.js Dev Tools") return [];
      const box = element.getBoundingClientRect();
      if (box.width >= 44 && box.height >= 44) return [];
      return [{ label: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 80) || element.tagName, width: Math.round(box.width), height: Math.round(box.height) }];
    }),
  );

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const severeA11y = axe.violations
    .filter((violation) => ["critical", "serious"].includes(String(violation.impact)))
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
      examples: violation.nodes.slice(0, 5).map((node) => node.target),
    }));
  const qaSummary = { externalRequests, pageErrors, smallTargets, severeA11y };

  await testInfo.attach("qa-summary", { body: JSON.stringify(qaSummary, null, 2), contentType: "application/json" });
  await testInfo.attach("axe-results", { body: JSON.stringify(axe, null, 2), contentType: "application/json" });

  expect.soft(externalRequests, "El modo aislado no permite tráfico a hosts externos").toEqual([]);
  expect.soft(pageErrors, "No debe haber excepciones de página").toEqual([]);
  expect.soft(smallTargets, "Los botones táctiles deben medir al menos 44×44 CSS px").toEqual([]);
  expect.soft(severeA11y, "No debe haber violaciones axe serias o críticas").toEqual([]);
});

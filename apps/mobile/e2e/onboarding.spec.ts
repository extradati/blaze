import { expect, test, type Page } from "./test";

const welcome = (page: Page) => page.getByTestId("welcome");
const tour = (page: Page) => page.getByTestId("tour");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const LOCATE = "Show my location", FOLLOW = "Follow my location", LOAD = "Load GPX track";

// The map library draws its own zoom buttons: they must stay under the welcome screen and the dimmed layer.
const mapButtonsCovered = (page: Page) => page.evaluate(() => {
  const zoom = document.querySelector(".maplibregl-ctrl-zoom-in");
  if (!zoom) return null; // map not ready yet
  const r = zoom.getBoundingClientRect();
  return !zoom.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
});

test.use({ firstLaunch: true, viewport: { width: 360, height: 740 } });

test.describe("with location allowed", () => {
  test.use({ permissions: ["geolocation"], geolocation: { longitude: 6.87, latitude: 45.92 } });

  test("welcome, then the tour moves on as each button is pressed; not shown again", async ({ page }) => {
    await page.goto("/");
    await expect(welcome(page)).toContainText("Follow your GPX track on a topo map");
    await expect.poll(() => mapButtonsCovered(page)).toBe(true);
    await page.screenshot({ path: "test-results/welcome.png" });
    await button(page, "Show me how").click();

    await expect(tour(page)).toContainText("see where you are");
    await expect(button(page, FOLLOW)).toBeDisabled(); // only the button of this step works
    await expect(button(page, LOAD)).toBeDisabled();
    expect(await mapButtonsCovered(page)).toBe(true);
    await page.screenshot({ path: "test-results/tour-locate.png" });
    await button(page, LOCATE).click();
    await expect(page.getByTestId("trek-map")).toHaveAttribute("data-user-location", "6.87,45.92");

    await expect(tour(page)).toContainText("keep the map centered");
    await button(page, FOLLOW).click();
    await expect(tour(page)).toContainText("Tap again to stop");
    await expect(button(page, FOLLOW)).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({ path: "test-results/tour-follow.png" });
    await button(page, FOLLOW).click();
    await expect(button(page, FOLLOW)).toHaveAttribute("aria-pressed", "false");

    await expect(tour(page)).toContainText("GPX file");
    await page.screenshot({ path: "test-results/tour-load.png" });
    const chooser = page.waitForEvent("filechooser");
    await button(page, LOAD).click();
    await (await chooser).setFiles(`${__dirname}/fixtures/sample.gpx`);
    await expect(tour(page)).toBeHidden();
    await expect(page.getByTestId("track-card")).toContainText("Rifugio Test Loop");

    await page.reload();
    await expect(button(page, "Help")).toBeVisible();
    await expect(welcome(page)).toBeHidden();
    await page.screenshot({ path: "test-results/after-tour.png" });
  });
});

test("location is not read until the button is pressed", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.geoCalls = 0;
    for (const fn of ["getCurrentPosition", "watchPosition"] as const) {
      const orig = navigator.geolocation[fn].bind(navigator.geolocation);
      (navigator.geolocation as any)[fn] = (...a: any[]) => (w.geoCalls++, (orig as any)(...a));
    }
  });
  await page.goto("/");
  await button(page, "Show me how").click();
  await expect(tour(page)).toBeVisible();
  expect(await page.evaluate(() => (window as any).geoCalls)).toBe(0);
  await button(page, LOCATE).click();
  await expect.poll(() => page.evaluate(() => (window as any).geoCalls)).toBeGreaterThan(0);
});

test("location denied and no GPX file do not block the tour", async ({ page }) => {
  await page.goto("/");
  await button(page, "Show me how").click();
  await button(page, LOCATE).click();
  await expect(tour(page).getByRole("alert")).toHaveText(/denied|Could not get/);
  await page.screenshot({ path: "test-results/tour-error.png" });
  await button(page, "Next").click();
  await expect(tour(page)).toContainText("keep the map centered");
  await expect(page.getByRole("alert")).toBeHidden();
  await button(page, "Next").click();

  const chooser = page.waitForEvent("filechooser");
  await button(page, LOAD).click();
  await chooser;
  await page.locator('input[type="file"]').dispatchEvent("cancel"); // the user closes the file picker
  await expect(tour(page)).toBeHidden();
});

test("a slow location answer does not skip a step the user has not done", async ({ page }) => {
  await page.addInitScript(() => {
    (navigator.geolocation as any).getCurrentPosition = (ok: PositionCallback) => {
      (window as any).answer = () => ok({ coords: { longitude: 6.87, latitude: 45.92, accuracy: 5 }, timestamp: Date.now() } as GeolocationPosition);
    };
  });
  await page.goto("/");
  await button(page, "Show me how").click();
  await button(page, LOCATE).click();
  await button(page, "Next").click();
  await page.evaluate(() => (window as any).answer());
  await expect(page.getByTestId("trek-map")).toHaveAttribute("data-user-location", "6.87,45.92");
  await expect(tour(page)).toContainText("keep the map centered");
});

test("can be skipped for good, and opened again from the help button", async ({ page }) => {
  await page.goto("/");
  await button(page, "Skip").click();
  await expect(welcome(page)).toBeHidden();
  await page.reload();
  await expect(button(page, LOCATE)).toBeEnabled();
  await expect(welcome(page)).toBeHidden();

  await button(page, "Help").click();
  await button(page, "Show me how").click();
  await button(page, "Skip tour").click();
  await expect(tour(page)).toBeHidden();
  await expect(button(page, LOAD)).toBeEnabled();
});

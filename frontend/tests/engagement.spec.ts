import {test,expect} from "@playwright/test";
import {authenticateStudent} from "./fixtures/authenticated-student";

test("anonymous warm-up explains and remembers a submitted answer",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto("/");
  const card=page.getByRole("region",{name:"Daily warm-up"});
  await expect(card.locator(".apt-option")).toHaveCount(4);
  await card.locator(".apt-option").first().click();
  await card.getByRole("button",{name:"Check answer"}).click();
  await expect(card.getByRole("status")).toBeVisible();
  await page.reload();
  await expect(card.locator(".apt-option").first()).toHaveAttribute("aria-pressed","true");
  await expect(card.getByRole("link")).toHaveAttribute("href","/placement-preparation");
  expect(await card.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
});

test("dashboard resumes a saved sprint with its selection",async({page})=>{
  await authenticateStudent(page);
  await page.goto("/battle/round?mode=sprint");
  await page.getByText("Start practice").click();
  await page.locator("section button[aria-pressed]").first().click();
  await page.goto("/dashboard");
  await page.getByRole("link",{name:/Resume Aptitude sprint/}).click();
  await expect(page.locator("section button[aria-pressed]").first()).toHaveAttribute("aria-pressed","true");
});
test("adjacent rounds share one progress read and document",async({page})=>{
await authenticateStudent(page);
let docs=0,reads=0;
page.on("request",r=>{if(r.resourceType()==="document")docs++});
let state:any;
await page.route("**/api/v1/battle/placement/progress",async r=>{
if(r.request().method()==="GET"){reads++;await new Promise(resolve=>setTimeout(resolve,450))}else state={...r.request().postDataJSON(),offset:5,days:[]};
await r.fulfill({json:{tracks:state?{Aptitude:state}:{}}})});
await page.goto("/battle");
await page.waitForTimeout(900);
const t=Date.now();
await page.getByRole("link",{name:"Aptitude & Reasoning",exact:true}).click();
await page.locator(".apt-option").first().waitFor();const first=Date.now()-t;
for(let i=0;i<5;i++){await page.locator(".apt-option").first().click();await page.getByRole("button",{name:i===4?"Review round":"Next",exact:true}).click()}
await page.getByText("Progress synced.").waitFor();
const start=Date.now();await page.getByText("Next round",{exact:true}).click();await page.locator(".apt-option").first().waitFor();
expect(docs).toBe(1);expect(reads).toBe(1);
console.log({first,next:Date.now()-start,docs,reads});
});

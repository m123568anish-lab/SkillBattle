import {test,expect} from "@playwright/test";

test("public class challenge works without sign-in",async({page})=>{
  test.setTimeout(180000);
  await page.setViewportSize({width:360,height:800});
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:undefined}));
  await page.goto("/placement-preparation?via=class&private=secret");
  await page.getByRole("button",{name:"Start timer"}).click();
  await expect(page.getByRole("timer")).toHaveText("2:59",{timeout:5000});
  await page.getByText("Reset timer").click();
  await expect(page.getByRole("timer")).toHaveText("3:00");
  await page.getByText("Challenge a friend or your class").click();
  await page.getByText("Copy class invite").click();
  const invite=await page.getByLabel("Invitation to copy").inputValue();
  expect(invite).toContain("https://www.qubira.in/placement-preparation?via=class");
  expect(invite).not.toContain("secret");
  for(const channel of ["WhatsApp","LinkedIn"]){
    const url=await page.getByRole("link",{name:new RegExp(channel)}).getAttribute("href");
    expect(decodeURIComponent(url!)).toContain("?via="+channel.toLowerCase());
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.locator("article")).toHaveCount(3);
});
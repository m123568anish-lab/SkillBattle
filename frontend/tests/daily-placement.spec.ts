import { test, expect } from "@playwright/test";

test("daily practice grades after submission, keeps set progress and shares the selected set", async ({page})=>{
 test.setTimeout(150000);
 await page.setViewportSize({width:360,height:800});
 await page.goto("/placement-preparation?set=1");
 await expect(page.locator("article")).toHaveCount(3);
 const submit=page.getByRole("button",{name:"Check my score"});
 await expect(submit).toBeDisabled();
 for(const name of ["9 h 30 min","Mira","Sum all values"])await page.getByRole("radio",{name,exact:true}).check();
 await expect(page.getByText(/Equal pairs cancel/)).toHaveCount(0);
 await submit.click();
 await expect(page.getByText("Your score · 2/3")).toBeVisible({timeout:20000});
 await expect(page.getByText(/Equal pairs cancel/)).toBeVisible();
 await page.getByText("Retry set").click();
 await expect(submit).toBeDisabled();
 await page.reload();
 await expect(page.getByText("1/7 completed")).toBeVisible();
 await page.getByRole("link",{name:/Set 2/}).click();
 await expect(page.getByText(/A laptop costs/)).toBeVisible({timeout:15000});
 await page.getByText("Challenge a friend or your class").click();
 expect(decodeURIComponent((await page.getByRole("link",{name:/WhatsApp/}).getAttribute("href"))!)).toContain("via=whatsapp&set=2");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

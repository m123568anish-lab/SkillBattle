import {expect,test} from "@playwright/test";
import {authenticateStudent} from "./fixtures/authenticated-student";

for(const width of [390,1440]){
 test("battle actions and active question at "+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  await authenticateStudent(page);
  await page.goto("/battle");
  const nav=page.getByRole("navigation",{name:"Choose a battle"});
  await expect(nav.getByRole("link")).toHaveCount(3);
  await expect(nav.locator("strong")).toHaveText(["Solo","Multiplayer","Aptitude & Reasoning"]);
  await nav.getByRole("link",{name:"Aptitude & Reasoning"}).click();
  await expect(page.locator("section button[aria-pressed]")).toHaveCount(4);
  await page.route("**/api/v1/battle/route-check",route=>route.fulfill({json:{
   id:"route-check",title:"Placement duel",status:"running",max_players:2,difficulty:"medium",
   mode:"duo",battle_type:"general",current_section_index:0,questions_data:[{
    question_type:"mcq",questions:[{id:1,title:"Graph search",description:"Choose a traversal",options:["BFS","DFS","Heap","Trie"]}]
   }]
  }}));
  await page.goto("/battle/route-check");
  await expect(page.getByRole("timer").first()).toBeVisible();
  const next=page.getByRole("button",{name:"Next question"});
  await expect(next).toBeDisabled();
  await page.getByRole("radio").first().check();
  await expect(next).toBeEnabled();
  await expect(page.getByText("Correct",{exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 });
}

for(const device of [false,true]){
 test("coach labels its source, on-device model "+device,async({page})=>{
   await authenticateStudent(page);
   await page.addInitScript(enabled=>{
    Object.defineProperty(window,"LanguageModel",{value:enabled?{
      availability:async()=>"available",create:async()=>({prompt:async()=>"Local AI example",destroy:()=>{}})
    }:undefined});
   },device);
   await page.route("**/api/v1/coach/chat",r=>r.fulfill({json:{reply:"Example about sorted arrays",source:"study_guide"}}));
   await page.goto("/coach");
   await page.getByLabel("Message AI Coach").fill("Explain binary search");
   await page.getByLabel("Send question").click();
   await expect(page.getByText(device?"On-device AI":"Study guide · prepared lesson",{exact:true})).toBeVisible();
   await expect(page.getByText(device?"Local AI example":"Example about sorted arrays",{exact:true})).toBeVisible();
 });
}

test("analytics limits learning events to consented routes", async ({page})=>{
  let loads=0;
  await page.route("https://www.googletagmanager.com/**", route=>{
    loads++;
    return route.fulfill({contentType:"application/javascript",body:""});
  });
  await page.route("https://www.qubira.in/**", route=>route.request().url().includes("public-metrics.html")
    ? route.fulfill({path:"public/public-metrics.html"})
    : route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto("https://www.qubira.in/battle?private=hidden");
  for(const [choice,path,count] of [["no","/",0],["yes","/battle",0],["learning","/battle/123",0],["learning","/battle",1]] as const){
    await page.evaluate(([choice,path])=>new Promise<void>(resolve=>{
      localStorage.setItem("qubira:analytics-choice:v1",choice);
      const frame=document.createElement("iframe");
      frame.onload=()=>resolve();
      frame.src="/public-metrics.html#"+path;
      document.body.replaceChildren(frame);
    }),[choice,path]);
    expect(loads).toBe(count);
  }
  expect(page.frames()[1].url()).toBe("https://www.qubira.in/battle");
});

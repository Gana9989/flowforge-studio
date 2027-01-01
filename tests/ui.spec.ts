import {test,expect} from "@playwright/test";
test("default pipeline runs and results are visible",async({page})=>{
  await page.goto("/");
  await expect(page.getByText("FlowForge",{exact:false}).first()).toBeVisible();
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible();
  await expect(page.getByRole("cell",{name:"90",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Execution log"}).click();
  await expect(page.locator(".log-row")).toHaveCount(5);
  await page.getByRole("button",{name:"Run history"}).click();
  await expect(page.locator(".history-row")).toHaveCount(1);
});
test("template branching and server execution",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Templates"}).click();
  await page.getByRole("button",{name:"Score decision",exact:true}).click();
  await page.getByRole("button",{name:"Run workflow"}).click();
  await page.getByRole("button",{name:"Execution log"}).click();
  await expect(page.locator(".log-row").filter({hasText:"skipped"})).toHaveCount(1);
  await page.getByRole("combobox",{name:"Engine mode"}).selectOption("server");
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("6 output records")).toBeVisible();
});
test("mobile fits its viewport",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/");
  await expect(page.getByRole("button",{name:"Run workflow"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible();
});
test("v2 merge and local saved snapshot",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Templates"}).click();
  await page.getByRole("button",{name:"Multi-stream merge",exact:true}).click();
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByRole("cell",{name:"84.67",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Save",exact:true}).click();
  await page.getByRole("button",{name:"Workflows",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Open Multi-stream data merge"})).toBeVisible();
});
test("v2 offline feedback lab",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Templates"}).click();
  await page.getByRole("button",{name:"Feedback sentiment lab",exact:true}).click();
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByRole("cell",{name:"positive",exact:true})).toBeVisible();
  await expect(page.getByRole("cell",{name:"negative",exact:true})).toBeVisible();
});
test("v2 sign in/register and queued execution through UI",async({page})=>{
  await page.goto("/");
  await page.getByRole("combobox",{name:"Engine mode"}).selectOption("queue");
  await page.getByLabel("Email",{exact:true}).fill("browser-"+Date.now()+"@example.test");
  await page.getByLabel("Password",{exact:true}).fill("browser-test-password123");
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await expect(page.getByRole("dialog",{name:"Server workspace"})).toHaveCount(0);
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible({timeout:15000});
  await page.getByRole("button",{name:"Server jobs"}).click();
  await expect(page.locator(".log-row").filter({hasText:"success"})).toBeVisible();
});

test("workspace navigation preserves an unfinished draft and opens saved workflows",async({page})=>{
  await page.goto("/");
  await page.getByRole("textbox",{name:"Workflow name"}).fill("My student cleaning draft");
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"My student cleaning draft"})).toBeVisible();
  await page.getByRole("button",{name:"Continue editing"}).click();
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("My student cleaning draft");
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await page.getByRole("button",{name:"New workflow",exact:true}).click();
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("Untitled workflow");
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await page.getByRole("textbox",{name:"Search workflows"}).fill("student cleaning");
  await page.getByRole("button",{name:"Open My student cleaning draft",exact:true}).click();
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("My student cleaning draft");
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("My student cleaning draft");
});
test("mobile workspace opens, fits and offers templates",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/");
  await page.getByRole("button",{name:"Workflows",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Use template Feedback sentiment lab"}).click();
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("Feedback sentiment lab");
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByRole("cell",{name:"positive",exact:true})).toBeVisible();
});
test("workspace import keeps the existing workflow available",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  const chooser=page.waitForEvent("filechooser");
  await page.getByRole("button",{name:"Import workflow",exact:true}).click();
  await (await chooser).setFiles({name:"demo.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({name:"Imported pipeline",nodes:[{id:"trigger",type:"workflow",position:{x:50,y:100},data:{kind:"trigger",label:"Manual trigger",config:{}}}],edges:[]}))});
  await expect(page.getByRole("textbox",{name:"Workflow name"})).toHaveValue("Imported pipeline");
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await expect(page.getByRole("button",{name:"Open Student score pipeline",exact:true})).toBeVisible();
});

test("professional editor styles and output chart remain usable",async({page})=>{
  await page.goto("/");
  await expect(page.locator(".topbar")).toHaveCSS("background-color","rgb(255, 255, 255)");
  await expect(page.getByRole("button",{name:"Run workflow"})).toHaveCSS("background-color","rgb(35, 90, 203)");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible();
  await expect(page.locator(".chart-label")).toHaveText("average");
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  await expect(page.getByRole("button",{name:"New workflow"})).toBeVisible();
});

test("dark theme works in the editor and persists across navigation and reload",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Switch to dark mode"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.locator(".topbar")).toHaveCSS("background-color","rgb(25, 25, 25)");
  await expect(page.locator(".library")).toHaveCSS("background-color","rgb(25, 25, 25)");
  await expect(page.locator(".inspector")).toHaveCSS("background-color","rgb(25, 25, 25)");
  await expect(page.locator(".canvas")).toHaveCSS("background-color","rgb(17, 17, 17)");
  await expect(page.locator(".flow-node").first()).toHaveCSS("background-color","rgb(36, 36, 36)");
  await page.getByRole("button",{name:"Run workflow"}).click();
  await expect(page.getByText("3 output records")).toBeVisible();
  await page.getByRole("button",{name:"Workspace",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  await expect(page.locator(".workspace-home")).toHaveCSS("background-color","rgb(18, 18, 18)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(page.getByRole("button",{name:"Switch to light mode"})).toBeVisible();
  await page.getByRole("button",{name:"Switch to light mode"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await expect(page.locator(".topbar")).toHaveCSS("background-color","rgb(255, 255, 255)");
});
test("mobile dark toggle stays in the viewport",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/");
  await page.getByRole("button",{name:"Switch to dark mode"}).click();
  await expect(page.getByRole("button",{name:"Switch to light mode"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Workflows",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your workspace"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Switch to light mode"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
});

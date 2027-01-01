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
  await expect(page.locator(".saved-menu").getByText("Multi-stream data merge")).toBeVisible();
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

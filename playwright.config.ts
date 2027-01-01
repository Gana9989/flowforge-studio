import {defineConfig} from "@playwright/test";
const executablePath=process.env.BROWSER_EXECUTABLE;
export default defineConfig({testDir:"./tests",testMatch:"**/*.spec.ts",workers:1,use:{baseURL:"http://127.0.0.1:4000",viewport:{width:1440,height:900},launchOptions:executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]}:{}},webServer:{command:"npm run start",url:"http://127.0.0.1:4000/api/health",reuseExistingServer:true,timeout:30000}});

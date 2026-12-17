import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'./tests',testMatch:'**/*.spec.ts',workers:1,timeout:60000,expect:{timeout:10000},
 use:{baseURL:'http://127.0.0.1:39462',channel:process.platform==='win32'?'msedge':undefined,screenshot:'only-on-failure'},
 webServer:{command:'node --import tsx server/main.ts',url:'http://127.0.0.1:39462/health',timeout:60000,env:{PORT:'39462',APP_ORIGIN:'http://127.0.0.1:39462',LOCAL_DB:':memory:',HOST:'127.0.0.1',DATABASE_URL:'',REDIS_URL:'',NODE_ENV:'test'}}
})

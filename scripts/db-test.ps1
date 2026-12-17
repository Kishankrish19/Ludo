$ErrorActionPreference = 'Stop'
$cluster = (Resolve-Path 'tmp/pgcheck/cluster').Path
$bin = (Resolve-Path 'tmp/pgcheck/node_modules/@embedded-postgres/windows-x64/native/bin').Path
$secret = (Get-Content tmp/pgcheck/secret.txt -Raw).Trim()
$env:DATABASE_URL = "postgresql://skies:$secret@127.0.0.1:39467/postgres?connection_limit=3"
$env:REDIS_URL = ''
$pg = Start-Process -FilePath "$bin\postgres.exe" -WindowStyle Hidden -ArgumentList '-D', $cluster, '-h','127.0.0.1','-p','39467','-c','shared_buffers=16MB' -RedirectStandardError 'tmp/pgcheck/pg.log' -PassThru
try {
 Start-Sleep -Seconds 3
 if ($pg.HasExited) { Get-Content tmp/pgcheck/pg.log; throw 'Postgres did not start' }
 node node_modules/prisma/build/index.js migrate deploy
 if ($LASTEXITCODE) { throw 'Migration failed' }
 node --import tsx scripts/check-postgres.mts
 if ($LASTEXITCODE) { throw 'Postgres check failed' }
} finally {
 if (!$pg.HasExited) { & "$bin\pg_ctl.exe" -D $cluster -m fast -w stop }
}

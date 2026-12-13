param([Parameter(Mandatory=$true)][string]$Directory)
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath $Directory).Path
if (!(Test-Path -LiteralPath "$folder\ClosingTheLoops.exe")) { throw 'Publish the Windows client first.' }
if (Test-Path -LiteralPath "$folder\.install-test") { throw 'Existing test directory.' }
$files = Get-ChildItem -File -Recurse -LiteralPath $folder | Where-Object { $_.Name -notin @('Manage-ClosingTheLoops.ps1','loops-manifest.json') } | ForEach-Object {
    [pscustomobject]@{ Path = $_.FullName.Substring($folder.Length + 1); Hash = (Get-FileHash -LiteralPath $_.FullName).Hash }
}
$files | ConvertTo-Json | Set-Content -LiteralPath "$folder\loops-manifest.json" -Encoding UTF8
Copy-Item -LiteralPath "$PSScriptRoot\Manage-ClosingTheLoops.ps1" -Destination $folder -Force
$manage = Join-Path $folder 'Manage-ClosingTheLoops.ps1'
$profile = Join-Path $folder '.install-test'
$client = Join-Path $profile 'ClosingTheLoops\ClosingTheLoops.exe'
$link = Join-Path $profile 'Closing the Loops.lnk'
& $manage Install -TestProfile
if (!(Test-Path -LiteralPath $client) -or !(Test-Path -LiteralPath $link)) { throw 'Install failed.' }
$fixture = Join-Path $profile 'ClosingTheLoops\keep-this-user-file.txt'
Set-Content -LiteralPath $fixture -Value 'keep'
& $manage Install -TestProfile
if ((Get-FileHash -LiteralPath $client).Hash -ne (Get-FileHash -LiteralPath "$folder\ClosingTheLoops.exe").Hash) { throw 'Upgrade failed.' }
& $manage Uninstall -TestProfile
if ((Test-Path -LiteralPath $client) -or (Test-Path -LiteralPath $link) -or (Get-Content -LiteralPath $fixture) -ne 'keep') { throw 'Uninstall failed.' }
Remove-Item -LiteralPath $fixture
[IO.Directory]::Delete((Join-Path $profile 'ClosingTheLoops'))
[IO.Directory]::Delete($profile)
Write-Output 'Windows install, in-place upgrade, Start menu link and safe uninstall passed.'

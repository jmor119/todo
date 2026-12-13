# Run from the extracted Windows package. No administrator access is required.
[CmdletBinding()]
param(
    [ValidateSet('Install','Uninstall')][string]$Action = 'Install',
    [switch]$TestProfile
)
$ErrorActionPreference = 'Stop'
$package = $PSScriptRoot
$homeDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\FierceSpeed'
$programs = [Environment]::GetFolderPath('Programs')
if ($TestProfile) {
    $homeDir = Join-Path $package '.install-test'
    $programs = $homeDir
}
$root = Join-Path $homeDir 'ClosingTheLoops'
$link = Join-Path $programs 'Takkie.lnk'
$marker = 'loops-manifest.json'
$launcher = 'Takkie.exe'
# Upgrade the previous installation in place. Never remove a shortcut pointing elsewhere.
$priorLauncher = 'ClosingTheLoops.exe'
$priorLink = Join-Path $programs 'Closing the Loops.lnk'
function Assert-LoopPath([string]$FilePath) {
    $parent = [IO.Path]::GetFullPath($FilePath)
    while ($parent) {
        if ((Test-Path -LiteralPath $parent) -and ((Get-Item -Force -LiteralPath $parent).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw 'Install location contains a link. Use a local folder.'
        }
        $parent = [IO.Path]::GetDirectoryName($parent)
    }
}
function Read-LoopFiles([string]$Folder) {
    $index = Join-Path $Folder $marker
    Assert-LoopPath $index
    $rows = Get-Content -LiteralPath $index -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($rows.Path -notcontains $launcher -and ($Folder -ne $root -or $rows.Path -notcontains $priorLauncher)) { throw 'Unrecognised Windows package.' }
    foreach ($row in $rows) {
        if ($row.Path -notmatch '^[a-zA-Z0-9_+.-]+(\\[a-zA-Z0-9_+.-]+)*$' -or $row.Path -match '(^|\\)[.]' -or $row.Path -match '[.](\\|$)') { throw 'Invalid package path.' }
        $item = Join-Path $Folder $row.Path
        Assert-LoopPath $item
        if ((Get-FileHash -Algorithm SHA256 -LiteralPath $item).Hash -ne $row.Hash) { throw "Changed file $($row.Path). No changes made." }
    }
    return $rows
}
Assert-LoopPath $root
Assert-LoopPath $link
$ws = New-Object -ComObject WScript.Shell
if (Test-Path -LiteralPath $link) {
    if ($ws.CreateShortcut($link).TargetPath -ne (Join-Path $root $launcher)) { throw 'A different shortcut already exists.' }
}
$old = @()
if (Test-Path -LiteralPath $root) {
    $old = @(Read-LoopFiles $root)
    $executables = @((Join-Path $root $launcher), (Join-Path $root $priorLauncher))
    if (Get-Process -Name Takkie,ClosingTheLoops -ErrorAction SilentlyContinue | Where-Object { $_.Path -in $executables }) {
        throw 'Close Takkie first.'
    }
} elseif ($Action -eq 'Uninstall') { return }
if ($Action -eq 'Install') {
    $new = @(Read-LoopFiles $package)
    foreach ($row in $new) {
        $dest = Join-Path $root $row.Path
        Assert-LoopPath $dest
        if ((Test-Path -LiteralPath $dest) -and ($old.Path -notcontains $row.Path)) { throw 'Destination contains an unrelated file.' }
    }
    foreach ($row in $new) {
        $dest = Join-Path $root $row.Path
        [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))
        Copy-Item -LiteralPath (Join-Path $package $row.Path) -Destination $dest -Force
    }
    Copy-Item -LiteralPath (Join-Path $package $marker) -Destination $root -Force
    [void](Read-LoopFiles $root)
    $shortcut = $ws.CreateShortcut($link)
    $shortcut.TargetPath = Join-Path $root $launcher
    $shortcut.WorkingDirectory = $root
    $shortcut.Save()
} else {
    if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link }
    Remove-Item -LiteralPath (Join-Path $root $marker)
}
if ($old.Path -contains $priorLauncher -and (Test-Path -LiteralPath $priorLink -PathType Leaf)) {
    Assert-LoopPath $priorLink
    if ($ws.CreateShortcut($priorLink).TargetPath -eq (Join-Path $root $priorLauncher)) {
        Remove-Item -LiteralPath $priorLink
    }
}
$dirs = @($root)
foreach ($row in $old) {
    if ($Action -eq 'Install' -and ($new.Path -contains $row.Path)) { continue }
    $dest = Join-Path $root $row.Path
    Remove-Item -LiteralPath $dest
    $dir = [IO.Path]::GetDirectoryName($dest)
    while ($dir -and $dir.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase)) {
        $dirs += $dir
        $dir = [IO.Path]::GetDirectoryName($dir)
    }
}
foreach ($dir in ($dirs | Sort-Object -Unique -Descending)) {
    if ((Test-Path -LiteralPath $dir) -and !(Get-ChildItem -LiteralPath $dir -Force)) { [IO.Directory]::Delete($dir) }
}
Write-Output "$Action completed for the current user."

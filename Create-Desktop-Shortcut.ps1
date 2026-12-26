$ErrorActionPreference = 'Stop'
$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$batPath = Join-Path $baseDir 'Start-Launcher.bat'
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Creator Launcher.lnk'

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $batPath
$shortcut.WorkingDirectory = $baseDir
$shortcut.Description = 'Antigravity Creator Launcher & Exam Reels Studio'
$shortcut.IconLocation = 'shell32.dll,167'
$shortcut.Save()

Write-Output "Created Desktop shortcut: $shortcutPath"

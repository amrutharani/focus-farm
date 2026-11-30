$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$destination = Join-Path $PSScriptRoot '.gradle-bootstrap'
New-Item -ItemType Directory -Force $destination | Out-Null
$archive = Join-Path $destination 'gradle.zip'
Invoke-WebRequest 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip' -OutFile $archive
$expected = (Invoke-WebRequest 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip.sha256' -UseBasicParsing).Content.Trim()
if ((Get-FileHash $archive -Algorithm SHA256).Hash.ToLower() -ne $expected.ToLower()) { throw 'Gradle checksum failed.' }
Expand-Archive $archive -DestinationPath $destination -Force
Remove-Item $archive

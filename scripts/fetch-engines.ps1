<#
.SYNOPSIS
    Descarga y verifica los motores multimedia externos (yt-dlp, ffmpeg, ffprobe)
    desde sus releases oficiales hacia la carpeta engines/ de VozzBook Studio.

.PARAMETER TargetDir
    Carpeta destino donde se instalaran los ejecutables. Por defecto usa <repo>\engines.

.PARAMETER UseAppData
    Instala en %LOCALAPPDATA%\VozzBookStudio\engines en lugar de la carpeta del repo.

.PARAMETER Force
    Fuerza la descarga aunque los binarios ya existan en TargetDir.
#>
[CmdletBinding()]
param(
    [string]$TargetDir = "",
    [switch]$UseAppData,
    [switch]$Force
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ProgressPreference = "SilentlyContinue"

$RepoRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($TargetDir)) {
    if ($UseAppData) {
        if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
            throw "La variable de entorno LOCALAPPDATA no esta definida."
        }
        $TargetDir = Join-Path (Join-Path $env:LOCALAPPDATA "VozzBookStudio") "engines"
    } else {
        $TargetDir = Join-Path $RepoRoot "engines"
    }
}

New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
$TargetDir = (Resolve-Path -LiteralPath $TargetDir).Path

function Assert-Sha256FromSumFile {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string]$SumFilePath,
        [Parameter(Mandatory = $true)][string]$AssetName
    )

    $escapedName = [regex]::Escape($AssetName)
    $matchLine = Get-Content -LiteralPath $SumFilePath | Where-Object {
        $_ -match ("^\s*([0-9a-fA-F]{64})\s+\*?.*" + $escapedName + "\s*$")
    } | Select-Object -First 1

    if (-not $matchLine) {
        throw "No se encontro el checksum SHA-256 oficial para '$AssetName' en '$SumFilePath'."
    }

    $expectedHash = ($matchLine -replace "^\s*([0-9a-fA-F]{64}).*$", '$1').ToUpperInvariant()
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try {
        $stream = [System.IO.File]::OpenRead($FilePath)
        try {
            $hashBytes = $sha256.ComputeHash($stream)
        } finally {
            $stream.Dispose()
        }
    } finally {
        $sha256.Dispose()
    }
    $actualHash = ([System.BitConverter]::ToString($hashBytes) -replace '-', '').ToUpperInvariant()

    if ($actualHash -ne $expectedHash) {
        throw "Checksum SHA-256 invalido para '$AssetName'. Esperado: $expectedHash | Obtenido: $actualHash"
    }
}

$YtDlpTarget = Join-Path $TargetDir "yt-dlp.exe"
$FfmpegTarget = Join-Path $TargetDir "ffmpeg.exe"
$FfprobeTarget = Join-Path $TargetDir "ffprobe.exe"

$NeedYtDlp = $Force -or -not (Test-Path -LiteralPath $YtDlpTarget)
$NeedFfmpeg = $Force -or -not ((Test-Path -LiteralPath $FfmpegTarget) -and (Test-Path -LiteralPath $FfprobeTarget))

$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("vozzbook_engines_" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $TempDir | Out-Null

try {
    if ($NeedYtDlp) {
        Write-Host "Descargando yt-dlp.exe desde yt-dlp/yt-dlp (latest)..."
        $ytExeTmp = Join-Path $TempDir "yt-dlp.exe"
        $ytSumTmp = Join-Path $TempDir "yt-dlp-SHA2-256SUMS"

        Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -OutFile $ytExeTmp
        Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS" -OutFile $ytSumTmp

        Assert-Sha256FromSumFile -FilePath $ytExeTmp -SumFilePath $ytSumTmp -AssetName "yt-dlp.exe"
        Move-Item -LiteralPath $ytExeTmp -Destination $YtDlpTarget -Force
        Write-Host "  yt-dlp.exe verificado e instalado."
    } else {
        Write-Host "yt-dlp.exe ya existe en '$TargetDir' (usa -Force para actualizar)."
    }

    if ($NeedFfmpeg) {
        $ffArchive = "ffmpeg-master-latest-win64-lgpl.zip"
        Write-Host "Descargando $ffArchive desde BtbN/FFmpeg-Builds (latest)..."
        $ffZipTmp = Join-Path $TempDir $ffArchive
        $ffSumTmp = Join-Path $TempDir "ffmpeg-checksums.sha256"
        $ffExtractDir = Join-Path $TempDir "ffmpeg_extract"

        Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/$ffArchive" -OutFile $ffZipTmp
        Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/checksums.sha256" -OutFile $ffSumTmp

        Assert-Sha256FromSumFile -FilePath $ffZipTmp -SumFilePath $ffSumTmp -AssetName $ffArchive
        Expand-Archive -LiteralPath $ffZipTmp -DestinationPath $ffExtractDir -Force

        $foundFfmpeg = Get-ChildItem -Path $ffExtractDir -Filter "ffmpeg.exe" -Recurse | Select-Object -First 1
        $foundFfprobe = Get-ChildItem -Path $ffExtractDir -Filter "ffprobe.exe" -Recurse | Select-Object -First 1

        if (-not $foundFfmpeg -or -not $foundFfprobe) {
            throw "El archivo $ffArchive no contiene ffmpeg.exe y ffprobe.exe."
        }

        Copy-Item -LiteralPath $foundFfmpeg.FullName -Destination $FfmpegTarget -Force
        Copy-Item -LiteralPath $foundFfprobe.FullName -Destination $FfprobeTarget -Force
        Write-Host "  ffmpeg.exe y ffprobe.exe verificados e instalados."
    } else {
        Write-Host "ffmpeg.exe y ffprobe.exe ya existen en '$TargetDir' (usa -Force para actualizar)."
    }
}
finally {
    if (Test-Path -LiteralPath $TempDir) {
        Remove-Item -LiteralPath $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

Write-Host ""
Write-Host "Verificando ejecucion en '$TargetDir':"

$ytVer = & $YtDlpTarget --version
if ($LASTEXITCODE -ne 0) { throw "yt-dlp.exe fallo al verificar version." }
Write-Host ("  yt-dlp  : " + ($ytVer | Select-Object -First 1))

$ffVer = & $FfmpegTarget -version
if ($LASTEXITCODE -ne 0) { throw "ffmpeg.exe fallo al verificar version." }
Write-Host ("  ffmpeg  : " + ($ffVer | Select-Object -First 1))

$fpVer = & $FfprobeTarget -version
if ($LASTEXITCODE -ne 0) { throw "ffprobe.exe fallo al verificar version." }
Write-Host ("  ffprobe : " + ($fpVer | Select-Object -First 1))

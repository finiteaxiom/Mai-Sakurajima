param([string]$RuntimeArchive, [switch]$Build)
$ErrorActionPreference = 'Stop'
$env:PSModulePath = (Join-Path $PSHOME "Modules") + ";" + $env:PSModulePath
Set-Location (Split-Path $PSScriptRoot)
$runtimeHash = '57f0d96e28222142112cd47e49b6c3519b0df692caa837e2f7239456f1781110'
$modelHash = 'a9d0a3e1d8c91732a3812becd31f8d4a8ff57414903f226306069f0437e2ac50'
$licenseHash = '50cbab8a892c5f2993b8c7351a99182507472def3b1374558308605d99b86b32'
$tag = 'b12823'
$payload = (New-Item -Force -ItemType Directory '.mai-embedded').FullName
$cache = (New-Item -Force -ItemType Directory '.mai-build-cache').FullName

function Download([string]$Url, [string]$Target) {
    & curl.exe --fail --location --silent --show-error --retry 2 -o "$Target.part" $Url
    if ($LASTEXITCODE) { throw "Download failed: $Url" }
    Move-Item -LiteralPath "$Target.part" -Destination $Target -Force
}
function Verify([string]$File, [string]$Hash) {
    if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -ne $Hash) { throw "SHA256 mismatch: $File" }
}
function Prepare-Blob([string]$Name, [string]$Hash) {
    $target = Join-Path $payload $Name
    if (!(Test-Path -LiteralPath $target)) {
        $local = Join-Path $env:USERPROFILE ".ollama/models/blobs/sha256-$Hash"
        if (Test-Path -LiteralPath $local) { Copy-Item -LiteralPath $local -Destination "$target.part" }
        else { Download "https://registry.ollama.ai/v2/library/qwen3.5/blobs/sha256:$Hash" "$target.part" }
        Verify "$target.part" $Hash
        Move-Item -LiteralPath "$target.part" -Destination $target -Force
    } else { Verify $target $Hash }
}
if (!$RuntimeArchive) {
    $RuntimeArchive = Join-Path $cache "llama-$tag.zip"
    if (!(Test-Path -LiteralPath $RuntimeArchive)) {
        Download "https://github.com/ggml-org/llama.cpp/releases/download/$tag/llama-$tag-bin-win-vulkan-x64.zip" $RuntimeArchive
    }
}
Verify $RuntimeArchive $runtimeHash
$unpacked = Join-Path $cache $tag
Expand-Archive -LiteralPath $RuntimeArchive -DestinationPath $unpacked -Force
& (Join-Path $PSScriptRoot 'inference/build.ps1')
$files = 'llama-completion.exe','llama-completion-impl.dll','llama-mtmd-cli.exe','llama-common.dll','llama.dll','mtmd.dll','ggml.dll','ggml-base.dll','ggml-vulkan.dll','ggml-cpu-*.dll','libomp.dll','LICENSE-LLVM-OpenMP'
foreach ($file in $files) { Copy-Item (Join-Path $unpacked $file) $payload -Force }
Copy-Item (Join-Path $PSScriptRoot 'llama-LICENSE.txt') (Join-Path $payload 'LICENSE-llama.cpp.txt') -Force
Prepare-Blob 'mmproj.gguf' 'e56a899b1540860385465756dd308c84417410b94dbc1c380adffd20a921ca60'
Prepare-Blob 'model.gguf' $modelHash
Prepare-Blob 'LICENSE-Qwen.txt' $licenseHash
if ($Build) {
    & (Join-Path (Get-Location) 'node_modules/.bin/electron-builder.cmd') --win nsis --x64
    if ($LASTEXITCODE) { throw 'NSIS build failed' }
    $version = (Get-Content -Raw package.json | ConvertFrom-Json).version
    $installer = Get-Item -LiteralPath "dist/Mai-Sakurajima-Setup-$version-x64.exe"
    # The GGUF is stored uncompressed. Reject a split or incomplete build.
    $weightsBytes = (Get-Item (Join-Path $payload 'model.gguf')).Length + (Get-Item (Join-Path $payload 'mmproj.gguf')).Length
    if ($installer.Length -le $weightsBytes -or $installer.Length -ge 4GB) {
        throw 'The build did not produce a self-contained installer.'
    }
    $kit = (New-Item -Force -ItemType Directory "dist/Mai-$version-single-exe-x64").FullName
    Move-Item -LiteralPath $installer.FullName -Destination (Join-Path $kit $installer.Name) -Force
    Write-Output "Offline installer: $(Join-Path $kit $installer.Name)"
}

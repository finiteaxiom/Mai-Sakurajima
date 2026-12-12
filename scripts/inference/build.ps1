# 从 prepare-embedded.ps1 继承固定版本、下载器和校验函数。
$headers = (New-Item -Force -ItemType Directory "$cache/headers").FullName
$checks = @{
    'ggml-alloc.h' = 'D114067F9099C4A0E2BBC0625C676D4894D9CF0EA27168EE072C7DE0E71BB51D'
    'ggml-backend.h' = 'CD9621C1CE824B5C4B61D04D3A9E1D645C13498F44DDCC1699A8FE2D87F25D79'
    'ggml-cpu.h' = '316279E004CDEB8E6EF78599ACB602BF79A8ABDF897FED9FD1914808C1518C6E'
    'ggml-opt.h' = '3586DE1BC8A934B5C72339E2B6937B0641E8F149B512231E666F67DE0736EEA2'
    'ggml.h' = 'BFD8BC2C6E41A5F8AFFE50A2CB920C326FC54B5E2BE9109975DE2F1CF5FBE099'
    'gguf.h' = 'E56714AAB702E5CE62EE587A409643C08F7E93E8FBB77F48EF7CC85075F96FA4'
    'llama.h' = 'C959C06FFE64453F92101420BCD152DAE5874A7751232B84679BB637322580A0'
}
foreach ($name in $checks.Keys) {
    $folder = if ($name -eq 'llama.h') { 'include' } else { 'ggml/include' }
    $target = Join-Path $headers $name
    if (!(Test-Path -LiteralPath $target)) { Download "https://raw.githubusercontent.com/ggml-org/llama.cpp/$tag/$folder/$name" $target }
    Verify $target $checks[$name]
}
$zig = Join-Path $cache 'compiler/ziglang/zig.exe'
if (!(Test-Path -LiteralPath $zig)) {
    & python -m pip install --only-binary=:all: --target "$cache/compiler" ziglang==0.14.1
    if ($LASTEXITCODE) { throw 'Python 3 and pip are required to prepare the text worker.' }
}
foreach ($lib in 'ggml','llama') {
    & $zig dlltool -m i386:x86-64 -d "$PSScriptRoot/$lib.def" -l "$cache/$lib.lib"
    if ($LASTEXITCODE) { throw "Could not create $lib import library" }
}
& $zig cc -O2 -s "-I$headers" "$PSScriptRoot/worker.c" "$cache/llama.lib" "$cache/ggml.lib" -o "$payload/mai-worker.exe"
if ($LASTEXITCODE) { throw 'Could not build the local inference worker' }
& $zig cc -O2 -s "$PSScriptRoot/power.c" -lshell32 -o "$payload/mai-power.exe"
if ($LASTEXITCODE) { throw 'Could not build the power watcher' }

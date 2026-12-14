param(
  [string]$Blender="D:/Blender Foundation/Blender 5.3/blender.exe",
  [string]$Studio="D:/Projects/my-video",
  [string]$Output="D:/Projects/Mai-Seaside/build",
  [switch]$Render
)
$ErrorActionPreference="Stop"
$Output=[IO.Path]::GetFullPath($Output)
if(-not $Output.StartsWith('D:\',[StringComparison]::OrdinalIgnoreCase)){throw 'Use a build folder on D:'}
$job=Join-Path $Output ([guid]::NewGuid().ToString('N'))
$public=Join-Path $job 'public/mai-living'
$tools=Join-Path $Studio 'node_modules/@remotion/compositor-win32-x64-msvc'
$remotion=Join-Path $Studio 'node_modules/.bin/remotion.cmd'
$env:MAI_ART_OUT=$job
$env:TEMP=$env:TMP=Join-Path $job 'temp'
New-Item -ItemType Directory -Force $env:TEMP,"$public/house"|Out-Null
Copy-Item "$PSScriptRoot/public/mai-living/*.png" $public
$arguments=@('--background','--factory-startup','--python-exit-code','1','-P',"$PSScriptRoot/room.py")
if(!$Render){$arguments+=@('--','--pins-only')}
& $Blender @arguments
if($LASTEXITCODE){throw 'Blender failed'}
$cafeArgs=@('--background','--factory-startup','--python-exit-code','1','-P',"$PSScriptRoot/room.py",'--','--cafe')
if(!$Render){$cafeArgs+='--pins-only'}
& $Blender @cafeArgs
if($LASTEXITCODE){throw 'Cafe failed'}
node "$PSScriptRoot/rail.cjs"
if($LASTEXITCODE){throw 'Audio synthesis failed'}
& "$tools/ffmpeg.exe" -loglevel error -f s16le -ar 44100 -ac 2 -i "$job/train.raw" -c:a libopus -b:a 128k -f opus "$job/train.ogg"
if($LASTEXITCODE){throw 'Audio encoding failed'}
if($Render){
  foreach($plate in 'day','night','dusk','sleep','rain'){ Copy-Item "$job/$plate.png" "$public/house" }
}
else{ Copy-Item "$PSScriptRoot/../../src/renderer/media/living/house/*.png" "$public/house" }
Push-Location $Studio
try{
 $scenes=[ordered]@{train='journeys';aquarium='journeys';SeasideRoom='room-film';Seaside='coast';tea='hd';desk='hd';night='hd';rain='hd';festival='hd'}
 foreach($id in $scenes.Keys){
  $name=@{SeasideRoom='house-film';Seaside='coast'}[$id]
  if(!$name){$name=$id}
  $entry="$PSScriptRoot/$($scenes[$id]).tsx"
  $argsList=@("--public-dir=$job/public",'--log=error')
  if($Render){
   & $remotion render $entry $id "$job/$name.mp4" @argsList --concurrency=4 --crf=17 --jpeg-quality=96
   if($LASTEXITCODE){throw "Movie failed: $id"}
  }
  & $remotion still $entry $id "$job/$name.jpg" @argsList --frame=0 --jpeg-quality=96
  if($LASTEXITCODE){throw "Poster failed: $id"}
 }
}finally{Pop-Location}
Write-Output $job

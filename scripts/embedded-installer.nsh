!define MAI_MODEL_SHA "a9d0a3e1d8c91732a3812becd31f8d4a8ff57414903f226306069f0437e2ac50"
!define MAI_PROJECTOR_SHA "e56a899b1540860385465756dd308c84417410b94dbc1c380adffd20a921ca60"
!macro customInit
  InitPluginsDir
  ; Stage and authenticate the exact bytes before electron-builder removes an older install.
  ClearErrors
  SetCompress off
  File "/oname=$PLUGINSDIR\mai-model.gguf" "${PROJECT_DIR}\.mai-embedded\model.gguf"
  File "/oname=$PLUGINSDIR\mai-mmproj.gguf" "${PROJECT_DIR}\.mai-embedded\mmproj.gguf"
  !ifdef COMPRESS
    SetCompress ${COMPRESS}
  !endif
  IfErrors invalidModel
  ${StdUtils.HashFile} $0 "SHA2-256" "$PLUGINSDIR\mai-model.gguf"
  StrCmp $0 "${MAI_MODEL_SHA}" 0 invalidModel
  ${StdUtils.HashFile} $0 "SHA2-256" "$PLUGINSDIR\mai-mmproj.gguf"
  StrCmp $0 "${MAI_PROJECTOR_SHA}" modelReady
  invalidModel:
    MessageBox MB_ICONSTOP "Cannot extract or verify the built-in model. Check temporary disk space and the installer, then retry." /SD IDOK
    SetErrorLevel 2
    Abort
  modelReady:
    SectionGetSize 0 $0
    IntOp $0 $0 + 3246261
    SectionSetSize 0 $0
!macroend

!macro installWeight name
  ClearErrors
  Rename "$PLUGINSDIR\mai-${name}.gguf" "$INSTDIR\resources\mai-embedded\${name}.gguf"
  IfErrors 0 ${name}Installed
  ; The selected install directory may be on a different volume.
  System::Call 'kernel32::CopyFileW(w "$PLUGINSDIR\mai-${name}.gguf", w "$INSTDIR\resources\mai-embedded\${name}.gguf", i 0)i.r0'
  StrCmp $0 0 0 ${name}Installed
  MessageBox MB_ICONSTOP "Cannot install the model. Check disk space and reinstall." /SD IDOK
  SetErrorLevel 3
  Abort
  ${name}Installed:
!macroend

!macro customInstall
  !insertmacro installWeight model
  !insertmacro installWeight mmproj
!macroend

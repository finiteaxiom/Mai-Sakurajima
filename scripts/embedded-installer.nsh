!define MAI_MODEL_SHA "a9d0a3e1d8c91732a3812becd31f8d4a8ff57414903f226306069f0437e2ac50"
!macro customInit
  InitPluginsDir
  ; Stage and authenticate the exact bytes before electron-builder removes an older install.
  ClearErrors
  SetCompress off
  File "/oname=$PLUGINSDIR\mai-model.gguf" "${PROJECT_DIR}\.mai-embedded\model.gguf"
  !ifdef COMPRESS
    SetCompress ${COMPRESS}
  !endif
  IfErrors invalidModel
  ${StdUtils.HashFile} $0 "SHA2-256" "$PLUGINSDIR\mai-model.gguf"
  StrCmp $0 "${MAI_MODEL_SHA}" modelReady
  invalidModel:
    MessageBox MB_ICONSTOP "Cannot extract or verify the built-in model. Check temporary disk space and the installer, then retry." /SD IDOK
    SetErrorLevel 2
    Abort
  modelReady:
    SectionGetSize 0 $0
    IntOp $0 $0 + 2586517
    SectionSetSize 0 $0
!macroend

!macro customInstall
  ClearErrors
  Rename "$PLUGINSDIR\mai-model.gguf" "$INSTDIR\resources\mai-embedded\model.gguf"
  IfErrors 0 modelInstalled
  ; The selected install directory may be on a different volume.
  System::Call 'kernel32::CopyFileW(w "$PLUGINSDIR\mai-model.gguf", w "$INSTDIR\resources\mai-embedded\model.gguf", i 0)i.r0'
  StrCmp $0 0 0 modelInstalled
  MessageBox MB_ICONSTOP "Cannot install the model. Check disk space and reinstall." /SD IDOK
  SetErrorLevel 3
  Abort
  modelInstalled:
!macroend

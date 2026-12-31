; Máy đã cài bản CapCap cũ ở thư mục mặc định: chuyển sang thư mục FrameLab, bản cũ và lối tắt cũ vẫn được bộ cài gỡ như thường
!macro customInit
  ReadRegStr $R1 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${if} $installMode == "CurrentUser"
  ${andIf} $R1 == "$LOCALAPPDATA\Programs\CapCap"
    DeleteRegValue HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    StrCpy $hasPerUserInstallation "0"
    !insertmacro setInstallModePerUser
  ${endif}
!macroend

; Máy đã cài bản cũ ở thư mục CapCap hoặc FrameLab mặc định: bản mới nằm ở thư mục FrameLab Studio. Bộ cài vẫn tự gỡ bản cũ và lối tắt cũ
!macro framelabDir
  ${if} $installMode == "CurrentUser"
    ${if} $INSTDIR == "$LOCALAPPDATA\Programs\CapCap"
    ${orIf} $INSTDIR == "$LOCALAPPDATA\Programs\FrameLab"
      StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP_FILENAME}"
      StrCpy $hasPerUserInstallation "0"
    ${endif}
  ${endif}
!macroend

; electron-builder hỏi Windows thư mục mặc định bằng lệnh đọc quá vùng nhớ, thỉnh thoảng làm bộ cài tự tắt trên máy chưa có app.
; Ghi sẵn thư mục vào registry thì nó không cần hỏi nữa
!macro preInit
  !ifndef BUILD_UNINSTALLER
    SetRegView 64
    ReadRegStr $R0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ReadRegStr $R1 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R0 == ""
    ${andIf} $R1 == ""
      SetShellVarContext current
      WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$LOCALAPPDATA\Programs\${APP_FILENAME}"
    ${endif}
  !endif
!macroend

!macro customInit
  !insertmacro framelabDir
  ReadRegStr $R1 HKCU "${UNINSTALL_REGISTRY_KEY}" UninstallString
  ${if} $R1 == ""
    StrCpy $hasPerUserInstallation "0"
  ${endif}
!macroend

; Trang chọn người dùng đặt lại thư mục theo bản cũ, nên đổi lần nữa khi rời trang đó
!macro customWelcomePage
  Function framelabDirLeave
    !insertmacro framelabDir
  FunctionEnd
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE framelabDirLeave
!macroend

; Bản cũ gỡ xong còn để lại thư mục rỗng; lệnh này chỉ xóa được khi thư mục rỗng
!macro customInstall
  ${if} $installMode == "CurrentUser"
    RMDir "$LOCALAPPDATA\Programs\CapCap"
    RMDir "$LOCALAPPDATA\Programs\FrameLab"
  ${endif}
!macroend

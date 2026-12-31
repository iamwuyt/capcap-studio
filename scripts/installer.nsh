; Máy đã cài bản CapCap cũ ở thư mục mặc định: bản mới nằm ở thư mục FrameLab. Bộ cài vẫn tự gỡ bản cũ và lối tắt cũ
!macro framelabDir
  ${if} $installMode == "CurrentUser"
  ${andIf} $INSTDIR == "$LOCALAPPDATA\Programs\CapCap"
    StrCpy $INSTDIR "$LOCALAPPDATA\Programs\FrameLab"
    StrCpy $hasPerUserInstallation "0"
  ${endif}
!macroend

!macro customInit
  !insertmacro framelabDir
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
  ${endif}
!macroend

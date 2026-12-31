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

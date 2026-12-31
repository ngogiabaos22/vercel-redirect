; Closing the app also closes its database and servers, which hold files in the
; program folder: give them time before those are replaced or removed
!macro stopPostiz
  nsExec::Exec 'taskkill /F /IM "Postiz Desktop.exe"'
  Pop $0
  ${If} $0 == 0
    Sleep 10000
  ${EndIf}
!macroend

!macro customInit
  !insertmacro stopPostiz
!macroend

!macro customUnInit
  !insertmacro stopPostiz
!macroend

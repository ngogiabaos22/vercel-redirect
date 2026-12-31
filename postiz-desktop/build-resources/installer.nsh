; Used by the installer (also when it updates) and the uninstaller in place of
; electron-builder's own check. Ending the app makes its database and servers
; end too; they hold files in the program folder, so wait until those are free.
!macro waitForFile FILE
  ${If} ${FileExists} "${FILE}"
    ClearErrors
    FileOpen $R8 "${FILE}" a ; fails while the program runs, changes nothing
    ${If} ${Errors}
      StrCpy $R7 "busy"
    ${Else}
      FileClose $R8
    ${EndIf}
  ${EndIf}
!macroend

!macro customCheckAppRunning
  Push $R6
  Push $R7
  Push $R8
  nsExec::Exec 'taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"'
  Pop $R8
  ${For} $R6 1 60
    StrCpy $R7 "free"
    !insertmacro waitForFile "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    !insertmacro waitForFile "$INSTDIR\resources\bundle\node.exe"
    !insertmacro waitForFile "$INSTDIR\resources\bundle\temporal.exe"
    !insertmacro waitForFile "$INSTDIR\resources\bundle\kvserver.exe"
    !insertmacro waitForFile "$INSTDIR\resources\bundle\postgres\bin\postgres.exe"
    ${If} $R7 == "free"
      ${ExitFor}
    ${EndIf}
    Sleep 500
  ${Next}
  ClearErrors
  Pop $R8
  Pop $R7
  Pop $R6
!macroend

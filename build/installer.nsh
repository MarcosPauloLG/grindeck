; O MultiIdle vai para a bandeja quando pedem para fechar, então a checagem
; padrão do instalador ("feche o app") ficava esperando para sempre.
; Aqui o instalador e o desinstalador fecham o app (e todas as lives) à força.
!macro customCheckAppRunning
  nsExec::Exec '"$SYSDIR\taskkill.exe" /f /t /im "${APP_EXECUTABLE_FILENAME}"'
  Pop $0
  Sleep 2000
!macroend

; Instalador do Grindeck (até a 0.6.4 se chamava MultiIdle)

; Fecha o Grindeck (e o MultiIdle antigo) antes de instalar (ele fica escondido na bandeja).
; Sem /t: na atualização pelo app, este instalador foi aberto pelo próprio
; app, e /t (fechar "a árvore") fechava o instalador junto.
!macro customCheckAppRunning
  ${if} ${isUpdated}
    ; Atualização pelo botão: o app já está fechando sozinho (salva config e logins).
    Sleep 5000
  ${endIf}
  nsExec::Exec '"$SYSDIR\taskkill.exe" /f /im "${APP_EXECUTABLE_FILENAME}"'
  Pop $0
  nsExec::Exec '"$SYSDIR\taskkill.exe" /f /im "MultiIdle.exe"'
  Pop $0
  Sleep 2000
!macroend

; Pasta "dados" ao lado do app: é onde ficam contas, configuração e logins.
; Para levar a outro PC, basta copiar essa pasta.
!macro customInstall
  CreateDirectory "$INSTDIR\dados"
  ; Restos do nome antigo: o MultiIdle.exe e os atalhos que apontavam para ele.
  Delete "$INSTDIR\MultiIdle.exe"
  Delete "$DESKTOP\MultiIdle.lnk"
  Delete "$SMPROGRAMS\MultiIdle.lnk"
!macroend

; Ao atualizar ou desinstalar, apaga os arquivos do app mas nunca a pasta "dados".
; Só na desinstalação pergunta se quer apagar também os dados (padrão: não).
!macro customRemoveFiles
  SetOutPath $TEMP
  FindFirst $0 $1 "$INSTDIR\*.*"
  mi_loop:
    StrCmp $1 "" mi_done
    StrCmp $1 "." mi_next
    StrCmp $1 ".." mi_next
    StrCmp $1 "dados" mi_next
    IfFileExists "$INSTDIR\$1\*.*" 0 mi_file
      RMDir /r "$INSTDIR\$1"
      Goto mi_next
    mi_file:
      Delete "$INSTDIR\$1"
  mi_next:
    FindNext $0 $1
    Goto mi_loop
  mi_done:
  FindClose $0
  ${ifNot} ${isUpdated}
    IfFileExists "$INSTDIR\dados\*.*" 0 mi_end
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Apagar também suas contas e logins (pasta dados)?$\r$\n$\r$\nEscolha Não se quiser instalar de novo depois e continuar com tudo configurado." /SD IDNO IDNO mi_end
    RMDir /r "$INSTDIR\dados"
    mi_end:
    RMDir "$INSTDIR"
  ${endIf}
!macroend

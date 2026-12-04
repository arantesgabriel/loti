Option Explicit

' GUI host: start the worker without creating a terminal, and preserve its exit code.
If WScript.Arguments.Count < 1 Then WScript.Quit 87
Dim command, argument, index, trailing
command = ""
For index = 0 To WScript.Arguments.Count - 1
  argument = WScript.Arguments(index)
  If InStr(argument, Chr(34)) > 0 Or InStr(argument, vbCr) > 0 Or InStr(argument, vbLf) > 0 Then WScript.Quit 87
  trailing = 0
  Do While Len(argument) > trailing
    If Mid(argument, Len(argument) - trailing, 1) <> "\" Then Exit Do
    trailing = trailing + 1
  Loop
  If index > 0 Then command = command & " "
  command = command & Chr(34) & argument & String(trailing, "\") & Chr(34)
Next
Dim shell, result
Set shell = CreateObject("WScript.Shell")
result = shell.Run(command, 0, True)
WScript.Quit result

@echo off
rem index.html 더블클릭이 기본. 안 열리면 이 파일을 실행 (Python 필요)
start "" http://localhost:8000
python -m http.server 8000

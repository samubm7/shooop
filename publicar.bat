@echo off
chcp 65001 >nul
title SpiderShop - Publicar no GitHub

echo ============================================
echo   SpiderShop - Enviar para o GitHub
echo ============================================
echo.

REM Verifica se o Git esta instalado
where git >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Git nao esta instalado.
  echo Baixe e instale em: https://git-scm.com/download/win
  echo Depois execute este arquivo novamente.
  pause
  exit /b 1
)

REM Pede o usuario e o nome do repositorio
set /p USUARIO=Seu usuario do GitHub: 
set /p REPO=Nome do repositorio (ex: spidershop): 

echo.
echo Inicializando repositorio...
git init

echo Adicionando arquivos...
git add .

echo Criando commit...
git commit -m "SpiderShop - loja virtual com PIX seguro e suporte IA"

echo.
echo Conectando ao GitHub...
git remote remove origin 2>nul
git remote add origin https://github.com/%USUARIO%/%REPO%.git

echo Enviando...
git branch -M main
git push -u origin main

echo.
echo ============================================
echo   Concluido!
echo   https://github.com/%USUARIO%/%REPO%
echo ============================================
pause

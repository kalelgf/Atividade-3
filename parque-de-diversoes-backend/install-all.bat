@echo off
echo ========================================
echo  Instalando dependencias de todos os servicos
echo ========================================
echo.

echo [1/6] Instalando dependencias do API Gateway...
cd api-gateway
call npm install
cd ..
echo.

echo [2/6] Instalando dependencias do User Service...
cd user-service
call npm install
cd ..
echo.

echo [3/6] Instalando dependencias do Attraction Service...
cd attraction-service
call npm install
cd ..
echo.

echo [4/6] Instalando dependencias do Ticket Service...
cd ticket-service
call npm install
cd ..
echo.

echo [5/6] Instalando dependencias do Queue Service...
cd queue-service
call npm install
cd ..
echo.

echo [6/6] Instalando dependencias do Wait Time Estimator Service...
cd wait-time-estimator-service
call npm install
cd ..
echo.

echo ========================================
echo  Instalacao concluida com sucesso!
echo ========================================
echo.
echo Para iniciar os servicos, execute cada um em um terminal separado:
echo.
echo Terminal 1: cd user-service ^&^& npm start
echo Terminal 2: cd attraction-service ^&^& npm start
echo Terminal 3: cd ticket-service ^&^& npm start
echo Terminal 4: cd queue-service ^&^& npm start
echo Terminal 5: cd wait-time-estimator-service ^&^& npm start
echo Terminal 6: cd api-gateway ^&^& npm start
echo.
pause

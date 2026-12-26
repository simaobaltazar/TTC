#pragma once

// ---------- Pinos ----------
const int PIN_SDA = 8;        // LCD
const int PIN_SCL = 9;
const int HX_DT   = 4;        // balanca
const int HX_SCK  = 5;
const int RC_SS   = 10;       // NFC
const int RC_MOSI = 11;
const int RC_SCK  = 12;
const int RC_MISO = 13;
const int RC_RST  = 14;
const int PIN_SERVO = 21;

// ---------- Servo ----------
const int SINAL_ABRIR   = 1966;   
const int SINAL_TRANCAR = 410;    
const int TEMPO_ABRIR   = 300;    // ms a rodar
const int TEMPO_TRANCAR = 300;
const bool TEM_BATENTES = false;  

// ---------- Tempo(ms) ----------
const unsigned long TEMPO_ABERTA    = 10000;    
const unsigned long TEMPO_ESTADO    = 10000;    
const unsigned long TEMPO_BLOQUEIO[5] = {0, 30000, 60000, 300000, 900000};

// ---------- Balanca ----------
const float LIMIAR_ENCOMENDA = 50.0;   // gramas para considerar que ha encomenda

// ---------- Nome na rede e logins ----------
const char* NOME_CAIXA = "CaixaCorreio";
const char* AP_PASS    = "trocar-password";   // rede WiFi da caixa
const char* WEB_USER   = "admin";
const char* WEB_PASS   = "trocar-password";

// ---------- Mapa da EEPROM ----------
const int EE_WIFI_SSID   = 4;     // 32 letras
const int EE_WIFI_PASS   = 36;    // 32
const int EE_WIFI_ON     = 68;    // 1
const int EE_MQTT_ADDR   = 196;   // 32
const int EE_MQTT_PORT   = 228;   // 32
const int EE_MQTT_USER   = 260;   // 32
const int EE_MQTT_PASS   = 292;   // 32
const int EE_MQTT_TOPIC  = 324;   // 32
const int EE_MQTT_ON     = 356;   // 1
const int EE_COD_MESTRE  = 400;   // 8
const int EE_TAG_MANUT   = 408;   // 16
const int EE_RESERVA_ON  = 424;   // 1
const int EE_COD_RESERVA = 425;   // 8
const int EE_TAG_CLIENTE = 433;   // 16
const int EE_FATOR       = 450;   // float
const int EE_OFFSET      = 454;   // long
const int EE_BALANCA_OK  = 458;   // 1
const int EE_BLOQUEIO    = 459;   // 1

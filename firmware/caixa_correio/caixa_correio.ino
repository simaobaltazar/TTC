#include <elapsedMillis.h>
#include <Wire.h>
#include <SPI.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <HTTPUpdateServer.h>
#include <PubSubClient.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad.h>
#include <MFRC522.h>
#include <HX711.h>
#include <EEPROM.h>
#include "config.h"
#include "index.h"

// ---------- Teclado ----------
const byte LINHAS = 4, COLUNAS = 3;
char teclas[LINHAS][COLUNAS] = {
  {'1', '2', '3'},
  {'4', '5', '6'},
  {'7', '8', '9'},
  {'*', '0', '#'}
};
byte pinLinhas[LINHAS]   = {1, 2, 42, 41};
byte pinColunas[COLUNAS] = {40, 39, 38};

// ---------- Objetos ----------
Keypad teclado = Keypad(makeKeymap(teclas), pinLinhas, pinColunas, LINHAS, COLUNAS);
LiquidCrystal_I2C *lcd = nullptr; 
MFRC522 rfid(RC_SS, RC_RST);
HX711 balanca;
WebServer servidor(80);
HTTPUpdateServer atualizador;
WiFiClient clienteWiFi;
PubSubClient mqtt(clienteWiFi);

// ---------- Cronometros(ms) ----------
elapsedMillis tempoPorta, tempoPeso, tempoLCD, tempoEstado, tempoWiFi, tempoMQTT;

// ---------- Dados guardados na EEPROM ----------
char wifi_on[2], wifi_ssid[33], wifi_pass[33];
char mqtt_on[2], mqtt_addr[33], mqtt_port[33], mqtt_user[33], mqtt_pass[33], mqtt_topic[33];
char codigo_mestre[9], tag_manut[17];
char reserva_on[2], codigo_reserva[9], tag_cliente[17];
float fatorBalanca = 1.0;
long offsetBalanca = 0;
bool balancaCalibrada = false;
byte nivelBloqueio = 0;

// ---------- Estado atual ----------
bool okLCD = false, okRFID = false, okHX = false;
bool portaAberta = false;
bool haEncomenda = false;
float peso = 0;
String codigoDigitado = "";
String ultimaTag = "";
String mensagemLCD = "";
unsigned long mensagemAte = 0;
unsigned long bloqueadoAte = 0;
byte falhasSeguidas = 0;
int tentativasWiFi = 0;

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n=== Caixa Correio IoT ===");

  iniciarLCD();
  lerConfiguracao();
  iniciarServo();
  iniciarNFC();
  iniciarBalanca();
  Serial.printf("LCD %s | RC522 %s | HX711 %s\n",
                okLCD ? "OK" : "FALHOU", okRFID ? "OK" : "FALHOU", okHX ? "OK" : "FALHOU");

  iniciarWiFi();
  iniciarMQTT();
  iniciarWeb();
}

void loop() {
  verificarTeclado();
  verificarNFC();
  verificarBalanca();
  verificarPorta();
  atualizarLCD();

  verificarWiFi();
  verificarMQTT();
  servidor.handleClient();
  verificarSerial();
}

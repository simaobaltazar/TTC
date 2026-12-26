/************************* MEMORIA (EEPROM) *************************/
void guardarTexto(int posicao, int tamanho, const char* texto) {
  EEPROM.begin(512);
  bool fim = false;
  for (int i = 0; i < tamanho; i++) {
    char c = fim ? 0 : texto[i];
    if (c == 0) fim = true;          
    EEPROM.write(posicao + i, c);
  }
  EEPROM.commit();                   
  EEPROM.end();
}

void lerTexto(int posicao, int tamanho, char* destino) {
  EEPROM.begin(512);
  for (int i = 0; i < tamanho; i++) destino[i] = char(EEPROM.read(posicao + i));
  destino[tamanho] = 0;
  EEPROM.end();
  if ((byte)destino[0] == 0xFF) destino[0] = 0;   
}

void guardarBalanca() {
  EEPROM.begin(512);
  EEPROM.put(EE_FATOR, fatorBalanca);
  EEPROM.put(EE_OFFSET, offsetBalanca);
  EEPROM.write(EE_BALANCA_OK, '1');
  EEPROM.commit();
  EEPROM.end();
}

void guardarBloqueio() {
  EEPROM.begin(512);
  EEPROM.write(EE_BLOQUEIO, nivelBloqueio);
  EEPROM.commit();
  EEPROM.end();
}

void lerConfiguracao() {
  lerTexto(EE_WIFI_ON, 1, wifi_on);
  lerTexto(EE_WIFI_SSID, 32, wifi_ssid);
  lerTexto(EE_WIFI_PASS, 32, wifi_pass);
  lerTexto(EE_MQTT_ON, 1, mqtt_on);
  lerTexto(EE_MQTT_ADDR, 32, mqtt_addr);
  lerTexto(EE_MQTT_PORT, 32, mqtt_port);
  lerTexto(EE_MQTT_USER, 32, mqtt_user);
  lerTexto(EE_MQTT_PASS, 32, mqtt_pass);
  lerTexto(EE_MQTT_TOPIC, 32, mqtt_topic);
  lerTexto(EE_COD_MESTRE, 8, codigo_mestre);
  lerTexto(EE_TAG_MANUT, 16, tag_manut);
  lerTexto(EE_RESERVA_ON, 1, reserva_on);
  lerTexto(EE_COD_RESERVA, 8, codigo_reserva);
  lerTexto(EE_TAG_CLIENTE, 16, tag_cliente);

  EEPROM.begin(512);
  balancaCalibrada = EEPROM.read(EE_BALANCA_OK) == '1';
  if (balancaCalibrada) {
    EEPROM.get(EE_FATOR, fatorBalanca);
    EEPROM.get(EE_OFFSET, offsetBalanca);
  }
  nivelBloqueio = EEPROM.read(EE_BLOQUEIO);
  EEPROM.end();

  if (nivelBloqueio > 4) nivelBloqueio = 0;
  if (nivelBloqueio > 0) bloqueadoAte = millis() + TEMPO_BLOQUEIO[nivelBloqueio];

  if (strlen(mqtt_topic) == 0) strcpy(mqtt_topic, "caixacorreio/caixa1");
  if (strlen(mqtt_port) == 0) strcpy(mqtt_port, "1883");
  if (strlen(codigo_mestre) == 0) {
    strcpy(codigo_mestre, "123456");
    guardarTexto(EE_COD_MESTRE, 8, codigo_mestre);
  }
}

/************************* PORTA *************************/
void rodarServo(int sinal, int tempo) {
  ledcWrite(PIN_SERVO, sinal);   // comeca a rodar
  delay(tempo);
  ledcWrite(PIN_SERVO, 0);       // para
}

void iniciarServo() {
  ledcAttach(PIN_SERVO, 50, 14);   // 50 impulsos por segundo, escala de 0 a 16383
  if (TEM_BATENTES) rodarServo(SINAL_TRANCAR, TEMPO_TRANCAR);   
}

void abrirPorta(String origem) {
  if (!portaAberta) rodarServo(SINAL_ABRIR, TEMPO_ABRIR);   
  portaAberta = true;
  tempoPorta = 0;
  mostrarMensagem("Aberta (" + origem + ")");
  publicar("evento", "abertura:" + origem);
}

void trancarPorta() {
  rodarServo(SINAL_TRANCAR, TEMPO_TRANCAR);
  portaAberta = false;
  mostrarMensagem("Porta trancada");
  publicar("evento", "trancada");
}

void verificarPorta() {
  if (portaAberta && tempoPorta >= TEMPO_ABERTA) trancarPorta();
}

/************************* ACESSO *************************/
bool reservaAtiva() {
  return reserva_on[0] == '1';
}

void acessoCerto(String origem) {
  falhasSeguidas = 0;
  if (nivelBloqueio != 0) {
    nivelBloqueio = 0;
    guardarBloqueio();
  }
  abrirPorta(origem);
}

void codigoErrado() {
  falhasSeguidas++;
  mostrarMensagem("Codigo errado");
  publicar("alerta", "codigo_errado");

  if (falhasSeguidas >= 3) {
    falhasSeguidas = 0;
    if (nivelBloqueio < 4) nivelBloqueio++;   
    guardarBloqueio();
    bloqueadoAte = millis() + TEMPO_BLOQUEIO[nivelBloqueio];
    publicar("alerta", "bloqueio:" + String(TEMPO_BLOQUEIO[nivelBloqueio] / 1000));
  }
}

/************************* TECLADO *************************/
void verificarTeclado() {
  char t = teclado.getKey();
  if (!t) return;                        
  if (millis() < bloqueadoAte) return;   
  tempoLCD = 1000;                       

  if (t == '*') {
    codigoDigitado = "";
  } else if (t != '#') {
    if (codigoDigitado.length() < 8) codigoDigitado += t;
  } else if (codigoDigitado.length() > 0) {
    if (codigoDigitado == codigo_mestre) {
      acessoCerto("codigo_manutencao");
    } else if (reservaAtiva() && codigoDigitado == codigo_reserva) {
      acessoCerto("codigo");
    } else {
      codigoErrado();
    }
    codigoDigitado = "";
  }
}

/************************* NFC *************************/
void iniciarNFC() {
  SPI.begin(RC_SCK, RC_MISO, RC_MOSI, RC_SS);
  rfid.PCD_Init();
  delay(50);
  rfid.PCD_SetAntennaGain(MFRC522::RxGain_max); 
  byte v = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  okRFID = (v != 0x00 && v != 0xFF);
  Serial.printf("RC522 versao: 0x%02X\n", v);
}

void verificarNFC() {
  if (!okRFID) return;
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  ultimaTag = uid;
  publicar("evento", "nfc_lido:" + uid); 

  if (uid == tag_manut) {
    acessoCerto("nfc_manutencao");
  } else if (reservaAtiva() && uid == tag_cliente) {
    acessoCerto("nfc");
  } else {
    mostrarMensagem("Tag " + uid);
    publicar("alerta", "tag_desconhecida:" + uid);
  }
}

/************************* BALANCA *************************/
void iniciarBalanca() {
  balanca.begin(HX_DT, HX_SCK);
  okHX = balanca.wait_ready_timeout(1000);
  if (!okHX) return;

  if (balancaCalibrada) {
    balanca.set_scale(fatorBalanca);
    balanca.set_offset(offsetBalanca);
  } else {
    balanca.set_scale(1.0);
    fazerTara();                
  }
}

void fazerTara() {
  if (!okHX) return;
  balanca.tare(15);
  offsetBalanca = balanca.get_offset();
  guardarBalanca();
  peso = 0;
  mostrarMensagem("Tara feita");
}

void calibrarBalanca(float gramas) {
  if (!okHX || gramas <= 0) return;
  balanca.set_scale(1.0);
  double bruto = balanca.get_value(15);
  if (fabs(bruto) < 100) {      
    balanca.set_scale(fatorBalanca);
    mostrarMensagem("Calibracao falhou");
    return;
  }
  fatorBalanca = bruto / gramas;
  balanca.set_scale(fatorBalanca);
  guardarBalanca();
  mostrarMensagem("Balanca calibrada");
}

void verificarBalanca() {
  if (!okHX || tempoPeso < 100 || !balanca.is_ready()) return;
  tempoPeso = 0;
  peso = peso * 0.9 + balanca.get_units(1) * 0.1;   

  bool agora = peso > LIMIAR_ENCOMENDA;
  if (agora != haEncomenda) {
    haEncomenda = agora;
    publicar("evento", haEncomenda ? "encomenda_entregue" : "encomenda_levantada");
    publicarEstado();
  }
}

/************************* LCD *************************/
void iniciarLCD() {
  Wire.begin(PIN_SDA, PIN_SCL);
  byte enderecos[] = {0x27, 0x3F};
  for (byte i = 0; i < 2 && !okLCD; i++) {
    Wire.beginTransmission(enderecos[i]);
    if (Wire.endTransmission() == 0) {
      lcd = new LiquidCrystal_I2C(enderecos[i], 20, 4);
      lcd->init();
      lcd->backlight();
      okLCD = true;
    }
  }
  linhaLCD(0, "Caixa Correio IoT");
  linhaLCD(1, "A iniciar...");
}

void linhaLCD(byte linha, String texto) {
  if (!okLCD) return;
  while (texto.length() < 20) texto += " "; 
  lcd->setCursor(0, linha);
  lcd->print(texto.substring(0, 20));
}

void mostrarMensagem(String m) {
  mensagemLCD = m;
  mensagemAte = millis() + 2500;
  tempoLCD = 1000;
}

void atualizarLCD() {
  if (tempoLCD < 500) return;
  tempoLCD = 0;

  linhaLCD(0, millis() < mensagemAte ? mensagemLCD : String("Caixa Correio IoT"));
  linhaLCD(1, portaAberta ? "Porta: ABERTA" : "Porta: TRANCADA");
  linhaLCD(2, "Peso: " + String(peso < 5 ? 0 : peso, 0) + " g" + (haEncomenda ? "  [ENC]" : ""));

  if (millis() < bloqueadoAte) {
    linhaLCD(3, "Bloqueado " + String((bloqueadoAte - millis()) / 1000 + 1) + " s");
  } else if (codigoDigitado.length() > 0) {
    String escondido = "";
    for (unsigned int i = 0; i < codigoDigitado.length(); i++) escondido += "*";
    linhaLCD(3, "Codigo: " + escondido);
  } else {
    linhaLCD(3, String(reservaAtiva() ? "Reservada" : "Livre") +
                (WiFi.status() == WL_CONNECTED ? "   WiFi OK" : "   WiFi --"));
  }
}

void verificarSerial() {
  char c = Serial.read();
  if (c == 'a') abrirPorta("serial");
  if (c == 't') fazerTara();
  if (c == 'c') calibrarBalanca(1000);   
  if (c == 'g') {                        
    ultimaTag.toCharArray(tag_manut, 17);
    guardarTexto(EE_TAG_MANUT, 16, tag_manut);
    Serial.println("Tag gravada: " + ultimaTag);
  }
  if (c == 'b' && okHX) {              
    Serial.printf("fator: %.2f\n", fatorBalanca);
    for (int i = 0; i < 5; i++) Serial.printf("bruto: %ld\n", balanca.read());
  }
}

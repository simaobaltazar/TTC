/************************* WIFI *************************/
void iniciarWiFi() {
  // a rede da propria caixa fica sempre ligada: http://192.168.4.1
  IPAddress ip(192, 168, 4, 1), mascara(255, 255, 255, 0);
  WiFi.setHostname(NOME_CAIXA);
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAPConfig(ip, ip, mascara);
  WiFi.softAP(NOME_CAIXA, AP_PASS, 5);
  delay(300);

  if (wifi_on[0] != '1') return;   // ainda nao foi configurado
  WiFi.begin(wifi_ssid, wifi_pass);
  unsigned long inicio = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 10000) delay(250);

  if (WiFi.status() == WL_CONNECTED) Serial.println("WiFi ligado: " + WiFi.localIP().toString());
  else Serial.println("WiFi nao ligou");
  tempoWiFi = 0;
}

void verificarWiFi() {
  if (wifi_on[0] != '1') return;
  if (WiFi.status() == WL_CONNECTED) {
    tentativasWiFi = 0;
    return;
  }
  // primeiras 20 tentativas de 10 em 10 s, depois de 5 em 5 min
  unsigned long espera = tentativasWiFi < 20 ? 10000 : 30000;
  if (tempoWiFi < espera) return;
  tempoWiFi = 0;
  tentativasWiFi++;
  WiFi.disconnect();
  WiFi.begin(wifi_ssid, wifi_pass);
}

/************************* MQTT *************************/
String topico(String fim) {
  return String(mqtt_topic) + "/" + fim;
}

void publicar(String fim, String mensagem) {
  Serial.println("[MQTT] " + topico(fim) + " -> " + mensagem);
  if (mqtt.connected()) mqtt.publish(topico(fim).c_str(), mensagem.c_str());
}

String estadoJSON() {
    return "{\"peso\":" + String(peso < 0 ? 0 : peso, 0) +
         ",\"encomenda\":" + (haEncomenda ? "true" : "false") +
         ",\"porta\":\"" + (portaAberta ? "aberta" : "trancada") + "\"" +
         ",\"reserva\":" + (reservaAtiva() ? "true" : "false") + "}";
}

void publicarEstado() {
  publicar("estado", estadoJSON());
}

void iniciarMQTT() {
  if (mqtt_on[0] != '1') return;
  mqtt.setServer(mqtt_addr, atoi(mqtt_port));
  mqtt.setCallback(receberMQTT);
  mqtt.setBufferSize(512);
  mqtt.setSocketTimeout(3);  
  tempoMQTT = 30000;          
}

void ligarMQTT() {
  String id = String(NOME_CAIXA) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  bool temUser = strlen(mqtt_user) > 0;
  if (mqtt.connect(id.c_str(), temUser ? mqtt_user : NULL, temUser ? mqtt_pass : NULL,
                   topico("online").c_str(), 1, true, "0")) {
    Serial.println("[MQTT] Ligado");
    mqtt.publish(topico("online").c_str(), "1", true);
    mqtt.subscribe(topico("cmd").c_str());
    publicarEstado();
  } else {
    Serial.println("[MQTT] Falhou, estado = " + String(mqtt.state()));
  }
}

void verificarMQTT() {
  if (tempoEstado >= TEMPO_ESTADO) {
    tempoEstado = 0;
    publicarEstado();
  }
  if (mqtt_on[0] != '1' || WiFi.status() != WL_CONNECTED) return;
  mqtt.loop();
  if (!mqtt.connected() && tempoMQTT >= 5000) {
    ligarMQTT();
    tempoMQTT = 0;
  }
}

String valorJSON(String json, String chave) {
  int i = json.indexOf("\"" + chave + "\"");
  if (i < 0) return "";
  i = json.indexOf('"', json.indexOf(':', i) + 1);
  if (i < 0) return "";
  int f = json.indexOf('"', i + 1);
  if (f < 0) return "";
  return json.substring(i + 1, f);
}

String primeiraTag(String json) {
  int t = json.indexOf("\"tags\"");
  if (t < 0) return "";
  int a = json.indexOf('"', json.indexOf('[', t) + 1);
  int b = json.indexOf('"', a + 1);
  if (a < 0 || b <= a || json.indexOf(']', t) < a) return "";
  return json.substring(a + 1, b);
}

void guardarReserva(bool ativa, String codigo, String tag) {
  tag.toUpperCase();
  strcpy(reserva_on, ativa ? "1" : "0");
  codigo.toCharArray(codigo_reserva, 9);
  tag.toCharArray(tag_cliente, 17);
  guardarTexto(EE_RESERVA_ON, 1, reserva_on);
  guardarTexto(EE_COD_RESERVA, 8, codigo_reserva);
  guardarTexto(EE_TAG_CLIENTE, 16, tag_cliente);
  mostrarMensagem(ativa ? "Reserva iniciada" : "Reserva terminada");
  publicar("evento", ativa ? "reserva_iniciada" : "reserva_terminada");
  publicarEstado();
}

bool mudarCodigoMestre(String novo) {
  if (novo.length() < 4 || novo.length() > 8) return false;
  novo.toCharArray(codigo_mestre, 9);
  guardarTexto(EE_COD_MESTRE, 8, codigo_mestre);
  mostrarMensagem("Codigo alterado");
  publicar("evento", "codigo_mestre_alterado");
  return true;
}

void receberMQTT(char* t, byte* dados, unsigned int tamanho) {
  String cmd = "";
  for (unsigned int i = 0; i < tamanho; i++) cmd += (char)dados[i];
  cmd.trim();

  if (cmd == "abrir_porta") abrirPorta("app");
  else if (cmd == "estado") publicarEstado();
  else if (cmd == "tara") fazerTara();
  else if (cmd == "reserva_fim") guardarReserva(false, "", "");
  else if (cmd.startsWith("codigo:")) mudarCodigoMestre(cmd.substring(7));
  else if (cmd.startsWith("reserva_inicio:")) {
    String json = cmd.substring(15);
    guardarReserva(true, valorJSON(json, "codigo"), primeiraTag(json));
  }
}

/************************* PAGINA WEB *************************/
bool autenticado() {
  if (servidor.authenticate(WEB_USER, WEB_PASS)) return true;
  servidor.requestAuthentication();
  return false;
}

void voltarAoInicio() {
  servidor.sendHeader("Location", "/");
  servidor.send(303);
}

void responderEReiniciar(String texto) {
  servidor.send(200, "text/plain", texto + " A reiniciar...");
  delay(500);
  ESP.restart();
}

void paginaInicio() {
  if (!autenticado()) return;
  servidor.send(200, "text/html", MAIN_page);
}

void paginaEstado() {
  if (!autenticado()) return;
  String s = estadoJSON();
  s.remove(s.length() - 1);      
  s += ",\"ultima_tag\":\"" + ultimaTag + "\"";
  s += ",\"ip\":\"" + WiFi.localIP().toString() + "\"";
  s += String(",\"mqtt\":") + (mqtt.connected() ? "true" : "false") + "}";
  servidor.send(200, "application/json", s);
}

void paginaAbrir() {
  if (!autenticado()) return;
  servidor.send(200, "text/plain", portaAberta ? "A porta ja estava aberta" : "Porta aberta");
  abrirPorta("web");
}

void paginaRegistarTag() {
  if (!autenticado()) return;
  if (ultimaTag.length() == 0) {
    servidor.send(400, "text/plain", "Encosta primeiro uma tag ao leitor.");
    return;
  }
  ultimaTag.toCharArray(tag_manut, 17);
  guardarTexto(EE_TAG_MANUT, 16, tag_manut);
  mostrarMensagem("Tag registada");
  servidor.send(200, "text/plain", "Tag registada: " + ultimaTag);
}

void paginaTara() {
  if (!autenticado()) return;
  fazerTara();
  servidor.send(200, "text/plain", okHX ? "Tara feita" : "Balanca nao encontrada");
}

void paginaCodigo() {
  if (!autenticado()) return;
  if (mudarCodigoMestre(servidor.arg("codigo"))) voltarAoInicio();
  else servidor.send(400, "text/plain", "O codigo tem de ter 4 a 8 digitos.");
}

void paginaCalibrar() {
  if (!autenticado()) return;
  calibrarBalanca(servidor.arg("gramas").toFloat());
  voltarAoInicio();
}

void paginaWiFi() {
  if (!autenticado()) return;
  String ssid = servidor.arg("ssid");
  guardarTexto(EE_WIFI_SSID, 32, ssid.c_str());
  guardarTexto(EE_WIFI_PASS, 32, servidor.arg("pass").c_str());
  guardarTexto(EE_WIFI_ON, 1, ssid.length() > 0 ? "1" : "0");
  responderEReiniciar("WiFi guardado.");
}

void paginaMQTT() {
  if (!autenticado()) return;
  guardarTexto(EE_MQTT_ADDR, 32, servidor.arg("addr").c_str());
  guardarTexto(EE_MQTT_PORT, 32, servidor.arg("port").c_str());
  guardarTexto(EE_MQTT_USER, 32, servidor.arg("user").c_str());
  guardarTexto(EE_MQTT_PASS, 32, servidor.arg("pass").c_str());
  guardarTexto(EE_MQTT_TOPIC, 32, servidor.arg("topic").c_str());
  guardarTexto(EE_MQTT_ON, 1, servidor.arg("on") == "1" ? "1" : "0");
  responderEReiniciar("MQTT guardado.");
}

void paginaApagar() {
  if (!autenticado()) return;
  EEPROM.begin(512);
  for (int i = 0; i < 512; i++) EEPROM.write(i, 0);
  EEPROM.commit();
  EEPROM.end();
  responderEReiniciar("Memoria apagada.");
}

void iniciarWeb() {
  servidor.on("/", paginaInicio);
  servidor.on("/estado", paginaEstado);
  // HTTP_POST: so funcionam pelos botoes nao por abrir o endereco sem querer
  servidor.on("/abrir", paginaAbrir);
  servidor.on("/registartag", paginaRegistarTag);
  servidor.on("/tara", paginaTara);
  servidor.on("/codigo", HTTP_POST, paginaCodigo);
  servidor.on("/calibrar", HTTP_POST, paginaCalibrar);
  servidor.on("/net", HTTP_POST, paginaWiFi);
  servidor.on("/mqtt", HTTP_POST, paginaMQTT);
  servidor.on("/clearmem", HTTP_POST, paginaApagar);

  MDNS.begin(NOME_CAIXA);
  atualizador.setup(&servidor, "/update", WEB_USER, WEB_PASS);
  servidor.begin();
  Serial.println("Pagina: http://192.168.4.1 (rede " + String(NOME_CAIXA) + ")");
}

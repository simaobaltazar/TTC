#pragma once

const char MAIN_page[] PROGMEM = R"=====(
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Caixa Correio</title>
</head>
<body>
<h1>Caixa Correio (teste)</h1>

<h2>Estado</h2>
<pre id="estado">A ler...</pre>
<button onclick="ler()">Atualizar</button>
<button onclick="enviar('/abrir')">Abrir porta</button>
<p id="resposta"></p>

<h2>Manutenção</h2>
<button onclick="enviar('/registartag')">Registar última tag lida</button>
<form method="POST" action="/codigo">
  Novo código: <input name="codigo" pattern="[0-9]{4,8}" maxlength="20" required>
  <button>Guardar</button>
</form>

<h2>Balança</h2>
<button onclick="enviar('/tara')">Tara (caixa vazia)</button>
<form method="POST" action="/calibrar">
  Peso conhecido (g): <input type="number" name="gramas" value="1000" min="1">
  <button>Calibrar</button>
</form>

<h2>WiFi</h2>
<form method="POST" action="/net">
  Rede: <input name="ssid" maxlength="32"><br>
  Password: <input type="password" name="pass" maxlength="32">
  <button>Guardar</button>
</form>

<h2>MQTT</h2>
<form method="POST" action="/mqtt">
  Servidor: <input name="addr" maxlength="32"><br>
  Porta: <input name="port" value="1883" maxlength="5"><br>
  Utilizador: <input name="user" maxlength="32"><br>
  Password: <input type="password" name="pass" maxlength="32"><br>
  Tópico: <input name="topic" value="caixacorreio/caixa1" maxlength="32"><br>
  <select name="on"><option value="1">Ligado</option><option value="0">Desligado</option></select>
  <button>Guardar</button>
</form>

<h2>Sistema</h2>
<a href="/update">Atualizar programa</a>
<form method="POST" action="/clearmem" onsubmit="return confirm('Apagar toda a memória?')">
  <button>Apagar memória</button>
</form>

<script>
function enviar(endereco) {
  const r = document.getElementById("resposta");
  r.textContent = "A enviar...";
  fetch(location.origin + endereco, {cache: "no-store"})
    .then(x => x.text())
    .then(texto => { r.textContent = texto; alert(texto); ler(); })
    .catch(() => { r.textContent = "Sem resposta da caixa"; alert("Sem resposta da caixa"); });
}

function ler() {
  fetch(location.origin + "/estado")
    .then(r => r.json())
    .then(e => document.getElementById("estado").textContent = JSON.stringify(e, null, 2))
    .catch(() => document.getElementById("estado").textContent = "Sem resposta da caixa");
}
ler();
setInterval(ler, 10000);   // de 10 em 10 segundos
</script>
</body>
</html>
)=====";

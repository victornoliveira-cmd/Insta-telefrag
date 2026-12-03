const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const usuarios = new Map();
const historico = [];
const LIMITE_HISTORICO = 100;

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

function limparTexto(valor, limite = 80) {
  return String(valor || "").trim().slice(0, limite);
}

function listaUsuarios() {
  return Array.from(usuarios.values());
}

io.on("connection", (socket) => {
  console.log("Usuario conectado:", socket.id);

  socket.on("entrar-chat", (dados) => {
    const perfil = {
      id: socket.id,
      userId: limparTexto(dados && dados.userId, 60) || socket.id,
      nome: limparTexto(dados && dados.nome, 30) || "Visitante",
      usuario: limparTexto(dados && dados.usuario, 24).replace(/^@/, "") || "visitante",
      bio: limparTexto(dados && dados.bio, 100),
      avatar: limparTexto(dados && dados.avatar, 500),
      cor: /^#[0-9a-fA-F]{6}$/.test(dados && dados.cor) ? dados.cor : "#7c3aed"
    };

    usuarios.set(socket.id, perfil);
    socket.emit("historico-mensagens", historico);
    io.emit("lista-usuarios", listaUsuarios());
    io.emit("aviso-chat", `${perfil.nome} entrou no chat`);
  });

  socket.on("atualizar-perfil", (dados) => {
    const atual = usuarios.get(socket.id);
    if (!atual) return;

    const perfil = {
      ...atual,
      nome: limparTexto(dados && dados.nome, 30) || atual.nome,
      usuario: limparTexto(dados && dados.usuario, 24).replace(/^@/, "") || atual.usuario,
      bio: limparTexto(dados && dados.bio, 100),
      avatar: limparTexto(dados && dados.avatar, 500),
      cor: /^#[0-9a-fA-F]{6}$/.test(dados && dados.cor) ? dados.cor : atual.cor
    };

    usuarios.set(socket.id, perfil);
    io.emit("lista-usuarios", listaUsuarios());
    io.emit("perfil-atualizado", perfil);
  });

  socket.on("chat message", (texto) => {
    const perfil = usuarios.get(socket.id);
    const mensagem = limparTexto(texto, 500);
    if (!perfil || !mensagem) return;

    const dados = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      userId: perfil.userId,
      nome: perfil.nome,
      usuario: perfil.usuario,
      avatar: perfil.avatar,
      cor: perfil.cor,
      mensagem,
      horario: new Date().toISOString()
    };

    historico.push(dados);
    if (historico.length > LIMITE_HISTORICO) historico.shift();
    io.emit("chat message", dados);
  });

  socket.on("digitando", (estaDigitando) => {
    const perfil = usuarios.get(socket.id);
    if (!perfil) return;
    socket.broadcast.emit("usuario-digitando", {
      nome: perfil.nome,
      estaDigitando: Boolean(estaDigitando)
    });
  });

  socket.on("disconnect", () => {
    const perfil = usuarios.get(socket.id);
    usuarios.delete(socket.id);
    io.emit("lista-usuarios", listaUsuarios());
    if (perfil) io.emit("aviso-chat", `${perfil.nome} saiu do chat`);
    console.log("Usuario desconectado:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Chat rodando em http://localhost:${PORT}`);
});
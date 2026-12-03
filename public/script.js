const socket = io();

const messages = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const usersList = document.getElementById("usersList");
const typingStatus = document.getElementById("typingStatus");
const profileModal = document.getElementById("profileModal");
const profileForm = document.getElementById("profileForm");

const STORAGE_PROFILE = "conecta-profile";
const STORAGE_ID = "conecta-user-id";

function novoId() {
  return "user-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

let userId = localStorage.getItem(STORAGE_ID);
if (!userId) {
  userId = novoId();
  localStorage.setItem(STORAGE_ID, userId);
}

function carregarPerfil() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_PROFILE)) || null;
  } catch {
    return null;
  }
}

let perfil = carregarPerfil() || {
  nome: "",
  usuario: "",
  bio: "",
  avatar: "",
  cor: "#7c3aed"
};

let digitandoTimeout;
let estaDigitando = false;

function iniciais(nome) {
  return (nome || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
}

function criarAvatar(perfilUsuario, classe = "avatar") {
  const avatar = document.createElement("div");
  avatar.className = classe;
  avatar.style.background = perfilUsuario.cor || "#7c3aed";

  if (perfilUsuario.avatar) {
    const img = document.createElement("img");
    img.src = perfilUsuario.avatar;
    img.alt = "Foto de " + (perfilUsuario.nome || "usuário");
    img.onerror = () => {
      avatar.textContent = iniciais(perfilUsuario.nome);
    };
    avatar.appendChild(img);
  } else {
    avatar.textContent = iniciais(perfilUsuario.nome);
  }
  return avatar;
}

function atualizarMeuPerfil() {
  document.getElementById("meAvatar").replaceWith(criarAvatar(perfil, "avatar avatar-large"));
  const avatar = document.querySelector(".my-profile .avatar");
  avatar.id = "meAvatar";
  document.getElementById("meName").textContent = perfil.nome || "Meu perfil";
  document.getElementById("meUsername").textContent = "@" + (perfil.usuario || "usuario");
}

function abrirModal() {
  document.getElementById("profileName").value = perfil.nome || "";
  document.getElementById("profileUsername").value = perfil.usuario || "";
  document.getElementById("profileBio").value = perfil.bio || "";
  document.getElementById("profileAvatar").value = perfil.avatar || "";
  document.getElementById("profileColor").value = perfil.cor || "#7c3aed";
  profileModal.classList.remove("hidden");
}

function fecharModal() {
  profileModal.classList.add("hidden");
}

document.getElementById("editProfileBtn").addEventListener("click", abrirModal);
document.getElementById("profileHeaderBtn").addEventListener("click", abrirModal);
document.getElementById("closeModalBtn").addEventListener("click", fecharModal);

profileModal.addEventListener("click", (event) => {
  if (event.target === profileModal) fecharModal();
});

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const nome = document.getElementById("profileName").value.trim();
  const usuario = document.getElementById("profileUsername").value.trim().replace(/^@/, "").replace(/\s/g, "");
  if (!nome || !usuario) {
    alert("Preencha seu nome e nome de usuário.");
    return;
  }

  perfil = {
    nome,
    usuario,
    bio: document.getElementById("profileBio").value.trim(),
    avatar: document.getElementById("profileAvatar").value.trim(),
    cor: document.getElementById("profileColor").value
  };

  localStorage.setItem(STORAGE_PROFILE, JSON.stringify(perfil));
  atualizarMeuPerfil();
  socket.emit("atualizar-perfil", perfil);
  fecharModal();
});

function mostrarMensagem(dados) {
  const minhaMensagem = dados.userId === userId;
  const linha = document.createElement("div");
  linha.className = "message-row" + (minhaMensagem ? " mine" : "");

  linha.appendChild(criarAvatar(dados, "avatar"));

  const conteudo = document.createElement("div");
  conteudo.className = "message-content";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const nome = document.createElement("strong");
  nome.textContent = minhaMensagem ? "Você" : dados.nome;

  const horario = document.createElement("span");
  const data = new Date(dados.horario);
  horario.textContent = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  meta.append(nome, horario);

  const bolha = document.createElement("div");
  bolha.className = "bubble";
  bolha.textContent = dados.mensagem;

  conteudo.append(meta, bolha);
  linha.appendChild(conteudo);
  messages.appendChild(linha);
  messages.scrollTop = messages.scrollHeight;
}

function mostrarAviso(texto) {
  const aviso = document.createElement("div");
  aviso.className = "system-message";
  aviso.textContent = texto;
  messages.appendChild(aviso);
  messages.scrollTop = messages.scrollHeight;
}

function atualizarUsuarios(usuarios) {
  usersList.replaceChildren();
  document.getElementById("onlineCount").textContent = `${usuarios.length} online`;
  document.getElementById("headerOnline").textContent =
    usuarios.length === 1 ? "1 pessoa online" : `${usuarios.length} pessoas online`;

  if (!usuarios.length) {
    const vazio = document.createElement("p");
    vazio.className = "empty-users";
    vazio.textContent = "Ninguém online no momento.";
    usersList.appendChild(vazio);
    return;
  }

  usuarios.forEach((usuario) => {
    const item = document.createElement("div");
    item.className = "user-item";
    item.appendChild(criarAvatar(usuario, "avatar"));

    const info = document.createElement("div");
    info.className = "profile-info";

    const nome = document.createElement("strong");
    nome.textContent = usuario.nome;

    const username = document.createElement("span");
    username.textContent = "@" + usuario.usuario;

    info.append(nome, username);
    item.appendChild(info);
    usersList.appendChild(item);
  });
}

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const texto = messageInput.value.trim();
  if (!texto) return;
  if (!perfil.nome || !perfil.usuario) {
    abrirModal();
    alert("Antes de conversar, personalize seu perfil.");
    return;
  }

  socket.emit("chat message", texto);
  messageInput.value = "";
  if (estaDigitando) {
    estaDigitando = false;
    socket.emit("digitando", false);
  }
  messageInput.focus();
});

messageInput.addEventListener("input", () => {
  if (!perfil.nome) return;
  if (!estaDigitando) {
    estaDigitando = true;
    socket.emit("digitando", true);
  }
  clearTimeout(digitandoTimeout);
  digitandoTimeout = setTimeout(() => {
    estaDigitando = false;
    socket.emit("digitando", false);
  }, 1000);
});

document.getElementById("emojiBtn").addEventListener("click", () => {
  messageInput.value += " 😊";
  messageInput.focus();
});

socket.on("connect", () => {
  socket.emit("entrar-chat", { ...perfil, userId });
  document.querySelector(".sidebar-footer span:last-child").textContent = "Conectado ao chat";
});

socket.on("disconnect", () => {
  document.querySelector(".sidebar-footer span:last-child").textContent = "Reconectando...";
  document.getElementById("headerOnline").textContent = "Reconectando...";
});

socket.on("historico-mensagens", (historico) => {
  messages.replaceChildren();
  const titulo = document.createElement("div");
  titulo.className = "day-label";
  titulo.textContent = "Mensagens recentes";
  messages.appendChild(titulo);
  historico.forEach(mostrarMensagem);
});

socket.on("chat message", mostrarMensagem);
socket.on("aviso-chat", mostrarAviso);
socket.on("lista-usuarios", atualizarUsuarios);
socket.on("perfil-atualizado", (perfilAtualizado) => {
  if (perfilAtualizado.id === socket.id) {
    perfil = { ...perfil, ...perfilAtualizado };
    localStorage.setItem(STORAGE_PROFILE, JSON.stringify(perfil));
    atualizarMeuPerfil();
  }
});

socket.on("usuario-digitando", (dados) => {
  typingStatus.textContent = dados.estaDigitando ? `${dados.nome} está digitando...` : "";
});

atualizarMeuPerfil();
if (!perfil.nome || !perfil.usuario) {
  abrirModal();
}
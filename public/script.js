const socket = io();

// Elementos de Autenticação Inline
const authNomeInput = document.getElementById('auth-nome');
const authSenhaInput = document.getElementById('auth-senha');
const btnInlineEntrar = document.getElementById('btn-inline-entrar');
const btnInlineCadastrar = document.getElementById('btn-inline-cadastrar');
const areaLoginInline = document.getElementById('area-login-inline');
const areaPerfilLogado = document.getElementById('area-perfil-logado');
const btnLogout = document.getElementById('btn-logout');

// Elementos de Criação de Sala / Grupo
const modalCriarSala = document.getElementById('modal-criar-sala');
const btnAbrirModalSala = document.getElementById('btn-abrir-modal-sala');
const railCriarGrupo = document.getElementById('rail-criar-grupo');
const btnFecharModalSala = document.getElementById('btn-fechar-modal-sala');
const btnCancelarSala = document.getElementById('btn-cancelar-sala');
const formCriarSala = document.getElementById('form-criar-sala');
const inputNomeSala = document.getElementById('input-nome-sala');
const salaErroEl = document.getElementById('sala-erro');

// Elementos do DOM
const formChat = document.getElementById('form-chat');
const nomeInput = document.getElementById('nome');
const dotMeuStatus = document.getElementById('dot-meu-status');
const mensagemInput = document.getElementById('mensagem');
const mensagens = document.getElementById('mensagens');
const listaCanais = document.getElementById('lista-canais');
const listaUsuarios = document.getElementById('lista-usuarios');
const railUsuarios = document.getElementById('rail-usuarios');
const btnRailGeral = document.querySelector('[data-atalho="Geral"]');
const tituloConversa = document.getElementById('titulo-conversa');
const headerSimbolo = document.getElementById('header-simbolo');
const avatarConversa = document.getElementById('avatar-conversa');
const badgeTipoConversa = document.getElementById('badge-tipo-conversa');
const contadorMensagens = document.getElementById('contador-mensagens');

const inputPesquisa = document.getElementById('input-pesquisa');
const btnLimparPesquisa = document.getElementById('btn-limpar-pesquisa');

const btnAvatar = document.getElementById('btn-avatar');
const inputAvatar = document.getElementById('input-avatar');
const previewAvatar = document.getElementById('preview-avatar');

const btnEmoji = document.getElementById('btn-emoji');
const emojiPicker = document.getElementById('emoji-picker');
const emojiGrid = document.getElementById('emoji-grid');
const buscaEmoji = document.getElementById('busca-emoji');

const btnImagem = document.getElementById('btn-imagem');
const inputImagem = document.getElementById('input-imagem');
const previewContainer = document.getElementById('preview-container');
const previewImg = document.getElementById('preview-img');
const btnCancelarImg = document.getElementById('btn-cancelar-img');

// Elementos de Áudio
const btnGravarAudio = document.getElementById('btn-gravar-audio');
const gravacaoContainer = document.getElementById('gravacao-container');
const tempoGravacaoEl = document.getElementById('tempo-gravacao');
const btnCancelarAudio = document.getElementById('btn-cancelar-audio');
const btnEnviarAudio = document.getElementById('btn-enviar-audio');

let meuNome = '';
let meuAvatar = null;
let imagemBase64 = null;
let destinatarioAtual = 'Geral';
let usuarioRegistrado = false;
let termoPesquisa = '';

let salasDisponiveis = [
    { id: 'Geral', nome: 'general-chat', criador: 'Sistema', isGrupo: false }
];
const salasVisitadasSessao = new Set(['Geral']);

// Variáveis de gravação de áudio
let mediaRecorder = null;
let audioChunks = [];
let streamAtual = null;
let timerGravacao = null;
let segundosGravados = 0;
let cancelarEnvioAudio = false;

const historicoConversas = { Geral: [] };
const naoLidas = {};
const avataresUsuarios = {};

// ==========================================
// 1. AUTENTICAÇÃO DE USUÁRIOS (INLINE)
// ==========================================
function enviarAuthInline(modo) {
    const nome = authNomeInput.value.trim();
    const senha = authSenhaInput.value.trim();

    if (!nome || !senha) {
        alert('Preencha usuário e senha no canto inferior esquerdo!');
        authNomeInput.focus();
        return;
    }

    socket.emit('autenticar', {
        modo,
        nome,
        senha,
        avatar: meuAvatar
    });
}

btnInlineEntrar.addEventListener('click', () => enviarAuthInline('login'));
btnInlineCadastrar.addEventListener('click', () => enviarAuthInline('cadastro'));

authSenhaInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        enviarAuthInline('login');
    }
});

socket.on('auth erro', (mensagemErro) => {
    alert(mensagemErro);
});

socket.on('auth sucesso', ({ nome, avatar, salas }) => {
    meuNome = nome;
    usuarioRegistrado = true;

    if (avatar) {
        meuAvatar = avatar;
        previewAvatar.src = avatar;
        avataresUsuarios[meuNome] = avatar;
    } else {
        previewAvatar.src = obterAvatar(meuNome);
    }

    nomeInput.value = meuNome;
    dotMeuStatus.classList.add('online');
    areaLoginInline.style.display = 'none';
    areaPerfilLogado.style.display = 'flex';
    btnLogout.style.display = 'inline-flex';
    mensagemInput.placeholder = 'Conversar em #general-chat';

    if (salas && Array.isArray(salas)) {
        salasDisponiveis = salas;
        renderizarListaSalas();
    }

    mensagemInput.focus();
});

btnLogout.addEventListener('click', () => {
    window.location.reload();
});

// ==========================================
// 2. MÚLTIPLAS SALAS E CRIAÇÃO DE GRUPOS
// ==========================================
function abrirModalCriarSala() {
    if (!usuarioRegistrado) {
        alert('Faça login no canto inferior esquerdo antes de criar um grupo!');
        authNomeInput.focus();
        return;
    }
    salaErroEl.textContent = '';
    inputNomeSala.value = '';
    modalCriarSala.classList.add('ativo');
    inputNomeSala.focus();
}

function fecharModalCriarSala() {
    modalCriarSala.classList.remove('ativo');
    salaErroEl.textContent = '';
}

btnAbrirModalSala.addEventListener('click', abrirModalCriarSala);
railCriarGrupo.addEventListener('click', abrirModalCriarSala);
btnFecharModalSala.addEventListener('click', fecharModalCriarSala);
btnCancelarSala.addEventListener('click', fecharModalCriarSala);

formCriarSala.addEventListener('submit', (e) => {
    e.preventDefault();
    salaErroEl.textContent = '';

    const nomeSala = inputNomeSala.value.trim();
    const tipoSelecionado = document.querySelector('input[name="tipo-sala"]:checked').value;

    if (!nomeSala) {
        salaErroEl.textContent = 'Informe o nome do grupo ou sala.';
        return;
    }

    socket.emit('criar sala', {
        nomeSala,
        isGrupo: tipoSelecionado === 'grupo'
    });
});

socket.on('sala erro', (msg) => {
    salaErroEl.textContent = msg;
});

socket.on('sala criada', (novaSala) => {
    fecharModalCriarSala();
    salasVisitadasSessao.add(novaSala.id);
    selecionarConversa(novaSala.id);
});

socket.on('lista salas', (salas) => {
    salasDisponiveis = salas;
    renderizarListaSalas();
});

function renderizarListaSalas() {
    listaCanais.innerHTML = '';

    salasDisponiveis.forEach((sala) => {
        if (!historicoConversas[sala.id]) {
            historicoConversas[sala.id] = [];
        }

        const li = document.createElement('li');
        li.className = `usuario-item ${destinatarioAtual === sala.id ? 'ativo' : ''}`;
        li.dataset.usuario = sala.id;

        const icone = sala.isGrupo ? '👥' : '#';
        const classeIcone = sala.isGrupo ? 'grupo-icone' : 'hash';

        li.innerHTML = `
            <span class="${classeIcone}">${icone}</span>
            <span class="nome-lista">${sala.nome}</span>
            ${naoLidas[sala.id] ? `<span class="badge-nova">${naoLidas[sala.id]}</span>` : ''}
        `;

        listaCanais.appendChild(li);
    });
}

// ==========================================
// AVATAR, PESQUISA, EMOJIS E MÍDIA
// ==========================================
function obterAvatar(nome, avatarCustomizado) {
    if (avatarCustomizado) return avatarCustomizado;
    if (avataresUsuarios[nome]) return avataresUsuarios[nome];

    const inicial = (nome || '?').charAt(0).toUpperCase();
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>
        <rect width='40' height='40' fill='%235865f2'/>
        <text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle' fill='white' font-family='sans-serif' font-size='20' font-weight='bold'>${inicial}</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

btnAvatar.addEventListener('click', () => inputAvatar.click());
document.getElementById('rail-atalho-avatar').addEventListener('click', () => inputAvatar.click());

inputAvatar.addEventListener('change', event => {
    const arquivo = event.target.files[0];
    if (!arquivo) return;

    const leitor = new FileReader();
    leitor.onload = e => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const tamanho = 100;
            canvas.width = tamanho;
            canvas.height = tamanho;
            const ctx = canvas.getContext('2d');

            const min = Math.min(img.width, img.height);
            const sx = (img.width - min) / 2;
            const sy = (img.height - min) / 2;

            ctx.drawImage(img, sx, sy, min, min, 0, 0, tamanho, tamanho);
            meuAvatar = canvas.toDataURL('image/jpeg', 0.85);
            previewAvatar.src = meuAvatar;

            if (usuarioRegistrado && meuNome) {
                avataresUsuarios[meuNome] = meuAvatar;
                socket.emit('atualizar avatar', { avatar: meuAvatar });
            }
        };
        img.src = e.target.result;
    };
    leitor.readAsDataURL(arquivo);
});

inputPesquisa.addEventListener('input', () => {
    termoPesquisa = inputPesquisa.value.trim().toLowerCase();
    btnLimparPesquisa.style.display = termoPesquisa ? 'inline-block' : 'none';
    aplicarFiltroPesquisa();
});

btnLimparPesquisa.addEventListener('click', () => {
    inputPesquisa.value = '';
    termoPesquisa = '';
    btnLimparPesquisa.style.display = 'none';
    aplicarFiltroPesquisa();
});

function aplicarFiltroPesquisa() {
    document.querySelectorAll('#lista-canais .usuario-item').forEach(item => {
        const nomeSala = item.textContent.toLowerCase();
        item.style.display = nomeSala.includes(termoPesquisa) ? 'flex' : 'none';
    });

    document.querySelectorAll('#lista-usuarios .usuario-item').forEach(item => {
        const nomeUsuario = item.dataset.usuario.toLowerCase();
        item.style.display = nomeUsuario.includes(termoPesquisa) ? 'flex' : 'none';
    });

    mensagens.innerHTML = '';
    const lista = historicoConversas[destinatarioAtual] || [];
    let visiveis = 0;

    lista.forEach(dados => {
        const textoMatch = (dados.mensagem || '').toLowerCase().includes(termoPesquisa);
        const autorMatch = (dados.nome || '').toLowerCase().includes(termoPesquisa);
        const audioMatch = dados.audio && 'audio áudio'.includes(termoPesquisa);

        if (!termoPesquisa || textoMatch || autorMatch || audioMatch) {
            renderizarMensagemNaTela(dados);
            visiveis++;
        }
    });

    contadorMensagens.textContent = `${visiveis} ${visiveis === 1 ? 'mensagem' : 'mensagens'}`;
}

// Gaveta de Emojis
const emojis = [
    { char: '😀', nome: 'sorriso feliz' }, { char: '😂', nome: 'riso chorar' },
    { char: '🤣', nome: 'gargalhada' }, { char: '😊', nome: 'corado' },
    { char: '😍', nome: 'apaixonado coracao' }, { char: '🥰', nome: 'carinho' },
    { char: '😎', nome: 'oculos legal' }, { char: '🤔', nome: 'pensando' },
    { char: '😭', nome: 'chorando triste' }, { char: '😡', nome: 'bravo raiva' },
    { char: '😱', nome: 'susto choque' }, { char: '🥳', nome: 'festa aniversario' },
    { char: '😴', nome: 'sono dormir' }, { char: '🤯', nome: 'mente explodindo' },
    { char: '🙄', nome: 'revirando olhos' }, { char: '😇', nome: 'anjo' },
    { char: '👍', nome: 'joinha like' }, { char: '👎', nome: 'dislike' },
    { char: '👏', nome: 'palmas' }, { char: '🙏', nome: 'obrigado rezar' },
    { char: '🤝', nome: 'aperto maos' }, { char: '✌️', nome: 'paz' },
    { char: '💪', nome: 'forca musculo' }, { char: '🔥', nome: 'fogo top' },
    { char: '❤️', nome: 'coracao amor' }, { char: '💔', nome: 'coracao partido' },
    { char: '✨', nome: 'brilho' }, { char: '🎉', nome: 'confete comemoracao' },
    { char: '💯', nome: 'cem' }, { char: '✅', nome: 'certo check' },
    { char: '❌', nome: 'erro x' }, { char: '🚀', nome: 'foguete' }
];

function renderizarEmojis(filtro = '') {
    emojiGrid.innerHTML = '';
    emojis
        .filter(e => !filtro || e.nome.includes(filtro.toLowerCase()))
        .forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'emoji-item';
            btn.textContent = item.char;
            btn.title = item.nome;
            btn.addEventListener('click', () => {
                mensagemInput.value += item.char;
                mensagemInput.focus();
            });
            emojiGrid.appendChild(btn);
        });
}
renderizarEmojis();

buscaEmoji.addEventListener('input', () => renderizarEmojis(buscaEmoji.value));
btnEmoji.addEventListener('click', () => emojiPicker.classList.toggle('ativo'));
document.getElementById('rail-atalho-emoji').addEventListener('click', () => emojiPicker.classList.toggle('ativo'));

// Anexo de imagens
btnImagem.addEventListener('click', () => inputImagem.click());

inputImagem.addEventListener('change', event => {
    const arquivo = event.target.files[0];
    if (!arquivo) return;

    if (arquivo.size > 4 * 1024 * 1024) {
        alert('A imagem deve ter no máximo 4MB.');
        inputImagem.value = '';
        return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
        imagemBase64 = leitor.result;
        previewImg.src = imagemBase64;
        previewContainer.classList.add('ativo');
        mensagemInput.focus();
    };
    leitor.readAsDataURL(arquivo);
});

function limparImagem() {
    imagemBase64 = null;
    inputImagem.value = '';
    previewImg.src = '';
    previewContainer.classList.remove('ativo');
}

btnCancelarImg.addEventListener('click', limparImagem);

// ==========================================
// GRAVAÇÃO DE ÁUDIO
// ==========================================
function formatarTempo(segundos) {
    const min = String(Math.floor(segundos / 60)).padStart(2, '0');
    const seg = String(segundos % 60).padStart(2, '0');
    return `${min}:${seg}`;
}

function encerrarStreamAudio() {
    clearInterval(timerGravacao);
    timerGravacao = null;
    segundosGravados = 0;
    tempoGravacaoEl.textContent = '00:00';
    gravacaoContainer.classList.remove('ativo');
    btnGravarAudio.classList.remove('gravando');

    if (streamAtual) {
        streamAtual.getTracks().forEach(track => track.stop());
        streamAtual = null;
    }
}

btnGravarAudio.addEventListener('click', async () => {
    if (!usuarioRegistrado) {
        alert('Faça login no canto inferior esquerdo antes de gravar áudio!');
        authNomeInput.focus();
        return;
    }

    if (mediaRecorder && mediaRecorder.state === 'recording') {
        cancelarEnvioAudio = false;
        mediaRecorder.stop();
        return;
    }

    try {
        streamAtual = await navigator.mediaDevices.getUserMedia({ audio: true });

        audioChunks = [];
        cancelarEnvioAudio = false;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');

        mediaRecorder = mimeType ? new MediaRecorder(streamAtual, { mimeType }) : new MediaRecorder(streamAtual);

        mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            if (!cancelarEnvioAudio && audioChunks.length > 0) {
                const audioBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
                const leitor = new FileReader();
                leitor.onloadend = () => {
                    socket.emit('chat message', {
                        nome: meuNome,
                        avatar: meuAvatar,
                        para: destinatarioAtual,
                        mensagem: '',
                        imagem: null,
                        audio: leitor.result,
                        hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                    });
                };
                leitor.readAsDataURL(audioBlob);
            }
            encerrarStreamAudio();
        };

        mediaRecorder.start();
        gravacaoContainer.classList.add('ativo');
        btnGravarAudio.classList.add('gravando');

        segundosGravados = 0;
        tempoGravacaoEl.textContent = '00:00';
        timerGravacao = setInterval(() => {
            segundosGravados++;
            tempoGravacaoEl.textContent = formatarTempo(segundosGravados);
            if (segundosGravados >= 120 && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
            }
        }, 1000);

    } catch (erro) {
        console.error('Erro ao acessar microfone:', erro);
        alert('Não foi possível acessar o microfone. Verifique as permissões do navegador.');
        encerrarStreamAudio();
    }
});

btnEnviarAudio.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        cancelarEnvioAudio = false;
        mediaRecorder.stop();
    }
});

btnCancelarAudio.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        cancelarEnvioAudio = true;
        mediaRecorder.stop();
    } else {
        encerrarStreamAudio();
    }
});

// ==========================================
// HISTÓRICO E NAVEGAÇÃO ENTRE SALAS/GRUPOS/DMS
// ==========================================
socket.on('historico mensagens', (listaHistorico) => {
    Object.keys(historicoConversas).forEach(chave => {
        historicoConversas[chave] = [];
    });
    historicoConversas['Geral'] = [];

    const idsSalas = new Set(salasDisponiveis.map(s => s.id));

    listaHistorico.forEach(dados => {
        let chaveConversa;
        if (idsSalas.has(dados.para)) {
            chaveConversa = dados.para;
        } else {
            chaveConversa = dados.nome === meuNome ? dados.para : dados.nome;
        }

        if (!historicoConversas[chaveConversa]) {
            historicoConversas[chaveConversa] = [];
        }
        historicoConversas[chaveConversa].push(dados);
    });

    aplicarFiltroPesquisa();
});

function selecionarConversa(alvo) {
    destinatarioAtual = alvo;
    naoLidas[alvo] = 0;

    const salaEncontrada = salasDisponiveis.find(s => s.id === alvo);

    if (salaEncontrada) {
        headerSimbolo.style.display = 'inline';
        headerSimbolo.textContent = salaEncontrada.isGrupo ? '👥' : '#';
        avatarConversa.style.display = 'none';
        tituloConversa.textContent = salaEncontrada.nome;
        mensagemInput.placeholder = `Conversar em #${salaEncontrada.nome}`;

        if (salaEncontrada.isGrupo) {
            badgeTipoConversa.textContent = `Grupo • por ${salaEncontrada.criador}`;
            badgeTipoConversa.style.display = 'inline-block';
        } else {
            badgeTipoConversa.style.display = 'none';
        }

        if (!salasVisitadasSessao.has(alvo)) {
            salasVisitadasSessao.add(alvo);
            socket.emit('entrar sala', { salaId: alvo });
        }
    } else {
        headerSimbolo.style.display = 'none';
        badgeTipoConversa.style.display = 'none';
        avatarConversa.src = obterAvatar(alvo);
        avatarConversa.style.display = 'block';
        tituloConversa.textContent = alvo;
        mensagemInput.placeholder = `Conversar com @${alvo}`;
    }

    document.querySelectorAll('.usuario-item').forEach(li => {
        li.classList.toggle('ativo', li.dataset.usuario === alvo);
        if (li.dataset.usuario === alvo) {
            const badge = li.querySelector('.badge-nova');
            if (badge) badge.remove();
        }
    });

    btnRailGeral.classList.toggle('ativo', alvo === 'Geral');
    document.querySelectorAll('.rail-user-btn').forEach(btn => {
        btn.classList.toggle('ativo', btn.dataset.usuario === alvo);
        if (btn.dataset.usuario === alvo) {
            const badge = btn.querySelector('.rail-badge');
            if (badge) badge.remove();
        }
    });

    aplicarFiltroPesquisa();
}

function abrirConversaComVerificacao(alvo) {
    if (!usuarioRegistrado) {
        alert('Faça login no canto inferior esquerdo antes de entrar nas salas!');
        authNomeInput.focus();
        return;
    }
    selecionarConversa(alvo);
}

function lidarCliqueSidebar(event) {
    const item = event.target.closest('.usuario-item');
    if (!item) return;
    abrirConversaComVerificacao(item.dataset.usuario);
}

listaCanais.addEventListener('click', lidarCliqueSidebar);
listaUsuarios.addEventListener('click', lidarCliqueSidebar);

btnRailGeral.addEventListener('click', () => abrirConversaComVerificacao('Geral'));
railUsuarios.addEventListener('click', event => {
    const btn = event.target.closest('.rail-user-btn');
    if (!btn) return;
    abrirConversaComVerificacao(btn.dataset.usuario);
});

// Atualiza a lista de utilizadores online
socket.on('lista usuarios', usuarios => {
    const mapaUsuarios = new Map();

    usuarios.forEach(u => {
        const nome = typeof u === 'string' ? u : u.nome;
        const avatar = typeof u === 'object' ? u.avatar : null;
        if (avatar) avataresUsuarios[nome] = avatar;
        mapaUsuarios.set(nome, avatar || avataresUsuarios[nome]);
    });

    renderizarListaSalas();

    listaUsuarios.innerHTML = '';
    railUsuarios.innerHTML = '';

    mapaUsuarios.forEach((avatar, usuario) => {
        if (usuario === meuNome) return;

        const imgSrc = obterAvatar(usuario, avatar);

        const li = document.createElement('li');
        li.className = `usuario-item ${destinatarioAtual === usuario ? 'ativo' : ''}`;
        li.dataset.usuario = usuario;

        li.innerHTML = `
            <div class="avatar-wrapper">
                <img src="${imgSrc}" class="avatar-lista" alt="${usuario}">
                <span class="status-dot-online"></span>
            </div>
            <span class="nome-lista">${usuario}</span>
        `;

        if (naoLidas[usuario]) {
            li.innerHTML += `<span class="badge-nova">${naoLidas[usuario]}</span>`;
        }
        listaUsuarios.appendChild(li);

        const railBtn = document.createElement('div');
        railBtn.className = `rail-item rail-user-btn ${destinatarioAtual === usuario ? 'ativo' : ''}`;
        railBtn.dataset.usuario = usuario;
        railBtn.title = `Conversar com ${usuario}`;
        railBtn.innerHTML = `
            <img src="${imgSrc}" class="rail-avatar-img" alt="${usuario}">
            <span class="rail-online-dot"></span>
            ${naoLidas[usuario] ? `<span class="rail-badge">${naoLidas[usuario]}</span>` : ''}
        `;
        railUsuarios.appendChild(railBtn);
    });

    aplicarFiltroPesquisa();
});

// Envio de mensagem (texto e/ou imagem)
formChat.addEventListener('submit', event => {
    event.preventDefault();

    if (!usuarioRegistrado) {
        alert('Faça login no canto inferior esquerdo antes de enviar mensagens!');
        authNomeInput.focus();
        return;
    }

    const mensagem = mensagemInput.value.trim();

    if (mensagem || imagemBase64) {
        socket.emit('chat message', {
            nome: meuNome,
            avatar: meuAvatar,
            para: destinatarioAtual,
            mensagem,
            imagem: imagemBase64,
            audio: null,
            hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        });

        mensagemInput.value = '';
        emojiPicker.classList.remove('ativo');
        limparImagem();
        mensagemInput.focus();
    }
});

// Renderiza mensagem de sistema ou mensagem de usuário
function renderizarMensagemNaTela(dados) {
    if (dados.sistema) {
        const liSys = document.createElement('li');
        liSys.className = 'system-msg-row';
        liSys.innerHTML = `
            <span class="system-msg-icon">➔</span>
            <span class="system-msg-text">${dados.mensagem}</span>
            <span class="system-msg-time">${dados.hora || ''}</span>
        `;
        mensagens.appendChild(liSys);
        mensagens.scrollTop = mensagens.scrollHeight;
        return;
    }

    if (dados.avatar) {
        avataresUsuarios[dados.nome] = dados.avatar;
    }

    const li = document.createElement('li');
    li.className = 'discord-msg-row';

    const avatarImg = document.createElement('img');
    avatarImg.src = obterAvatar(dados.nome, dados.avatar);
    avatarImg.className = 'discord-msg-avatar';
    avatarImg.alt = dados.nome;

    const conteudo = document.createElement('div');
    conteudo.className = 'discord-msg-content';

    const cabecalho = document.createElement('div');
    cabecalho.className = 'discord-msg-header';

    const autorSpan = document.createElement('span');
    autorSpan.className = 'discord-msg-author';
    if (dados.nome === meuNome) autorSpan.classList.add('meu-autor');
    autorSpan.textContent = dados.nome;

    const horaSpan = document.createElement('span');
    horaSpan.className = 'discord-msg-time';
    const prefixoData = dados.dataCompleta ? `${dados.dataCompleta} às` : 'Hoje às';
    horaSpan.textContent = `${prefixoData} ${dados.hora}`;

    cabecalho.appendChild(autorSpan);
    cabecalho.appendChild(horaSpan);
    conteudo.appendChild(cabecalho);

    if (dados.mensagem) {
        const textoP = document.createElement('p');
        textoP.className = 'discord-msg-text';
        textoP.textContent = dados.mensagem;
        conteudo.appendChild(textoP);
    }

    if (dados.imagem) {
        const img = document.createElement('img');
        img.src = dados.imagem;
        img.className = 'imagem-enviada';
        img.alt = 'Imagem enviada';
        img.addEventListener('click', () => {
            const novaAba = window.open();
            novaAba.document.write(`<img src="${dados.imagem}" style="max-width:100%;">`);
        });
        conteudo.appendChild(img);
    }

    if (dados.audio) {
        const audioEl = document.createElement('audio');
        audioEl.src = dados.audio;
        audioEl.controls = true;
        audioEl.className = 'audio-enviado';
        conteudo.appendChild(audioEl);
    }

    li.appendChild(avatarImg);
    li.appendChild(conteudo);

    mensagens.appendChild(li);
    mensagens.scrollTop = mensagens.scrollHeight;
}

// Recebimento de mensagens em tempo real
socket.on('chat message', dados => {
    const idsSalas = new Set(salasDisponiveis.map(s => s.id));
    let chaveConversa;

    if (idsSalas.has(dados.para)) {
        chaveConversa = dados.para;
    } else {
        chaveConversa = dados.nome === meuNome ? dados.para : dados.nome;
    }

    if (!historicoConversas[chaveConversa]) {
        historicoConversas[chaveConversa] = [];
    }
    historicoConversas[chaveConversa].push(dados);

    if (destinatarioAtual === chaveConversa) {
        aplicarFiltroPesquisa();
    } else {
        naoLidas[chaveConversa] = (naoLidas[chaveConversa] || 0) + 1;
        
        const itemSidebar = document.querySelector(`.usuario-item[data-usuario="${chaveConversa}"]`);
        if (itemSidebar) {
            let badge = itemSidebar.querySelector('.badge-nova');
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'badge-nova';
                itemSidebar.appendChild(badge);
            }
            badge.textContent = naoLidas[chaveConversa];
        }

        const railBtn = document.querySelector(`.rail-user-btn[data-usuario="${chaveConversa}"]`);
        if (railBtn) {
            let rBadge = railBtn.querySelector('.rail-badge');
            if (!rBadge) {
                rBadge = document.createElement('span');
                rBadge.className = 'rail-badge';
                railBtn.appendChild(rBadge);
            }
            rBadge.textContent = naoLidas[chaveConversa];
        }
    }
});
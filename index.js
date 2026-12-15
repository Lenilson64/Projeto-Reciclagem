var modoAtual = '';
var modal = document.getElementById('modal');
var titulo = document.getElementById('modal-titulo');
var subtitulo = document.getElementById('modal-subtitulo');
var boxSelectTipo = document.getElementById('box-select-tipo');
var selectTipo = document.getElementById('select-tipo-cadastro');
var formAcesso = document.getElementById('form-acesso');
var nomeInput = document.getElementById('nome');
var whatsappInput = document.getElementById('whatsapp');

var telaVisitante = document.getElementById('tela-visitante');
var telaLogado = document.getElementById('tela-logado');
var btnSairHome = document.getElementById('btn-sair-home');

function atualizarTelaInicial() {
    var usuarioLogado = JSON.parse(localStorage.getItem('usuarioLogado'));

    if (usuarioLogado) {
        telaVisitante.classList.add('hidden');
        telaLogado.classList.remove('hidden');
        btnSairHome.classList.remove('hidden');
        document.getElementById('nome-usuario-home').innerText = usuarioLogado.nome;

        var opcoesDescartante = document.getElementById('opcoes-descartante');
        var opcoesColetor = document.getElementById('opcoes-coletor');

        if (usuarioLogado.tipo === 'descartar') {
            opcoesDescartante.classList.remove('hidden');
            opcoesDescartante.style.display = 'flex';
            opcoesColetor.classList.add('hidden');
            opcoesColetor.style.display = 'none';
        } else if (usuarioLogado.tipo === 'recolher') {
            opcoesColetor.classList.remove('hidden');
            opcoesColetor.style.display = 'flex';
            opcoesDescartante.classList.add('hidden');
            opcoesDescartante.style.display = 'none';
        }
    } else {
        telaVisitante.classList.remove('hidden');
        telaLogado.classList.add('hidden');
        btnSairHome.classList.add('hidden');
    }
}

function abrirModal(acao) {
    formAcesso.reset();
    modal.classList.remove('hidden');

    if (acao === 'login') {
        modoAtual = 'login';
        titulo.innerText = 'Entrar na Conta';
        subtitulo.innerText = 'Acesse com seu WhatsApp e senha cadastrados.';
        boxSelectTipo.classList.add('hidden');
        formAcesso.classList.remove('hidden');
        nomeInput.classList.add('hidden');
        nomeInput.required = false;
    } else {
        titulo.innerText = 'Criar Conta';
        boxSelectTipo.classList.remove('hidden');
        selectTipo.value = '';
        aoSelecionarTipo('');
    }
}

function aoSelecionarTipo(tipo) {
    modoAtual = tipo;

    if (!tipo) {
        subtitulo.innerText = 'Selecione o tipo de acesso para liberar o formulário.';
        formAcesso.classList.add('hidden');
        return;
    }

    formAcesso.classList.remove('hidden');
    nomeInput.classList.remove('hidden');
    nomeInput.required = true;

    if (tipo === 'descartar') {
        subtitulo.innerText = 'Preencha seus dados para anunciar objetos para descarte.';
    } else if (tipo === 'recolher') {
        subtitulo.innerText = 'Preencha seus dados para ver os itens disponíveis para coleta.';
    }
}

function fecharModal() {
    modal.classList.add('hidden');
}

function aplicarMascaraWhatsApp(input) {
    var valor = input.value.replace(/\D/g, '');
    if (valor.length > 11) {
        valor = valor.slice(0, 11);
    }

    if (valor.length > 6) {
        input.value = '(' + valor.slice(0, 2) + ') ' + valor.slice(2, valor.length - 4) + '-' + valor.slice(-4);
    } else if (valor.length > 2) {
        input.value = '(' + valor.slice(0, 2) + ') ' + valor.slice(2);
    } else if (valor.length > 0) {
        input.value = '(' + valor;
    } else {
        input.value = '';
    }
}

async function processarAcesso(event) {
    event.preventDefault();
    if (!modoAtual) return;

    var btn = document.getElementById('btn-submit');
    btn.disabled = true;
    btn.innerText = 'Aguarde...';

    var whatsappDigitado = whatsappInput.value.trim();
    var telefoneLimpo = whatsappDigitado.replace(/\D/g, '');
    var senha = document.getElementById('senha').value;

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;

        if (modoAtual === 'login') {
            var usuario = dados.usuarios.find(function(u) {
                var telSalvo = u.whatsapp ? u.whatsapp.replace(/\D/g, '') : '';
                return telSalvo === telefoneLimpo && u.senha === senha;
            });
            if (!usuario) {
                alert('WhatsApp ou senha incorretos.');
                return;
            }
            localStorage.setItem('usuarioLogado', JSON.stringify(usuario));
            fecharModal();
            atualizarTelaInicial();
            return;
        }

        var jaExiste = dados.usuarios.some(function(u) {
            var telSalvo = u.whatsapp ? u.whatsapp.replace(/\D/g, '') : '';
            return telSalvo === telefoneLimpo;
        });
        if (jaExiste) {
            alert('Este número de WhatsApp já está cadastrado. Clique em "Login".');
            return;
        }

        var novoUsuario = {
            id: Date.now(),
            tipo: modoAtual,
            nome: nomeInput.value.trim(),
            whatsapp: whatsappDigitado,
            senha: senha,
            dataCadastro: new Date().toISOString()
        };

        dados.usuarios.push(novoUsuario);
        await salvarBancoGitHub(dados, sha, 'Novo cadastro (' + modoAtual + '): ' + novoUsuario.nome);

        localStorage.setItem('usuarioLogado', JSON.stringify(novoUsuario));
        fecharModal();
        atualizarTelaInicial();

    } catch (erro) {
        alert('Erro ao salvar cadastro. Verifique o console.');
        console.error(erro);
    } finally {
        btn.disabled = false;
        btn.innerText = 'Continuar';
    }
}

function sairHome() {
    localStorage.removeItem('usuarioLogado');
    atualizarTelaInicial();
}

atualizarTelaInicial();

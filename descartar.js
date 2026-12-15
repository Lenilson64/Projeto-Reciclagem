var usuario = JSON.parse(localStorage.getItem('usuarioLogado'));
if (!usuario || usuario.tipo !== 'descartar') {
    window.location.href = 'index.html';
}

document.getElementById('nome-usuario').innerText = usuario ? usuario.nome : '';
var modalItem = document.getElementById('modal-item');
var listaCache = [];
var ICONE_PIN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>';

function abrirModalNovoItem() {
    document.getElementById('form-item').reset();
    document.getElementById('item-id-edicao').value = '';
    document.getElementById('modal-item-titulo').innerText = 'Cadastrar Objeto';
    document.getElementById('modal-item-subtitulo').innerText = 'Informe o que você precisa descartar e o bairro.';
    document.getElementById('btn-salvar-item').innerText = 'Disponibilizar para Coleta';
    modalItem.classList.remove('hidden');
}

function abrirModalEditarItem(idItem) {
    var item = listaCache.find(function(i) { return i.id === idItem; });
    if (!item) return;

    document.getElementById('item-id-edicao').value = item.id;
    document.getElementById('item-nome').value = item.item;
    document.getElementById('item-bairro').value = item.bairro.toUpperCase();
    document.getElementById('item-obs').value = item.observacao || '';

    document.getElementById('modal-item-titulo').innerText = 'Editar Objeto';
    document.getElementById('modal-item-subtitulo').innerText = 'Altere as informações do objeto cadastrado.';
    document.getElementById('btn-salvar-item').innerText = 'Salvar Alterações';
    modalItem.classList.remove('hidden');
}

function fecharModalItem() {
    modalItem.classList.add('hidden');
    document.getElementById('form-item').reset();
    document.getElementById('item-id-edicao').value = '';
}

async function carregarMeusItens() {
    var listaEl = document.getElementById('lista-meus-descartes');
    var meuTel = usuario.whatsapp.replace(/\D/g, '');

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        listaCache = dados.descartes.filter(function(item) {
            var telItem = item.whatsapp ? item.whatsapp.replace(/\D/g, '') : '';
            return telItem === meuTel;
        });

        listaEl.innerHTML = '';

        if (listaCache.length === 0) {
            listaEl.innerHTML = '<p class="vazio">Você ainda não cadastrou nenhum objeto. Clique em "+ Descartar" acima.</p>';
            return;
        }

        listaCache.forEach(function(item) {
            var textoStatus = 'Aguardando Coletor';
            if (item.status === 'reservado') {
                textoStatus = 'Coleta aceita por ' + (item.nomeColetor || 'Coletor');
            } else if (item.status === 'concluido') {
                textoStatus = 'Coletado por ' + (item.nomeColetor || 'Coletor');
            }

            var obsHtml = item.observacao ? '<p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:12px;">Obs: ' + item.observacao + '</p>' : '';

            var botoesHtml = '';
            if (item.status === 'disponivel') {
                botoesHtml =
                    '<div class="acoes-duplas">' +
                        '<button class="btn-editar" onclick="abrirModalEditarItem(' + item.id + ')">Editar</button>' +
                        '<button class="btn-excluir" onclick="removerItem(' + item.id + ')">Excluir</button>' +
                    '</div>';
            }

            var card = document.createElement('div');
            card.className = 'item-card';
            card.innerHTML = 
                '<div class="item-header">' +
                    '<span class="local" style="margin:0;">' + ICONE_PIN_SVG + ' ' + item.bairro.toUpperCase() + '</span>' +
                    '<span class="status-tag ' + item.status + '">' + textoStatus + '</span>' +
                '</div>' +
                '<h3 style="margin-top:8px;">' + item.item + '</h3>' +
                obsHtml +
                botoesHtml;

            listaEl.appendChild(card);
        });
    } catch (e) {
        console.error(e);
        listaEl.innerHTML = '<p class="erro">Erro ao carregar seus itens.</p>';
    }
}

async function salvarDescarte(event) {
    event.preventDefault();
    var btn = document.getElementById('btn-salvar-item');
    btn.disabled = true;
    btn.innerText = 'Salvando...';

    var idEdicao = document.getElementById('item-id-edicao').value;
    var nomeObj = document.getElementById('item-nome').value.trim();
    var bairroObj = document.getElementById('item-bairro').value.trim().toUpperCase();
    var obsObj = document.getElementById('item-obs').value.trim();

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;

        if (idEdicao) {
            var index = dados.descartes.findIndex(function(i) { return i.id === Number(idEdicao); });
            if (index !== -1) {
                dados.descartes[index].item = nomeObj;
                dados.descartes[index].bairro = bairroObj;
                dados.descartes[index].observacao = obsObj;
                dados.descartes[index].dataEdicao = new Date().toISOString();
            }
            await salvarBancoGitHub(dados, sha, 'Item editado: #' + idEdicao);
        } else {
            var novoDescarte = {
                id: Date.now(),
                item: nomeObj,
                bairro: bairroObj,
                observacao: obsObj,
                whatsapp: usuario.whatsapp,
                nomeCriador: usuario.nome,
                status: 'disponivel',
                coletor: null,
                dataCriacao: new Date().toISOString()
            };
            dados.descartes.unshift(novoDescarte);
            await salvarBancoGitHub(dados, sha, 'Novo item para descarte: ' + novoDescarte.item);
        }

        fecharModalItem();
        carregarMeusItens();
    } catch (e) {
        console.error(e);
        alert('Erro ao salvar item. Tente novamente.');
    } finally {
        btn.disabled = false;
    }
}

async function removerItem(idItem) {
    if (!confirm('Deseja realmente excluir este item?')) return;

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;

        dados.descartes = dados.descartes.filter(function(i) {
            return i.id !== idItem;
        });

        await salvarBancoGitHub(dados, sha, 'Item removido pelo usuário: #' + idItem);
        carregarMeusItens();
    } catch (e) {
        console.error(e);
        alert('Erro ao remover item.');
    }
}

function sair() {
    localStorage.removeItem('usuarioLogado');
    window.location.href = 'index.html';
}

var params = new URLSearchParams(window.location.search);
if (params.get('acao') === 'novo') {
    abrirModalNovoItem();
}

carregarMeusItens();

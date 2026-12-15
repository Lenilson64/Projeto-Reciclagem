var usuario = JSON.parse(localStorage.getItem('usuarioLogado'));
if (!usuario || usuario.tipo !== 'recolher') {
    window.location.href = 'index.html';
}

document.getElementById('nome-coletor').innerText = usuario ? usuario.nome : '';
var ICONE_PIN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>';

var cacheDados = null;
var statusAtual = 'disponivel';
var bairroAtual = 'todos';

var params = new URLSearchParams(window.location.search);
if (params.get('aba') === 'minhas') {
    statusAtual = 'reservado';
    document.querySelectorAll('.filtro-btn').forEach(function(b) { b.classList.remove('ativo'); });
    document.getElementById('btn-tab-minhas').classList.add('ativo');
}

async function carregarItens() {
    var listaEl = document.getElementById('lista-descartes');
    listaEl.innerHTML = '<p class="loading">Atualizando lista...</p>';
    try {
        var res = await lerBancoGitHub();
        cacheDados = res.dados;
        atualizarResumo();
        popularFiltroBairros();
        renderizarLista();
    } catch (e) {
        console.error(e);
        listaEl.innerHTML = '<p class="erro">Erro ao ler dados.</p>';
    }
}

function atualizarResumo() {
    var meuTel = usuario.whatsapp.replace(/\D/g, '');
    var minhasConcluidas = cacheDados.descartes.filter(function(item) {
        var telColetor = item.coletor ? item.coletor.replace(/\D/g, '') : '';
        return telColetor === meuTel && item.status === 'concluido';
    });

    document.getElementById('total-concluidas').innerText = minhasConcluidas.length;

    var bairrosEl = document.getElementById('resumo-bairros');
    if (minhasConcluidas.length === 0) {
        bairrosEl.innerHTML = '<small>Nenhuma coleta finalizada ainda.</small>';
        return;
    }

    var contagem = {};
    minhasConcluidas.forEach(function(item) {
        var b = item.bairro.trim().toUpperCase();
        contagem[b] = (contagem[b] || 0) + 1;
    });

    var htmlTags = '';
    for (var bairro in contagem) {
        htmlTags += '<span class="tag-resumo">' + bairro + ': <strong>' + contagem[bairro] + '</strong></span>';
    }
    bairrosEl.innerHTML = htmlTags;
}

function popularFiltroBairros() {
    var select = document.getElementById('select-bairro');
    var valorAnterior = select.value;

    var listaBairros = cacheDados.descartes.map(function(i) {
        return i.bairro.trim().toUpperCase();
    });
    var bairrosUnicos = Array.from(new Set(listaBairros)).sort();

    select.innerHTML = '<option value="todos">Todos os bairros</option>';
    bairrosUnicos.forEach(function(bairro) {
        var opt = document.createElement('option');
        opt.value = bairro;
        opt.innerText = bairro;
        select.appendChild(opt);
    });

    if (bairrosUnicos.indexOf(valorAnterior) !== -1) {
        select.value = valorAnterior;
    } else {
        bairroAtual = 'todos';
    }
}

function filtrarStatus(status, btn) {
    statusAtual = status;
    document.querySelectorAll('.filtro-btn').forEach(function(b) {
        b.classList.remove('ativo');
    });
    btn.classList.add('ativo');
    renderizarLista();
}

function filtrarBairro(bairro) {
    bairroAtual = bairro;
    renderizarLista();
}

function renderizarLista() {
    var listaEl = document.getElementById('lista-descartes');
    listaEl.innerHTML = '';
    var meuTel = usuario.whatsapp.replace(/\D/g, '');

    var itensFiltrados = cacheDados.descartes.filter(function(item) {
        var matchBairro = (bairroAtual === 'todos') || (item.bairro.trim().toUpperCase() === bairroAtual.toUpperCase());
        if (!matchBairro) return false;

        var telColetor = item.coletor ? item.coletor.replace(/\D/g, '') : '';

        if (statusAtual === 'disponivel') return item.status === 'disponivel';
        if (statusAtual === 'reservado') return item.status === 'reservado' && telColetor === meuTel;
        if (statusAtual === 'concluido') return item.status === 'concluido' && telColetor === meuTel;
        return false;
    });

    if (itensFiltrados.length === 0) {
        listaEl.innerHTML = '<p class="vazio">Nenhum item encontrado com os filtros atuais.</p>';
        return;
    }

    itensFiltrados.forEach(function(item) {
        var card = document.createElement('div');
        card.className = 'item-card';

        var badgeTexto = 'Disponível';
        if (item.status === 'reservado') badgeTexto = 'Em Andamento';
        if (item.status === 'concluido') badgeTexto = 'Concluído';

        var telefoneLimpo = item.whatsapp ? item.whatsapp.replace(/\D/g, '') : '';
        var obsHtml = item.observacao ? '<p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:12px;">Obs: ' + item.observacao + '</p>' : '';

        var acoesHtml = '';
        if (item.status === 'disponivel') {
            acoesHtml = '<button class="btn-aceitar" onclick="aceitarColeta(' + item.id + ')">Assumir Coleta</button>';
        } else if (item.status === 'reservado') {
            acoesHtml =
                '<div style="display: flex; flex-direction: column; gap: 8px;">' +
                    '<a href="https://wa.me' + telefoneLimpo + '" target="_blank" class="btn-whats" style="display:block; text-align:center; padding:10px; border-radius:10px; font-weight:600; font-size:0.85rem; text-decoration:none;">Chamar no WhatsApp</a>' +
                    '<div class="acoes-duplas">' +
                        '<button class="btn-excluir" onclick="cancelarColeta(' + item.id + ')">Cancelar Coleta</button>' +
                        '<button class="btn-concluir" onclick="concluirColeta(' + item.id + ')">Coleta Concluída</button>' +
                    '</div>' +
                '</div>';
        } else if (item.status === 'concluido' && item.dataConclusao) {
            var dataFormatada = new Date(item.dataConclusao).toLocaleDateString('pt-BR');
            acoesHtml = '<small style="color: var(--primary); font-weight: 600;">✓ Recolhido em ' + dataFormatada + '</small>';
        }

        card.innerHTML = 
            '<div class="item-header">' +
                '<span class="local" style="margin:0;">' + ICONE_PIN_SVG + ' ' + item.bairro.toUpperCase() + '</span>' +
                '<span class="status-tag ' + item.status + '">' + badgeTexto + '</span>' +
            '</div>' +
            '<h3 style="margin: 8px 0;">' + item.item + '</h3>' +
            obsHtml +
            '<div class="item-actions">' + acoesHtml + '</div>';

        listaEl.appendChild(card);
    });
}

async function aceitarColeta(idItem) {
    if (!confirm('Deseja assumir a coleta deste objeto?')) return;

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;
        var index = dados.descartes.findIndex(function(i) { return i.id === idItem; });

        if (dados.descartes[index].status !== 'disponivel') {
            alert('Este item acabou de ser reservado por outro coletor.');
            carregarItens();
            return;
        }

        dados.descartes[index].status = 'reservado';
        dados.descartes[index].coletor = usuario.whatsapp;
        dados.descartes[index].nomeColetor = usuario.nome;
        dados.descartes[index].dataAceite = new Date().toISOString();

        await salvarBancoGitHub(dados, sha, 'Coleta assumida: item #' + idItem + ' por ' + usuario.nome);
        carregarItens();
    } catch (e) {
        console.error(e);
        alert('Erro ao registrar coleta.');
    }
}

async function cancelarColeta(idItem) {
    if (!confirm('Cancelar esta coleta? O item voltará a ficar disponível para outros coletores.')) return;

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;
        var index = dados.descartes.findIndex(function(i) { return i.id === idItem; });

        if (index !== -1) {
            dados.descartes[index].status = 'disponivel';
            dados.descartes[index].coletor = null;
            dados.descartes[index].nomeColetor = null;
            dados.descartes[index].dataAceite = null;
        }

        await salvarBancoGitHub(dados, sha, 'Coleta cancelada: item #' + idItem + ' por ' + usuario.nome);
        carregarItens();
    } catch (e) {
        console.error(e);
        alert('Erro ao cancelar coleta.');
    }
}

async function concluirColeta(idItem) {
    if (!confirm('Confirmar que o objeto já foi recolhido?')) return;

    try {
        var res = await lerBancoGitHub();
        var dados = res.dados;
        var sha = res.sha;
        var index = dados.descartes.findIndex(function(i) { return i.id === idItem; });

        dados.descartes[index].status = 'concluido';
        dados.descartes[index].dataConclusao = new Date().toISOString();

        await salvarBancoGitHub(dados, sha, 'Coleta concluída: item #' + idItem + ' por ' + usuario.nome);
        carregarItens();
    } catch (e) {
        console.error(e);
        alert('Erro ao finalizar coleta.');
    }
}

function sair() {
    localStorage.removeItem('usuarioLogado');
    window.location.href = 'index.html';
}

carregarItens();

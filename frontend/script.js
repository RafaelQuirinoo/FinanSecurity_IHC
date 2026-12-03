// Endereço da API e dados da tela (o token do login fica guardado no navegador)
const API = "/api";

let token = localStorage.getItem("token");
let usuario = null;
let contas = [];
let categorias = [];
let movimentacoes = [];
let notificacoes = [];
let revisoes = [];

let movimentoAtual = null;
let filtroTipo = "";
let chaveAdmin = sessionStorage.getItem("adminToken") || "";

function pegar(id) {
    return document.getElementById(id);
}

// Converte valor do banco
function formatarMoeda(valor) {
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Converte data do banco
function formatarData(data) {
    return new Date(data).toLocaleDateString("pt-BR");
}

function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

function iniciais(texto) {
    return texto.substring(0, 2).toUpperCase();
}

function textoValor(mov) {
    if (mov.tipo === "entrada") {
        return "+ " + formatarMoeda(mov.valor);
    }
    return "- " + formatarMoeda(mov.valor);
}

// Faz a busca de dados na API e devolve o resultado já em JSON
function buscar(caminho, opcoes) {
    opcoes = opcoes || {};
    opcoes.headers = opcoes.headers || {};
    if (token) {
        opcoes.headers.Authorization = "Bearer " + token;
    }
    return fetch(API + caminho, opcoes).then(function (resposta) {
        return resposta.json().then(function (dados) {
            if (!resposta.ok) {
                // Token vencido ou inválido: volta para o login
                if (resposta.status === 401 && token) {
                    sair();
                }
                throw new Error(dados.erro);
            }
            return dados;
        });
    });
}

function enviar(caminho, dados, metodo) {
    return buscar(caminho, {
        method: metodo || "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados)
    });
}

// Mostra a mensagem de erro vermelha
function mostrarErro(erro) {
    pegar("erro").textContent = erro.message;
    pegar("erro").hidden = false;
}

function mostrarTela(nome) {
    document.querySelectorAll(".tela").forEach(function (tela) {
        tela.hidden = true;
    });
    pegar("tela-" + nome).hidden = false;
    pegar("erro").hidden = true;
}

function carregarDados() {
    return Promise.all([
        buscar("/contas"),
        buscar("/categorias"),
        buscar("/movimentacoes"),
        buscar("/notificacoes"),
        buscar("/revisoes")
    ]).then(function (resultado) {
        contas = resultado[0];
        categorias = resultado[1];
        movimentacoes = resultado[2];
        notificacoes = resultado[3];
        revisoes = resultado[4];
        preencherFiltros();
    });
}

function criarLinha(mov) {
    const texto = document.createElement("div");
    texto.className = "item-texto";
    texto.appendChild(criar("span", "item-titulo", mov.descricao));
    texto.appendChild(criar("span", "item-info", (mov.categoria || "Sem categoria") + ", " + formatarData(mov.data_movimentacao)));

    const linha = document.createElement("button");
    linha.className = "item";
    linha.onclick = function () {
        abrirDetalhe(mov);
    };
    linha.appendChild(criar("span", "avatar", iniciais(mov.descricao)));
    linha.appendChild(texto);
    linha.appendChild(criar("span", "item-valor valor " + mov.tipo, textoValor(mov)));

    const item = document.createElement("li");
    item.appendChild(linha);
    return item;
}

function abrirVisao() {
    mostrarTela("visao");
    const hoje = new Date();
    pegar("data-hoje").textContent = hoje.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    pegar("ola").textContent = "Olá, " + usuario.nome.split(" ")[0];

    // Mostra o saldo, as entradas e as despesas
    let saldo = 0;
    contas.forEach(function (conta) {
        saldo += Number(conta.saldo);
    });
    pegar("saldo").textContent = formatarMoeda(saldo);

    let entradas = 0;
    let saidas = 0;
    let quantidade = 0;
    movimentacoes.forEach(function (mov) {
        const data = new Date(mov.data_movimentacao);
        if (data.getMonth() === hoje.getMonth() && data.getFullYear() === hoje.getFullYear()) {
            quantidade++;
            if (mov.tipo === "entrada") {
                entradas += Number(mov.valor);
            } else {
                saidas += Number(mov.valor);
            }
        }
    });
    pegar("entradas-mes").textContent = formatarMoeda(entradas);
    pegar("saidas-mes").textContent = formatarMoeda(saidas);
    pegar("qtd-mes").textContent = quantidade;
    pegar("insight").textContent = "Você gastou " + formatarMoeda(saidas) + " neste mês.";

    const maior = Math.max(entradas, saidas, 1);
    pegar("barra-entradas").style.height = (entradas / maior * 100) + "%";
    pegar("barra-saidas").style.height = (saidas / maior * 100) + "%";

    // Mostra a lista das últimas movimentações
    const recentes = pegar("recentes");
    recentes.innerHTML = "";
    if (movimentacoes.length === 0) {
        recentes.innerHTML = '<li class="vazio">Nenhuma movimentação ainda.</li>';
    }
    // Mostra no máximo 3 movimentações
    for (let i = 0; i < movimentacoes.length && i < 3; i++) {
        recentes.appendChild(criarLinha(movimentacoes[i]));
    }

    mostrarNotificacoes();
}

// Mostra as notificações
function mostrarNotificacoes() {
    const lista = pegar("notificacoes");
    lista.innerHTML = "";

    if (notificacoes.length === 0) {
        lista.innerHTML = '<li class="vazio">Você não tem notificações.</li>';
        return;
    }

    notificacoes.forEach(function (notificacao) {
        const texto = document.createElement("div");
        texto.className = "item-texto";
        texto.appendChild(criar("span", "item-titulo", notificacao.mensagem));
        texto.appendChild(criar("span", "item-info", formatarData(notificacao.criado_em)));

        const item = document.createElement("li");
        item.className = "notificacao";
        item.appendChild(texto);

        if (notificacao.status === "lida") {
            item.className = "notificacao lida";
        } else {
            // Só notificações não lidas têm o botão
            const botao = criar("button", "botao", "Marcar como lida");
            botao.onclick = function () {
                marcarComoLida(notificacao.id);
            };
            item.appendChild(botao);
        }

        lista.appendChild(item);
    });
}

// Marca uma notificação como lida e carrega a lista de novo
function marcarComoLida(id) {
    buscar("/notificacoes/" + id + "/lida", { method: "PUT" })
        .then(carregarDados)
        .then(mostrarNotificacoes)
        .catch(mostrarErro);
}

function alternarValores() {
    document.body.classList.toggle("oculto");
}

function abrirMovimentacoes() {
    mostrarTela("movimentacoes");
    mostrarLista();
}

function preencherFiltros() {
    const filtroConta = pegar("filtro-conta");
    const filtroCategoria = pegar("filtro-categoria");
    if (!filtroConta || !filtroCategoria) return;

    const contaSelecionada = filtroConta.value;
    const categoriaSelecionada = filtroCategoria.value;
    filtroConta.innerHTML = '<option value="">Todas as contas</option>';
    filtroCategoria.innerHTML = '<option value="">Todas as categorias</option>';

    contas.forEach(function (conta) {
        const opcao = criar("option", "", conta.nome);
        opcao.value = conta.id;
        filtroConta.appendChild(opcao);
    });
    categorias.forEach(function (categoria) {
        const opcao = criar("option", "", categoria.nome);
        opcao.value = categoria.id;
        filtroCategoria.appendChild(opcao);
    });
    filtroConta.value = contaSelecionada;
    filtroCategoria.value = categoriaSelecionada;
}

function mostrarLista() {
    const busca = pegar("busca").value.toLowerCase().trim();
    const contaId = pegar("filtro-conta").value;
    const categoriaId = pegar("filtro-categoria").value;
    const dataInicio = pegar("data-inicio").value;
    const dataFim = pegar("data-fim").value;
    const lista = pegar("lista-mov");
    lista.innerHTML = "";

    let entradas = 0;
    let saidas = 0;
    let exibidas = 0;

    movimentacoes.forEach(function (mov) {
        const texto = (mov.descricao + " " + (mov.categoria || "")).toLowerCase();
        const data = new Date(mov.data_movimentacao);
        const dataMov = [data.getFullYear(), String(data.getMonth() + 1).padStart(2, "0"), String(data.getDate()).padStart(2, "0")].join("-");

        if (filtroTipo && mov.tipo !== filtroTipo) return;
        if (!texto.includes(busca)) return;
        if (contaId && String(mov.conta_id) !== contaId) return;
        if (categoriaId && String(mov.categoria_id) !== categoriaId) return;
        if (dataInicio && dataMov < dataInicio) return;
        if (dataFim && dataMov > dataFim) return;

        lista.appendChild(criarLinha(mov));
        exibidas++;
        if (mov.tipo === "entrada") entradas += Number(mov.valor);
        else saidas += Number(mov.valor);
    });

    if (exibidas === 0) lista.innerHTML = '<li class="vazio">Nenhuma movimentação encontrada.</li>';
    pegar("p-saldo").textContent = formatarMoeda(entradas - saidas);
    pegar("p-entradas").textContent = "+ " + formatarMoeda(entradas);
    pegar("p-saidas").textContent = "- " + formatarMoeda(saidas);
    pegar("rodape-lista").textContent = "Exibindo " + exibidas + " de " + movimentacoes.length + " movimentações";
}

function limparFiltros() {
    pegar("busca").value = "";
    pegar("filtro-conta").value = "";
    pegar("filtro-categoria").value = "";
    pegar("data-inicio").value = "";
    pegar("data-fim").value = "";
    filtroTipo = "";
    document.querySelectorAll(".chip").forEach(function (chip) {
        chip.classList.toggle("ativo", chip.textContent.trim() === "Todas");
    });
    mostrarLista();
}

function filtrar(tipo, botao) {
    filtroTipo = tipo;
    document.querySelectorAll(".chip").forEach(function (chip) {
        chip.classList.remove("ativo");
    });
    botao.classList.add("ativo");
    mostrarLista();
}

function abrirRevisoes() {
    Promise.all([buscar("/revisoes"), buscar("/notificacoes")]).then(function (resultado) {
        revisoes = resultado[0];
        notificacoes = resultado[1];
        renderizarRevisoes();
    }).catch(mostrarErro);
}

function renderizarRevisoes() {
    mostrarTela("revisoes");
    const lista = pegar("lista-revisoes");
    lista.innerHTML = "";

    if (revisoes.length === 0) {
        lista.innerHTML = '<li class="vazio">Você ainda não solicitou nenhuma revisão.</li>';
        return;
    }

    revisoes.forEach(function (revisao) {
        const texto = document.createElement("div");
        texto.className = "item-texto";
        texto.appendChild(criar("span", "item-titulo", revisao.movimentacao));
        texto.appendChild(criar("span", "item-info", "Protocolo FS-" + revisao.id + " • " + formatarData(revisao.criado_em)));
        texto.appendChild(criar("span", "item-info", "Motivo: " + revisao.motivo));
        const status = criar("span", "status-revisao status-" + revisao.status, nomeStatus(revisao.status));
        const item = document.createElement("li");
        item.className = "revisao-item";
        item.appendChild(texto);
        item.appendChild(status);
        lista.appendChild(item);
    });
}

function buscarAdmin(caminho, opcoes) {
    opcoes = opcoes || {};
    opcoes.headers = opcoes.headers || {};
    opcoes.headers["x-admin-token"] = chaveAdmin;
    if (opcoes.body && !opcoes.headers["Content-Type"]) {
        opcoes.headers["Content-Type"] = "application/json";
    }
    return fetch(API + caminho, opcoes).then(function (resposta) {
        return resposta.json().then(function (dados) {
            if (!resposta.ok) throw new Error(dados.erro || "Não foi possível acessar o painel administrativo.");
            return dados;
        });
    });
}

function abrirPainelAdmin() {
    if (!chaveAdmin) {
        const informada = prompt("Informe a chave administrativa configurada no servidor:");
        if (!informada) return;
        chaveAdmin = informada.trim();
        sessionStorage.setItem("adminToken", chaveAdmin);
    }
    buscarAdmin("/admin/revisoes").then(function (itens) {
        mostrarTela("admin");
        const lista = pegar("lista-admin-revisoes");
        lista.innerHTML = "";
        if (itens.length === 0) {
            lista.innerHTML = '<li class="vazio">Nenhuma revisão solicitada.</li>';
            return;
        }
        itens.forEach(function (revisao) {
            const item = document.createElement("li");
            item.className = "revisao-item";
            const texto = document.createElement("div");
            texto.className = "item-texto";
            texto.appendChild(criar("span", "item-titulo", "FS-" + revisao.id + " • " + revisao.movimentacao));
            texto.appendChild(criar("span", "item-info", revisao.usuario + " (" + revisao.email + ")"));
            texto.appendChild(criar("span", "item-info", "Motivo: " + revisao.motivo));
            texto.appendChild(criar("span", "item-info", "Valor: " + formatarMoeda(revisao.valor) + " • " + formatarData(revisao.criado_em)));
            const controles = document.createElement("div");
            controles.className = "botoes";
            const seletor = document.createElement("select");
            seletor.className = "campo";
            [
                ["pendente", "Pendente"],
                ["em_analise", "Em análise"],
                ["aprovada", "Aprovada"],
                ["recusada", "Recusada"]
            ].forEach(function (opcao) {
                const elemento = document.createElement("option");
                elemento.value = opcao[0];
                elemento.textContent = opcao[1];
                seletor.appendChild(elemento);
            });
            seletor.value = revisao.status;
            const salvar = criar("button", "botao-claro", "Atualizar status");
            salvar.onclick = function () {
                salvar.disabled = true;
                buscarAdmin("/admin/revisoes/" + revisao.id, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status: seletor.value })
                }).then(abrirPainelAdmin).catch(function (erro) {
                    salvar.disabled = false;
                    mostrarErro(erro);
                });
            };
            controles.appendChild(seletor);
            controles.appendChild(salvar);
            item.appendChild(texto);
            item.appendChild(controles);
            lista.appendChild(item);
        });
    }).catch(function (erro) {
        if (erro.message.indexOf("inválida") >= 0) {
            chaveAdmin = "";
            sessionStorage.removeItem("adminToken");
        }
        mostrarErro(erro);
    });
}

function nomeStatus(status) {
    const nomes = {
        pendente: "Pendente",
        em_analise: "Em análise",
        aprovada: "Aprovada",
        recusada: "Recusada"
    };
    return nomes[status] || status;
}

function abrirDetalhe(mov) {
    movimentoAtual = mov;
    mostrarTela("detalhe");

    const conta = contas.find(function (c) {
        return c.id === mov.conta_id;
    });

    pegar("d-avatar").textContent = iniciais(mov.descricao);
    pegar("d-nome").textContent = mov.descricao;
    pegar("d-sub").textContent = (mov.forma_pagamento || "Pagamento não informado") + ", " + (mov.categoria || "Sem categoria");
    pegar("d-valor").textContent = textoValor(mov);
    pegar("d-valor").className = "detalhe-valor valor " + mov.tipo;
    pegar("d-data").textContent = new Date(mov.data_movimentacao).toLocaleString("pt-BR");
    pegar("d-pagamento").textContent = mov.forma_pagamento || "Não informada";
    pegar("d-id").textContent = "#FS-" + mov.id;
    pegar("d-categoria").textContent = mov.categoria || "Sem categoria";
    pegar("d-conta").textContent = conta ? conta.nome : "Conta não encontrada";
}

// Abre o formulário de edição já preenchido com a movimentação atual
function abrirEdicao() {
    mostrarTela("editar");
    const form = pegar("form-editar");
    preencherSelect(form.categoria, categorias);

    form.tipo.value = movimentoAtual.tipo;
    form.descricao.value = movimentoAtual.descricao;
    form.valor.value = movimentoAtual.valor;
    form.categoria.value = movimentoAtual.categoria_id;
    form.pagamento.value = movimentoAtual.forma_pagamento;
}

function salvarEdicao(evento) {
    evento.preventDefault();
    const form = pegar("form-editar");

    enviar("/movimentacoes/" + movimentoAtual.id, {
        categoria_id: form.categoria.value,
        descricao: form.descricao.value,
        tipo: form.tipo.value,
        valor: form.valor.value,
        forma_pagamento: form.pagamento.value
    }, "PUT").then(carregarDados).then(abrirMovimentacoes).catch(mostrarErro);
}

function excluirMovimentacao() {
    if (!confirm("Excluir esta movimentação? O saldo da conta será ajustado.")) {
        return;
    }

    buscar("/movimentacoes/" + movimentoAtual.id, { method: "DELETE" })
        .then(carregarDados)
        .then(abrirMovimentacoes)
        .catch(mostrarErro);
}

function abrirRevisao() {
    mostrarTela("revisao");
    pegar("form-revisao").reset();
    pegar("contador").textContent = "0/240 caracteres";
    pegar("r-avatar").textContent = iniciais(movimentoAtual.descricao);
    pegar("r-nome").textContent = movimentoAtual.descricao;
    pegar("r-valor").textContent = textoValor(movimentoAtual);
}

function contarLetras(campo) {
    pegar("contador").textContent = campo.value.length + "/240 caracteres";
}

function enviarRevisao(evento) {
    evento.preventDefault();
    const form = pegar("form-revisao");

    let motivo = form.motivo.value;
    if (form.detalhes.value !== "") {
        motivo += ": " + form.detalhes.value;
    }

    enviar("/revisoes", {
        movimentacao_id: movimentoAtual.id,
        motivo: motivo
    }).then(function (revisao) {
        pegar("protocolo").textContent = "FS-" + revisao.id;
        pegar("hora-recebida").textContent = new Date().toLocaleString("pt-BR");
        pegar("copiar").textContent = "Copiar";
        mostrarTela("confirmacao");
        return carregarDados();
    }).catch(mostrarErro);
}

function copiarProtocolo() {
    navigator.clipboard.writeText(pegar("protocolo").textContent);
    pegar("copiar").textContent = "Copiado";
}

function preencherSelect(select, itens) {
    select.innerHTML = "";
    itens.forEach(function (item) {
        const opcao = criar("option", "", item.nome);
        opcao.value = item.id;
        select.appendChild(opcao);
    });
}

function abrirNova() {
    mostrarTela("nova");

    pegar("form-conta").hidden = contas.length > 0;
    pegar("form-mov").hidden = contas.length === 0;
    preencherSelect(pegar("form-mov").conta, contas);
    preencherSelect(pegar("form-mov").categoria, categorias);
}

function salvarConta(evento) {
    evento.preventDefault();
    const form = pegar("form-conta");

    enviar("/contas", {
        nome: form.nome.value,
        saldo: form.saldo.value || 0
    }).then(carregarDados).then(function () {
        form.reset();
        abrirNova();
    }).catch(mostrarErro);
}

function salvarMovimentacao(evento) {
    evento.preventDefault();
    const form = pegar("form-mov");

    enviar("/movimentacoes", {
        conta_id: form.conta.value,
        categoria_id: form.categoria.value,
        descricao: form.descricao.value,
        tipo: form.tipo.value,
        valor: form.valor.value,
        forma_pagamento: form.pagamento.value
    }).then(carregarDados).then(function () {
        form.reset();
        abrirMovimentacoes();
    }).catch(mostrarErro);
}

// Mostra as contas do usuário e o saldo total
function abrirContas() {
    mostrarTela("contas");
    const lista = pegar("lista-contas");
    lista.innerHTML = "";

    let total = 0;
    contas.forEach(function (conta) {
        total += Number(conta.saldo);

        const texto = document.createElement("div");
        texto.className = "item-texto";
        texto.appendChild(criar("span", "item-titulo", conta.nome));
        texto.appendChild(criar("span", "item-info", "Criada em " + formatarData(conta.criado_em)));

        const editar = criar("button", "link verde", "Editar");
        editar.onclick = function () {
            renomearConta(conta);
        };
        const excluir = criar("button", "link vermelho", "Excluir");
        excluir.onclick = function () {
            excluirConta(conta);
        };
        const botoes = criar("div", "botoes", "");
        botoes.appendChild(editar);
        botoes.appendChild(excluir);

        const item = document.createElement("li");
        item.className = "conta";
        item.appendChild(texto);
        item.appendChild(criar("span", "item-valor valor", formatarMoeda(conta.saldo)));
        item.appendChild(botoes);
        lista.appendChild(item);
    });

    if (contas.length === 0) {
        lista.innerHTML = '<li class="vazio">Você ainda não tem contas.</li>';
    }
    pegar("c-total").textContent = formatarMoeda(total);
}

// Pede o novo nome da conta e salva
function renomearConta(conta) {
    const nome = prompt("Novo nome da conta:", conta.nome);
    if (!nome) {
        return;
    }

    enviar("/contas/" + conta.id, { nome: nome }, "PUT")
        .then(carregarDados)
        .then(abrirContas)
        .catch(mostrarErro);
}

function excluirConta(conta) {
    if (!confirm("Excluir a conta " + conta.nome + "?")) {
        return;
    }

    buscar("/contas/" + conta.id, { method: "DELETE" })
        .then(carregarDados)
        .then(abrirContas)
        .catch(mostrarErro);
}

// Cadastra uma conta nova
function criarConta(evento) {
    evento.preventDefault();
    const form = pegar("form-nova-conta");

    enviar("/contas", {
        nome: form.nome.value,
        saldo: form.saldo.value || 0
    }).then(carregarDados).then(function () {
        form.reset();
        abrirContas();
    }).catch(mostrarErro);
}

function salvarUsuario(evento) {
    evento.preventDefault();
    const form = pegar("form-usuario");

    enviar("/usuarios", {
        nome: form.nome.value,
        email: form.email.value,
        senha: form.senha.value
    }).then(function (resposta) {
        form.reset();
        return abrirSessao(resposta);
    }).catch(mostrarErro);
}

function fazerLogin(evento) {
    evento.preventDefault();
    const form = pegar("form-login");

    enviar("/login", {
        email: form.email.value,
        senha: form.senha.value
    }).then(function (resposta) {
        form.reset();
        return abrirSessao(resposta);
    }).catch(mostrarErro);
}

// Guarda o token, mostra o usuário e abre a visão geral
function abrirSessao(resposta) {
    token = resposta.token;
    localStorage.setItem("token", token);
    entrar(resposta.usuario);
    return carregarDados().then(abrirVisao);
}

function entrar(pessoa) {
    usuario = pessoa;
    pegar("usuario").textContent = usuario.nome;
    pegar("menu").hidden = false;
}

function sair() {
    token = null;
    usuario = null;
    contas = [];
    movimentacoes = [];
    notificacoes = [];
    revisoes = [];
    localStorage.removeItem("token");
    pegar("usuario").textContent = "";
    pegar("menu").hidden = true;
    mostrarTela("login");
}

// Ao abrir a página: sem token vai para o login; com token confere se ainda vale
if (!token) {
    mostrarTela("login");
} else {
    buscar("/me")
        .then(function (pessoa) {
            entrar(pessoa);
            return carregarDados().then(abrirVisao);
        })
        .catch(function (erro) {
            mostrarErro(token ? new Error("Não foi possível carregar os dados. Verifique se o servidor está no ar.") : erro);
        });
}

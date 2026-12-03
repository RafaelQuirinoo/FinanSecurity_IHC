const test = require("node:test");
const assert = require("node:assert/strict");
const autenticarAdmin = require("../src/utils/autenticarAdmin");

function executar(chaveConfigurada, chaveRecebida) {
    process.env.ADMIN_TOKEN = chaveConfigurada;
    const req = { headers: { "x-admin-token": chaveRecebida } };
    let status = 200;
    let corpo;
    let passou = false;
    const res = {
        status(valor) { status = valor; return this; },
        json(valor) { corpo = valor; return this; }
    };
    autenticarAdmin(req, res, () => { passou = true; });
    return { status, corpo, passou };
}

test("bloqueia acesso quando a chave administrativa não foi configurada", () => {
    const resultado = executar("", "qualquer-chave");
    assert.equal(resultado.status, 503);
    assert.equal(resultado.passou, false);
});

test("bloqueia chave administrativa incorreta", () => {
    const resultado = executar("chave-correta", "chave-errada");
    assert.equal(resultado.status, 403);
    assert.equal(resultado.passou, false);
});

test("permite chave administrativa correta", () => {
    const resultado = executar("chave-correta", "chave-correta");
    assert.equal(resultado.passou, true);
});

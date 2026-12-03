const query = require("../utils/query");
const { transacao } = query;

// Busca a movimentação só se ela pertence ao usuário logado.
async function buscarDoUsuario(id, usuarioId) {
    const rows = await query(
        `SELECT m.* FROM movimentacoes m
        JOIN contas c ON c.id = m.conta_id
        WHERE m.id = ? AND c.usuario_id = ?`,
        [id, usuarioId]
    );
    return rows[0];
}

exports.criar = async (req, res) => {
    const { conta_id, categoria_id = null, descricao, tipo, valor, data_movimentacao, forma_pagamento } = req.body;
    if (!conta_id || !descricao || !["entrada", "despesa"].includes(tipo) ||
        !Number.isFinite(Number(valor)) || Number(valor) <= 0) {
        return res.status(400).json({ erro: "Informe conta, descrição, tipo válido e valor maior que zero." });
    }

    const contas = await query("SELECT id FROM contas WHERE id = ? AND usuario_id = ?", [conta_id, req.usuarioId]);
    if (!contas.length) return res.status(404).json({ erro: "Conta não encontrada." });

    // Movimentação, saldo e notificação são salvos juntos: se algum passo falhar, nada é gravado.
    const operacao = tipo === "entrada" ? Number(valor) : -Number(valor);
    const verbo = tipo === "entrada" ? "Entrada" : "Despesa";
    const mensagem = `${verbo} de R$ ${Number(valor).toFixed(2).replace(".", ",")} registrada: ${descricao}`.slice(0, 500);

    const result = await transacao(async (q) => {
        // O saldo vem primeiro: trava a linha da conta logo de início e evita deadlock
        // entre lançamentos simultâneos na mesma conta.
        await q("UPDATE contas SET saldo = saldo + ? WHERE id = ?", [operacao, conta_id]);
        const inserida = await q(
            `INSERT INTO movimentacoes
            (conta_id, categoria_id, descricao, tipo, valor, data_movimentacao, forma_pagamento)
            VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?)`,
            [conta_id, categoria_id, descricao, tipo, valor, data_movimentacao || null, forma_pagamento || null]
        );
        await q("INSERT INTO notificacoes (usuario_id, mensagem) VALUES (?, ?)", [req.usuarioId, mensagem]);
        return inserida;
    });

    res.status(201).json({ id: result.insertId, mensagem: "Movimentação cadastrada." });
};

exports.listar = async (req, res) => {
    let sql = `SELECT m.*, c.nome AS categoria
        FROM movimentacoes m
        LEFT JOIN categorias c ON c.id = m.categoria_id
        WHERE m.conta_id IN (SELECT id FROM contas WHERE usuario_id = ?)`;
    const params = [req.usuarioId];

    if (req.query.conta_id) {
        sql += " AND m.conta_id = ?";
        params.push(req.query.conta_id);
    }
    if (req.query.tipo && ["entrada", "despesa"].includes(req.query.tipo)) {
        sql += " AND m.tipo = ?";
        params.push(req.query.tipo);
    }
    if (req.query.categoria_id) {
        sql += " AND m.categoria_id = ?";
        params.push(req.query.categoria_id);
    }
    if (req.query.busca) {
        sql += " AND m.descricao LIKE ?";
        params.push(`%${req.query.busca}%`);
    }
    if (req.query.data_inicio) {
        sql += " AND DATE(m.data_movimentacao) >= ?";
        params.push(req.query.data_inicio);
    }
    if (req.query.data_fim) {
        sql += " AND DATE(m.data_movimentacao) <= ?";
        params.push(req.query.data_fim);
    }

    sql += " ORDER BY m.data_movimentacao DESC";
    res.json(await query(sql, params));
};

exports.detalhar = async (req, res) => {
    const rows = await query(
        `SELECT m.*, c.nome AS categoria, ct.nome AS conta_nome
        FROM movimentacoes m
        LEFT JOIN categorias c ON c.id = m.categoria_id
        JOIN contas ct ON ct.id = m.conta_id
        WHERE m.id = ? AND ct.usuario_id = ?`,
        [req.params.id, req.usuarioId]
    );
    if (!rows.length) return res.status(404).json({ erro: "Movimentação não encontrada." });
    res.json(rows[0]);
};

exports.atualizar = async (req, res) => {
    const { categoria_id = null, descricao, tipo, valor, forma_pagamento } = req.body;
    if (!descricao || !["entrada", "despesa"].includes(tipo) ||
        !Number.isFinite(Number(valor)) || Number(valor) <= 0) {
        return res.status(400).json({ erro: "Informe descrição, tipo válido e valor maior que zero." });
    }

    const antiga = await buscarDoUsuario(req.params.id, req.usuarioId);
    if (!antiga) return res.status(404).json({ erro: "Movimentação não encontrada." });

    // O saldo desfaz o efeito antigo e aplica o novo, junto com a alteração.
    const efeitoAntigo = antiga.tipo === "entrada" ? Number(antiga.valor) : -Number(antiga.valor);
    const efeitoNovo = tipo === "entrada" ? Number(valor) : -Number(valor);

    await transacao(async (q) => {
        await q("UPDATE contas SET saldo = saldo - ? + ? WHERE id = ?", [efeitoAntigo, efeitoNovo, antiga.conta_id]);
        await q(
            `UPDATE movimentacoes
            SET categoria_id = ?, descricao = ?, tipo = ?, valor = ?, forma_pagamento = ?
            WHERE id = ?`,
            [categoria_id, descricao, tipo, valor, forma_pagamento || null, antiga.id]
        );
    });

    res.json({ mensagem: "Movimentação atualizada." });
};

exports.excluir = async (req, res) => {
    const antiga = await buscarDoUsuario(req.params.id, req.usuarioId);
    if (!antiga) return res.status(404).json({ erro: "Movimentação não encontrada." });

    // Desfaz o efeito no saldo e apaga a movimentação (a revisão dela é apagada junto).
    const efeito = antiga.tipo === "entrada" ? Number(antiga.valor) : -Number(antiga.valor);

    await transacao(async (q) => {
        await q("UPDATE contas SET saldo = saldo - ? WHERE id = ?", [efeito, antiga.conta_id]);
        await q("DELETE FROM movimentacoes WHERE id = ?", [antiga.id]);
    });

    res.json({ mensagem: "Movimentação excluída." });
};

exports.resumo = async (req, res) => {
    const rows = await query(
        `SELECT
            COALESCE(SUM(CASE WHEN m.tipo = 'entrada' THEN m.valor ELSE 0 END), 0) AS entradas,
            COALESCE(SUM(CASE WHEN m.tipo = 'despesa' THEN m.valor ELSE 0 END), 0) AS despesas,
            COALESCE(SUM(CASE WHEN m.tipo = 'entrada' THEN m.valor ELSE -m.valor END), 0) AS saldo_movimentacoes
        FROM movimentacoes m
        JOIN contas c ON c.id = m.conta_id
        WHERE c.usuario_id = ?`,
        [req.usuarioId]
    );
    const contas = await query(
        "SELECT COALESCE(SUM(saldo), 0) AS saldo FROM contas WHERE usuario_id = ?",
        [req.usuarioId]
    );
    res.json({ ...rows[0], saldo: contas[0].saldo });
};

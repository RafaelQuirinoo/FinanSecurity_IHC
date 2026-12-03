const query = require("../utils/query");

exports.criar = async (req, res) => {
    const { movimentacao_id, motivo } = req.body;
    if (!movimentacao_id || typeof motivo !== "string" || !motivo.trim()) {
        return res.status(400).json({ erro: "Informe movimentacao_id e motivo." });
    }

    // Só dá para pedir revisão de uma movimentação que pertence ao usuário logado.
    const movimentacoes = await query(
        `SELECT m.id FROM movimentacoes m
        JOIN contas c ON c.id = m.conta_id
        WHERE m.id = ? AND c.usuario_id = ?`,
        [movimentacao_id, req.usuarioId]
    );
    if (!movimentacoes.length) return res.status(404).json({ erro: "Movimentação não encontrada." });

    const existente = await query(
        "SELECT id FROM revisoes WHERE movimentacao_id = ? AND usuario_id = ?",
        [movimentacao_id, req.usuarioId]
    );
    if (existente.length) {
        return res.status(409).json({ erro: "Já existe uma revisão solicitada para esta movimentação." });
    }

    const result = await query(
        "INSERT INTO revisoes (movimentacao_id, usuario_id, motivo) VALUES (?, ?, ?)",
        [movimentacao_id, req.usuarioId, motivo.trim()]
    );
    await query(
        "INSERT INTO notificacoes (usuario_id, mensagem) VALUES (?, ?)",
        [req.usuarioId, "Sua solicitação de revisão foi registrada e está pendente de análise."]
    );
    res.status(201).json({ id: result.insertId, status: "pendente" });
};

exports.listar = async (req, res) => {
    res.json(await query(
        `SELECT r.*, m.descricao AS movimentacao, m.valor, m.tipo,
            m.data_movimentacao, c.nome AS conta
        FROM revisoes r
        JOIN movimentacoes m ON m.id = r.movimentacao_id
        JOIN contas c ON c.id = m.conta_id
        WHERE r.usuario_id = ? ORDER BY r.criado_em DESC`,
        [req.usuarioId]
    ));
};


// Lista todas as revisões para a equipe administrativa.
exports.listarTodas = async (req, res) => {
    const revisoes = await query(
        `SELECT r.id, r.movimentacao_id, r.usuario_id, r.motivo, r.status, r.criado_em,
            u.nome AS usuario, u.email, m.descricao AS movimentacao, m.valor, m.tipo
        FROM revisoes r
        JOIN usuarios u ON u.id = r.usuario_id
        JOIN movimentacoes m ON m.id = r.movimentacao_id
        ORDER BY r.criado_em DESC`
    );
    res.json(revisoes);
};

// Atualiza o status e avisa o usuário quando houver mudança.
exports.atualizarStatus = async (req, res) => {
    const statusPermitidos = ['pendente', 'em_analise', 'aprovada', 'recusada'];
    const status = req.body.status;
    if (!statusPermitidos.includes(status)) {
        return res.status(400).json({ erro: 'Informe um status válido.' });
    }

    const revisoes = await query('SELECT id, usuario_id, status FROM revisoes WHERE id = ?', [req.params.id]);
    if (!revisoes.length) return res.status(404).json({ erro: 'Revisão não encontrada.' });

    const revisao = revisoes[0];
    if (revisao.status !== status) {
        await query('UPDATE revisoes SET status = ? WHERE id = ?', [status, revisao.id]);
        const nomes = {
            pendente: 'Pendente',
            em_analise: 'Em análise',
            aprovada: 'Aprovada',
            recusada: 'Recusada'
        };
        await query(
            'INSERT INTO notificacoes (usuario_id, mensagem) VALUES (?, ?)',
            [revisao.usuario_id, `A revisão FS-${revisao.id} foi atualizada para: ${nomes[status]}.`]
        );
    }
    res.json({ mensagem: 'Status da revisão atualizado.', status });
};

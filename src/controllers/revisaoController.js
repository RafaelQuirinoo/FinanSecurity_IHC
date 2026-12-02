const query = require("../utils/query");

exports.criar = async (req, res) => {
    const { movimentacao_id, motivo } = req.body;
    if (!movimentacao_id || !motivo) {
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
        [movimentacao_id, req.usuarioId, motivo]
    );
    await query(
        "INSERT INTO notificacoes (usuario_id, mensagem) VALUES (?, ?)",
        [req.usuarioId, "Sua solicitação de revisão foi registrada e está pendente de análise."]
    );
    res.status(201).json({ id: result.insertId, status: "pendente" });
};

exports.listar = async (req, res) => {
    res.json(await query(
        `SELECT r.*, m.descricao AS movimentacao
        FROM revisoes r JOIN movimentacoes m ON m.id = r.movimentacao_id
        WHERE r.usuario_id = ? ORDER BY r.criado_em DESC`,
        [req.usuarioId]
    ));
};

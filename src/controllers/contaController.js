const query = require("../utils/query");

exports.criar = async (req, res) => {
    const { nome, saldo = 0 } = req.body;
    if (!nome || Number(saldo) < 0 || !Number.isFinite(Number(saldo))) {
        return res.status(400).json({ erro: "Informe nome e um saldo válido." });
    }
    const result = await query(
        "INSERT INTO contas (usuario_id, nome, saldo) VALUES (?, ?, ?)",
        [req.usuarioId, nome, saldo]
    );
    res.status(201).json({ id: result.insertId, usuario_id: req.usuarioId, nome, saldo });
};

exports.listar = async (req, res) => {
    res.json(await query(
        "SELECT * FROM contas WHERE usuario_id = ? ORDER BY id DESC",
        [req.usuarioId]
    ));
};

exports.atualizar = async (req, res) => {
    const { nome } = req.body;
    if (!nome) return res.status(400).json({ erro: "Informe o nome da conta." });

    const contas = await query("SELECT id FROM contas WHERE id = ? AND usuario_id = ?", [req.params.id, req.usuarioId]);
    if (!contas.length) return res.status(404).json({ erro: "Conta não encontrada." });

    await query("UPDATE contas SET nome = ? WHERE id = ?", [nome, req.params.id]);
    res.json({ mensagem: "Conta atualizada." });
};

exports.excluir = async (req, res) => {
    const contas = await query("SELECT id FROM contas WHERE id = ? AND usuario_id = ?", [req.params.id, req.usuarioId]);
    if (!contas.length) return res.status(404).json({ erro: "Conta não encontrada." });

    // Só exclui conta sem movimentações, para não apagar o histórico sem querer.
    const movimentacoes = await query("SELECT id FROM movimentacoes WHERE conta_id = ? LIMIT 1", [req.params.id]);
    if (movimentacoes.length) {
        return res.status(400).json({ erro: "Esta conta tem movimentações. Exclua as movimentações antes." });
    }

    await query("DELETE FROM contas WHERE id = ?", [req.params.id]);
    res.json({ mensagem: "Conta excluída." });
};

const query = require("../utils/query");

exports.listar = async (req, res) => {
    res.json(await query(
        "SELECT * FROM notificacoes WHERE usuario_id = ? ORDER BY criado_em DESC",
        [req.usuarioId]
    ));
};

exports.marcarComoLida = async (req, res) => {
    const result = await query(
        "UPDATE notificacoes SET status = 'lida' WHERE id = ? AND usuario_id = ?",
        [req.params.id, req.usuarioId]
    );
    if (!result.affectedRows) return res.status(404).json({ erro: "Notificação não encontrada." });
    res.json({ mensagem: "Notificação marcada como lida." });
};

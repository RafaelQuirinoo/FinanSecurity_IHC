const crypto = require("crypto");

module.exports = function autenticarAdmin(req, res, next) {
    const chaveConfigurada = process.env.ADMIN_TOKEN || "";
    const chaveRecebida = req.headers["x-admin-token"] || "";
    if (!chaveConfigurada) {
        return res.status(503).json({ erro: "Painel administrativo não configurado. Defina ADMIN_TOKEN no servidor." });
    }
    const a = Buffer.from(String(chaveConfigurada));
    const b = Buffer.from(String(chaveRecebida));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ erro: "Chave administrativa inválida." });
    }
    next();
};

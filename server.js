require("dotenv").config();

const path = require("path");
const express = require("express");
const createTables = require("./src/config/createTables");
const apiRoutes = require("./src/routes");

// Segredo usado para assinar os tokens de login (defina no .env ou no painel da hospedagem).
if (!process.env.JWT_SECRET) {
    console.error("Defina a variável JWT_SECRET (veja o .env.example).");
    process.exit(1);
}

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API em /api e frontend na raiz: um único serviço atende tudo.
app.use("/api", apiRoutes);
app.use("/api", (req, res) => {
    res.status(404).json({ erro: "Rota não encontrada." });
});
app.use(express.static(path.join(__dirname, "frontend")));

createTables((error) => {
    if (error) {
        console.error("Erro ao preparar o banco de dados:", error.message);
        process.exit(1);
    }

    app.listen(port, () => {
        console.log(`Finan Security rodando na porta ${port}`);
    });
});

module.exports = app;

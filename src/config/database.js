const mysql = require("mysql2");

// Tudo vem de variáveis de ambiente (.env local ou painel da hospedagem).
const nome = process.env.DB_NAME || "finan_security";

const config = {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    // Quando MySQL de hospedagem exigir SSL: use DB_SSL=true nesses casos.
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    // Necessário para o MySQL 8 sem SSL (rede interna do Railway).
    allowPublicKeyRetrieval: true,
    multipleStatements: true
};

// O pool reabre conexões sozinho
const pool = mysql.createPool({ ...config, database: nome });

module.exports = { nome, config, pool };

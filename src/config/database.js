const mysql = require("mysql2");

// Tudo vem de variáveis de ambiente (.env local ou painel da hospedagem).
const nome = process.env.DB_NAME || "finan_security";

const config = {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    // Alguns MySQL de hospedagem exigem SSL: use DB_SSL=true nesses casos.
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    multipleStatements: true
};

// O pool reabre conexões sozinho (uma conexão única cai por inatividade na hospedagem).
const pool = mysql.createPool({ ...config, database: nome });

module.exports = { nome, config, pool };
